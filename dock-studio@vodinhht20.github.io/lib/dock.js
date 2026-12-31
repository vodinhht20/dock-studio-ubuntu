import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {AppItem, AppsButton, Gap, TrashItem, favorites} from './items.js';
import {Scope} from './safety.js';
import {clamp} from './scene/ink.js';

const HEAD = 84;
const MARGIN = 6;
const SLIDE = 220;
const COVERING = [Meta.WindowType.NORMAL, Meta.WindowType.DIALOG, Meta.WindowType.MODAL_DIALOG, Meta.WindowType.UTILITY];

/** Theo dõi vị trí cửa sổ để dock biết khi nào bị che. Dùng chung cho mọi màn hình. */
export class WindowWatch {
    constructor(scope, onChange) {
        this._scope = scope;
        this._onChange = onChange;
        this._seen = new Set();
        for (const s of ['restacked', 'grab-op-end', 'notify::focus-window'])
            scope.connect(global.display, s, () => this.queue());
        scope.connect(global.display, 'window-created', (_d, w) => this._track(w));
        for (const s of ['minimize', 'unminimize', 'map', 'destroy', 'switch-workspace'])
            scope.connect(global.window_manager, s, () => this.queue());
        for (const a of global.get_window_actors())
            this._track(a.meta_window);
    }

    _track(w) {
        if (!w || this._seen.has(w))
            return;
        this._seen.add(w);
        for (const s of ['position-changed', 'size-changed', 'workspace-changed'])
            this._scope.connect(w, s, () => this.queue());
        this._scope.connect(w, 'unmanaged', () => {
            this._seen.delete(w);
            this._scope.forget(w);
            this.queue();
        });
        this.queue();
    }

    queue() {
        this._pending ||= this._scope.later(80, () => {
            this._pending = 0;
            this._onChange();
        });
    }

    static covers(x, y, w, h) {
        const ws = global.workspace_manager.get_active_workspace();
        return global.get_window_actors().some(({meta_window: m}) => {
            if (!m || m.minimized || !COVERING.includes(m.get_window_type()) || !m.located_on_workspace(ws))
                return false;
            const r = m.get_frame_rect();
            return r.x < x + w && r.x + r.width > x && r.y < y + h && r.y + r.height > y;
        });
    }
}

export class Dock {
    constructor(ctx, monitor, primary) {
        this.ctx = ctx;
        this.monitor = monitor;
        this.primary = primary;
        this.scope = new Scope(`dock ${monitor.index}`, () => ctx.fatal(), 6);
        this.items = [];
        this.shown = true;
        this._holds = new Set();
        this._glow = 0;
        this._px = 0;
        this._drop = -1;

        // Khung cao hơn dock để cảnh và thú đứng trên mép; không nhận chuột nên bấm xuyên xuống cửa sổ dưới.
        this.root = new St.Widget({name: 'dockStudio', reactive: false, clip_to_allocation: true, width: monitor.width});
        this.slider = new St.Widget({width: monitor.width});
        this.root.add_child(this.slider);
        this.sceneLayer = new St.Widget();
        this.petLayer = new St.Widget();
        this.bar = new St.Widget({style_class: 'ds-bar', reactive: true, track_hover: true});
        this.bar._delegate = this;
        this.tip = new St.Label({style_class: 'ds-tip', opacity: 0});
        this.slider.add_child(this.sceneLayer);
        this.slider.add_child(this.petLayer);
        this.slider.add_child(this.bar);
        this.root.add_child(this.tip);
        Main.layoutManager.addChrome(this.root, {affectsInputRegion: false, trackFullscreen: true});
        Main.layoutManager.trackChrome(this.bar, {affectsInputRegion: true, affectsStruts: false, trackFullscreen: false});

        this.edge = new St.Widget({name: 'dockStudioEdge', reactive: false, height: 2});
        Main.layoutManager.addChrome(this.edge, {affectsInputRegion: true, trackFullscreen: true});

        this.menus = new PopupMenu.PopupMenuManager(this.bar);

        const g = f => this.scope.guard(f);
        this.bar.connect('notify::hover', g(() => this._hover()));
        this.bar.connect('motion-event', (_a, event) => {
            g(() => this._motion(event))();
            return Clutter.EVENT_PROPAGATE;
        });
        this.edge.connect('enter-event', g(() => this._knock()));
        this.edge.connect('leave-event', g(() => {
            this._dwell = this.scope.cancel(this._dwell);
        }));
        this.root.connect('notify::visible', g(() => ctx.wake()));
        this.scope.connect(Main.overview, 'showing', () => this._overview(true));
        this.scope.connect(Main.overview, 'hidden', () => this._overview(false));
        this._over = Main.overview.visible;
        try {
            this.rebuild();
        } catch (e) {
            this.destroy();
            throw e;
        }
    }

