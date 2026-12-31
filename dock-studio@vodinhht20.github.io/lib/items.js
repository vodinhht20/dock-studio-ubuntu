import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Mtk from 'gi://Mtk';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as AppFavorites from 'resource:///org/gnome/shell/ui/appFavorites.js';
import {AppMenu} from 'resource:///org/gnome/shell/ui/appMenu.js';
import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

/** Ô vuông trên dock: biểu tượng, chấm báo đang chạy, nhãn tên, menu chuột phải. */
class Item {
    constructor(dock, id, title) {
        this.dock = dock;
        this.id = id;
        this.title = title;
        this.grows = true;
        this.width = dock.icon + dock.gap;
        this.actor = new St.Button({
            style_class: 'ds-item',
            button_mask: St.ButtonMask.ONE | St.ButtonMask.TWO,
            track_hover: true,
            width: this.width,
            height: dock.barH,
        });
        this.actor.set_pivot_point(0.5, 1);
        this.actor.accessible_name = title;
        this.box = new St.Widget({width: this.width, height: dock.barH});
        this.actor.set_child(this.box);
        const g = f => dock.scope.guard(f);
        this.actor.connect('clicked', g((_a, button) => {
            dock.hideTip();
            this.activate(button);
        }));
        this.actor.connect('notify::hover', g(() => this.actor.hover ? dock.showTip(this) : dock.hideTip(this)));
        this.actor.connect('button-press-event', (_a, event) => {
            if (event.get_button() !== Clutter.BUTTON_SECONDARY)
                return Clutter.EVENT_PROPAGATE;
            dock.hideTip();
            g(() => this.popup())();
            return Clutter.EVENT_STOP;
        });
    }

    setIcon(icon) {
        this.icon?.destroy();
        this.icon = icon;
        icon.set_position(this.dock.gap / 2, Math.round((this.dock.barH - this.dock.icon) / 2) - 2);
        this.box.insert_child_at_index(icon, 0);
    }

    activate() {}

    buildMenu() {
        return null;
    }

    popup() {
        this.menu?.destroy();
        const menu = this.menu = this.buildMenu();
        if (!menu)
            return;
        this.dock.adoptMenu(menu);
        menu.open(true);
    }

    bounce() {
        if (!this.icon || !St.Settings.get().enable_animations)
            return;
        this.icon.ease({
            translation_y: -this.dock.icon * 0.32,
            duration: 170,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            repeat_count: 3,
            auto_reverse: true,
            onStopped: () => {
                this.icon.translation_y = 0;
            },
        });
    }

    destroy() {
        this.menu?.destroy();
        this.menu = null;
        this.actor.destroy();
    }
}

export class AppItem extends Item {
    constructor(dock, app, pinned) {
        super(dock, app.get_id(), app.get_name());
        this.app = app;
        this.pinned = pinned;
        this.setIcon(app.create_icon_texture(dock.icon));
        this.dot = new St.Widget({style_class: 'ds-dot'});
        this.box.add_child(this.dot);
        this.actor._delegate = this;
        this._draggable = DND.makeDraggable(this.actor, {timeoutThreshold: 200});
        this._draggable.connect('drag-begin', dock.scope.guard(() => dock.dragging(true)));
        this._draggable.connect('drag-end', dock.scope.guard(() => dock.dragging(false)));
        this.update();
    }

    getDragActor() {
        return this.app.create_icon_texture(this.dock.icon);
    }

    getDragActorSource() {
        return this.actor;
    }

    windows() {
        return this.app.get_windows().filter(w => !w.skip_taskbar);
    }

    update() {
        const on = this.app.state !== Shell.AppState.STOPPED;
        const front = on && Shell.WindowTracker.get_default().focus_app === this.app;
        const w = front ? 12 : 4;
        this.dot.visible = on;
        this.dot.set_size(w, 4);
        this.dot.set_position((this.width - w) / 2, this.dock.barH - 7);
    }

    activate(button) {
        const event = Clutter.get_current_event();
        const ctrl = event && (event.get_state() & Clutter.ModifierType.CONTROL_MASK) !== 0;
        const running = this.app.state === Shell.AppState.RUNNING;
        if (running && (ctrl || button === Clutter.BUTTON_MIDDLE) && this.app.can_open_new_window()) {
            this.bounce();
            this.app.open_new_window(-1);
            return;
        }
        const all = this.windows();
        if (running && Shell.WindowTracker.get_default().focus_app === this.app && all.length) {
            const here = all.filter(w => w.located_on_workspace(global.workspace_manager.get_active_workspace()) && !w.minimized);
            if (here.length === 1) {
                this.aim(here[0]);
                here[0].minimize();
                return;
            }
            if (here.length > 1) {
                Main.activateWindow(here[here.length - 1]);
                return;
            }
        }
        if (this.app.state === Shell.AppState.STOPPED)
            this.bounce();
        this.app.activate();
    }

    /** Cho hiệu ứng thu nhỏ của GNOME bay về đúng biểu tượng. */
    aim(win) {
        const [x, y] = this.actor.get_transformed_position(), [w, h] = this.actor.get_transformed_size();
        win.set_icon_geometry(new Mtk.Rectangle({x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h)}));
    }

    animateLaunch() {
        this.bounce();
    }

    buildMenu() {
        const menu = new AppMenu(this.actor, St.Side.BOTTOM, {favoritesSection: true, showSingleWindows: true});
        menu.setApp(this.app);
        return menu;
    }
}

function simpleMenu(actor, entries) {
    const menu = new PopupMenu.PopupMenu(actor, 0.5, St.Side.BOTTOM);
    for (const [label, fn] of entries)
        menu.addAction(label, fn);
    return menu;
}

export class AppsButton extends Item {
    constructor(dock) {
        super(dock, 'ds:apps', 'Mọi ứng dụng');
        this.setIcon(new St.Icon({icon_name: 'view-app-grid-symbolic', style_class: 'ds-glyph', icon_size: Math.round(dock.icon * 0.62)}));
        const m = Math.round((dock.icon - this.icon.icon_size) / 2);
        this.icon.set_position(this.icon.x + m, this.icon.y + m);
    }

    activate() {
        Main.overview.showApps();
    }

    buildMenu() {
        return simpleMenu(this.actor, [['Cài đặt Dock Studio', () => this.dock.ctx.openPreferences()]]);
    }
}

export class TrashItem extends Item {
    constructor(dock) {
        super(dock, 'ds:trash', 'Thùng rác');
        this._file = Gio.File.new_for_uri('trash:///');
        this._show(false);
        try {
            this._monitor = this._file.monitor_directory(Gio.FileMonitorFlags.NONE, dock.scope.cancellable);
            this._monitor.set_rate_limit(1000);
            this._monitorId = this._monitor.connect('changed', dock.scope.guard(() => this._check()));
        } catch (e) {
            console.debug(`Dock Studio: không theo dõi được thùng rác: ${e.message}`);
        }
        this._check();
    }

    _check() {
        this._file.query_info_async('trash::item-count', Gio.FileQueryInfoFlags.NONE, GLib.PRIORITY_LOW, this.dock.scope.cancellable, (f, res) => {
            try {
                const full = f.query_info_finish(res).get_attribute_uint32('trash::item-count') > 0;
                if (!this._gone)
                    this._show(full);
            } catch (e) {
                if (!e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                    console.debug(`Dock Studio: không đọc được thùng rác: ${e.message}`);
            }
        });
    }

    _show(full) {
        if (this.full === full)
            return;
        this.full = full;
        this.setIcon(new St.Icon({icon_name: full ? 'user-trash-full' : 'user-trash', icon_size: this.dock.icon}));
    }

    activate() {
        Gio.AppInfo.launch_default_for_uri_async('trash:///', global.create_app_launch_context(0, -1), null, null);
    }

    buildMenu() {
        const entries = [['Mở', () => this.activate()]];
        if (this.full)
            entries.push(['Dọn thùng rác…', () => this._empty()]);
        return simpleMenu(this.actor, entries);
    }

    _empty() {
        // Nautilus tự hiện hộp thoại hỏi lại trước khi xoá vĩnh viễn.
        Gio.DBus.session.call('org.gnome.Nautilus', '/org/gnome/Nautilus/FileOperations2', 'org.gnome.Nautilus.FileOperations2',
            'EmptyTrash', new GLib.Variant('(ba{sv})', [true, {}]), null, Gio.DBusCallFlags.NONE, 10000, null, (c, res) => {
                try {
                    c.call_finish(res);
                } catch (e) {
                    logError(e, 'Dock Studio [trash]');
                }
            });
    }

    destroy() {
        this._gone = true;
        if (this._monitorId)
            this._monitor.disconnect(this._monitorId);
        this._monitor?.cancel();
        super.destroy();
    }
}

export class Gap {
    constructor(dock) {
        this.id = 'ds:gap';
        this.width = Math.round(14 * dock.k);
        this.actor = new St.Widget({width: this.width, height: dock.barH});
        const line = new St.Widget({style_class: 'ds-line', width: 1, height: Math.round(dock.icon * 0.7)});
        line.set_position(Math.round(this.width / 2), Math.round((dock.barH - line.height) / 2));
        this.actor.add_child(line);
    }

    destroy() {
        this.actor.destroy();
    }
}

export const favorites = () => AppFavorites.getAppFavorites();