    get settings() {
        return this.ctx.settings;
    }

    /** Đang hiện thật trên màn hình, tức là cảnh đáng để vẽ. */
    get live() {
        return this.shown && this.root.visible && !this._over;
    }

    /** Vị trí con trỏ tính theo dock, hoặc null khi không rê trên dock. */
    get pointer() {
        return this._holds.has('hover') ? this._px : null;
    }

    // Bố cục

    _measure(count, fixed) {
        const want = this.settings.get_int('icon-size'), grow = this.settings.get_boolean('magnify') ? this.settings.get_double('magnify-scale') - 1 : 0;
        for (let s = want; ; s -= 2) {
            const k = s / 46, gap = Math.round(10 * k), pad = Math.round(16 * k + s * grow * 1.15);
            const w = pad * 2 + count * (s + gap) + fixed * k;
            if (w <= this.monitor.width - 24 || s <= 24)
                return {icon: s, k, gap, pad, grow};
        }
    }

    _wanted() {
        const pinned = favorites().getFavorites();
        const running = this.settings.get_boolean('show-running')
            ? Shell.AppSystem.get_default().get_running().filter(a => !pinned.includes(a) && a.get_windows().some(w => !w.skip_taskbar)) : [];
        return {pinned, running};
    }

    rebuild() {
        const {pinned, running} = this._wanted();
        const kinds = this.ctx.widgetKinds(this);
        const trash = this.settings.get_boolean('show-trash');
        const m = this._measure(pinned.length + running.length + 1 + (trash ? 1 : 0), 28 + kinds.reduce((a, x) => a + x.units, 0));
        const key = `${m.icon} ${m.grow} ${this.ctx.theme}`;
        const fresh = key !== this._key;
        this._key = key;
        Object.assign(this, m);
        this.barH = Math.round(72 * this.k);
        this.head = Math.round(HEAD * this.k);

        const old = new Map();
        for (const it of this.items) {
            if (fresh)
                it.destroy();
            else
                old.set(it.id, it);
        }
        const take = (id, make) => {
            const it = old.get(id) ?? make();
            old.delete(id);
            return it;
        };
        const items = [];
        for (const app of pinned)
            items.push(take(app.get_id(), () => new AppItem(this, app, true)));
        for (const app of running)
            items.push(take(app.get_id(), () => new AppItem(this, app, false)));
        items.forEach((it, i) => {
            it.pinned = i < pinned.length;
        });
        const gap = n => take(`ds:gap${n}`, () => Object.assign(new Gap(this), {id: `ds:gap${n}`}));
        if (kinds.length) {
            items.push(gap(1));
            for (const x of kinds)
                items.push(take(`ds:w:${x.kind}`, () => this.ctx.makeWidget(x.kind, this)));
        }
        items.push(gap(2));
        if (trash)
            items.push(take('ds:trash', () => new TrashItem(this)));
        items.push(take('ds:apps', () => new AppsButton(this)));
        for (const it of old.values())
            it?.destroy();
        if (this._tipFor && !items.includes(this._tipFor))
            this.hideTip();
        this.items = items.filter(Boolean);

        let x = this.pad;
        for (const it of this.items) {
            if (it.actor.get_parent() !== this.bar)
                this.bar.add_child(it.actor);
            it.x = x;
            it.actor.set_position(x, 0);
            x += it.width;
        }
        this._place(Math.max(x + this.pad, Math.round(300 * this.k)));
        this.refresh();
        this._arrange();
    }

    _place(w) {
        const {monitor: m} = this, H = this.head + this.barH + MARGIN;
        this.barW = w;
        this.barX = Math.round((m.width - w) / 2);
        this.H = H;
        this.root.set_position(m.x, m.y + m.height - H);
        this.root.height = H;
        this.slider.height = H;
        // Thanh nhận chuột kéo xuống tận đáy màn hình, để chuột chạm đáy không bị coi là đã rời dock.
        this.bar.set_position(this.barX, this.head);
        this.bar.set_size(w, this.barH + MARGIN);
        for (const l of [this.sceneLayer, this.petLayer]) {
            l.set_position(this.barX, 0);
            l.set_size(w, H);
        }
        this.edge.set_position(m.x + this.barX, m.y + m.height - 2);
        this.edge.width = w;
        const key = `${w} ${this._key}`;
        if (key !== this._sceneKey) {
            this._sceneKey = key;
            this._buildScene();
        }
        this._strut();
        this.check();
    }

    _buildScene() {
        this.scene = null;
        this.sceneLayer.destroy_all_children();
        const began = GLib.get_monotonic_time();
        const draw = () => {
            const {Scene, look} = this.ctx.sceneFor(this);
            this.look = look;
            this.bar.style_class = `ds-bar ds-${this.ctx.theme}`;
            this.scene = new Scene(this.sceneLayer, {
                w: this.barW, h: this.barH, top: this.head, k: this.k, assets: `${this.ctx.extension.path}/assets`,
                cars: () => Shell.AppSystem.get_default().get_running().length,
            });
            this.scene.tick(60, 0);
        };
        try {
            draw();
        } catch (e) {
            if (this.ctx.theme === 'muc')
                throw e;
            this.ctx.dropScene(e);
            this.sceneLayer.destroy_all_children();
            draw();
        }
        this.buildMs = (GLib.get_monotonic_time() - began) / 1000;
        this.ctx.dockChanged(this);
    }

    /** Chỉ chừa chỗ cho cửa sổ ở chế độ luôn hiện. */
    _strut() {
        const want = this.settings.get_string('hide-mode') === 'always';
        if (this.strut && !want) {
            this.strut.destroy();
            this.strut = null;
        } else if (want) {
            if (!this.strut) {
                this.strut = new St.Widget({name: 'dockStudioStrut', reactive: false, opacity: 0});
                Main.layoutManager.addChrome(this.strut, {affectsInputRegion: false, affectsStruts: true, trackFullscreen: true});
                // Nằm trên dock thì khi kéo thả, GNOME tưởng nó là chỗ thả.
                Main.uiGroup.set_child_below_sibling(this.strut, this.root);
            }
            const h = this.barH + MARGIN;
            this.strut.set_position(this.monitor.x + this.barX, this.monitor.y + this.monitor.height - h);
            this.strut.set_size(this.barW, h);
        }
    }

    refresh() {
        for (const it of this.items)
            it.update?.();
    }

    // Phóng to và nhường chỗ

    _arrange() {
        const amp = this.grow * this._glow, reach = (this.icon + this.gap) * 2.4;
        let sum = 0, before = 0;
        const out = this.items.map(it => {
            const c = it.x + it.width / 2, d = Math.abs(this._px - c) / reach;
            const s = it.grows && amp > 0 && d < 1 ? 1 + amp * Math.cos(d * Math.PI / 2) ** 2 : 1;
            const extra = it.width * (s - 1);
            before += extra * clamp((this._px - it.x) / it.width, 0, 1);
            const r = {it, s, at: sum + extra / 2};
            sum += extra;
            return r;
        });
        const gap = (this.icon + this.gap) / 2;
        out.forEach(({it, s, at}, i) => {
            const shift = this._drop < 0 ? 0 : i < this._drop ? -gap / 2 : gap / 2;
            it.actor.translation_x = at - before + shift;
            it.actor.set_scale(s, s);
        });
    }

    _motion(event) {
        const [x] = event.get_coords();
        this._px = x - this.monitor.x - this.barX;
        if (this._glow > 0)
            this._arrange();
        if (this._tipFor)
            this._placeTip();
    }

    _hover() {
        const on = this.bar.hover;
        this.hold('hover', on);
        if (!this.grow)
            return;
        this._swell?.stop();
        const from = this._glow, to = on ? 1 : 0;
        if (!St.Settings.get().enable_animations) {
            this._glow = to;
            this._arrange();
            return;
        }
        const t = this._swell = new Clutter.Timeline({actor: this.bar, duration: 130});
        t.connect('new-frame', this.scope.guard(() => {
            this._glow = from + (to - from) * t.get_progress();
            this._arrange();
        }));
        t.connect('stopped', this.scope.guard(() => {
            if (this._swell === t)
                this._swell = null;
        }));
        t.start();
    }

    // Nhãn tên

    showTip(item) {
        if (!item.title || this._holds.has('menu'))
            return;
        this._tipFor = item;
        this.tip.text = item.title;
        this._placeTip();
        this.tip.ease({opacity: 255, duration: 120});
    }

    hideTip(item = null) {
        if (item && item !== this._tipFor)
            return;
        this._tipFor = null;
        this.tip.ease({opacity: 0, duration: 100});
    }

    _placeTip() {
        const it = this._tipFor, [, w] = this.tip.get_preferred_width(-1), [, h] = this.tip.get_preferred_height(-1);
        const x = this.barX + it.x + it.width / 2 + it.actor.translation_x;
        this.tip.set_position(Math.round(clamp(x - w / 2, 4, this.monitor.width - w - 4)), Math.max(0, Math.round(this.head + this.barH * (1 - it.actor.scale_y) - h - 2)));
    }

    // Ẩn hiện

    hold(why, on) {
        if (this._holds.has(why) === on)
            return;
        if (on)
            this._holds.add(why);
        else
            this._holds.delete(why);
        this.check();
    }

    _knock() {
        this._dwell = this.scope.cancel(this._dwell);
        this._dwell = this.scope.later(120, () => {
            this._dwell = 0;
            this.hold('edge', true);
            this.scope.later(900, () => this.hold('edge', false));
        });
    }

    _overview(on) {
        this._over = on;
        this.check();
        this.ctx.wake();
    }

    check() {
        const mode = this.settings.get_string('hide-mode');
        this.covered = mode === 'dodge' && WindowWatch.covers(this.monitor.x + this.barX, this.monitor.y + this.monitor.height - this.barH - MARGIN, this.barW, this.barH);
        const want = !this._over && (mode === 'always' || this._holds.size > 0 || mode === 'dodge' && !this.covered);
        if (want) {
            this._late = this.scope.cancel(this._late);
            this._slide(true);
        } else if (this._over) {
            this._slide(false);
        } else if (this.shown) {
            this._late ||= this.scope.later(350, () => {
                this._late = 0;
                this._slide(false);
            });
        }
    }

    _slide(on) {
        if (this.shown === on)
            return;
        this.shown = on;
        this.edge.reactive = !on;
        if (on)
            this.slider.show();
        else
            this.hideTip();
        this.slider.remove_transition('translation-y');
        this.slider.ease({
            translation_y: on ? 0 : this.H,
            duration: SLIDE,
            mode: on ? Clutter.AnimationMode.EASE_OUT_QUAD : Clutter.AnimationMode.EASE_IN_QUAD,
            // Ẩn hẳn khi trượt xong thì shell không còn phải vẽ gì cho dock.
            onStopped: done => {
                if (done && !this.shown)
                    this.slider.hide();
            },
        });
        this.ctx.wake();
    }

    // Menu và bảng

    adoptMenu(menu) {
        Main.uiGroup.add_child(menu.actor);
        menu.actor.hide();
        this.menus.addMenu(menu);
        menu.connect('open-state-changed', this.scope.guard((_m, open) => {
            this.hold('menu', open);
        }));
    }

    // Kéo thả

    dragging(on) {
        this.hold('drag', on);
        this.hideTip();
        if (!on)
            this._setDrop(-1);
    }

    _setDrop(n) {
        if (this._drop === n)
            return;
        this._drop = n;
        this._arrange();
    }

    _dropIndex(x) {
        const pinned = this.items.filter(it => it.pinned);
        const n = pinned.findIndex(it => x < it.x + it.width / 2);
        return n < 0 ? pinned.length : n;
    }

    handleDragOver(source, _actor, x) {
        const app = source?.app;
        if (!app || app.is_window_backed?.() || !global.settings.is_writable('favorite-apps'))
            return DND.DragMotionResult.NO_DROP;
        this._setDrop(this._dropIndex(x));
        return source.pinned ? DND.DragMotionResult.MOVE_DROP : DND.DragMotionResult.COPY_DROP;
    }

    acceptDrop(source, _actor, x) {
        const app = source?.app;
        if (!app || app.is_window_backed?.() || !global.settings.is_writable('favorite-apps'))
            return false;
        const id = app.get_id(), favs = favorites();
        let pos = this._dropIndex(x);
        const from = favs.getFavorites().findIndex(a => a.get_id() === id);
        this._setDrop(-1);
        if (from >= 0 && from < pos)
            pos--;
        if (from === pos)
            return true;
        // Đổi danh sách ngay lúc này sẽ huỷ biểu tượng mà GNOME còn đang kéo.
        this.scope.idle(() => from >= 0 ? favs.moveFavoriteToPos(id, pos) : favs.addFavoriteAtPos(id, pos));
        return true;
    }

    destroy() {
        this.scope.dispose();
        this.ctx.dockGone(this);
        this._swell?.stop();
        this.scene = null;
        for (const it of this.items)
            it.destroy();
        this.items = [];
        this.strut?.destroy();
        this.edge.destroy();
        this.root.destroy();
    }
}
