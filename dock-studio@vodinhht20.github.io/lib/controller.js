import Shell from 'gi://Shell';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {Dock, WindowWatch} from './dock.js';
import {favorites} from './items.js';
import {Herd} from './pets/pets.js';
import {Scope, StartMark, UbuntuDock} from './safety.js';
import {monotonic} from './scene/ink.js';
import * as CauRong from './scene/caurong.js';
import * as HaNoi from './scene/hanoi.js';
import * as Muc from './scene/muc.js';
import * as Tau from './scene/tau.js';
import * as Tet from './scene/tet.js';
import {ClockSource, ClockTile} from './widgets/clock.js';
import {FocusSource, FocusTile} from './widgets/focus.js';
import {MusicSource, MusicTile} from './widgets/music.js';
import {SystemSource, SystemTile} from './widgets/system.js';
import {WeatherSource, WeatherTile} from './widgets/weather.js';

// Cảnh trôi chậm chỉ cần 15 hình mỗi giây; lửa, nước và lúc thú chạy nhảy cần 20.
const CALM_MS = 66;
const BUSY_MS = 50;
const SCENES = {
    muc: [Muc.Muc, Muc.look], caurong: [CauRong.CauRong, CauRong.look], hanoi: [HaNoi.HaNoi, HaNoi.look],
    tet: [Tet.Tet, Tet.look], tau: [Tau.Tau, Tau.look],
};

const WIDGETS = {
    clock: {units: 128, Source: ClockSource, Tile: ClockTile},
    music: {units: 158, Source: MusicSource, Tile: MusicTile},
    weather: {units: 96, Source: WeatherSource, Tile: WeatherTile},
    system: {units: 112, Source: SystemSource, Tile: SystemTile},
    focus: {units: 60, Source: FocusSource, Tile: FocusTile},
};

/** Nối thiết lập, các dock, cảnh, tiện ích và thú; giữ một nhịp vẽ chung. */
export class Controller {
    constructor(extension) {
        this.extension = extension;
        this.settings = extension.getSettings();
        this.docks = [];
        this._sources = new Map();
        this._dropped = new Set();
        this._t = 60;
        this._timer = 0;
        this._cost = 0;
    }

    start() {
        this.scope = new Scope('dock', () => this.fatal(), 6);
        const mark = this._mark = new StartMark();
        this.light = mark.found;
        mark.set();
        this.scope.connect(global, 'shutdown', () => mark.clear());
        this.scope.later(60000, () => mark.clear());

        const {scope, settings} = this;
        this.ubuntu = new UbuntuDock(Main.extensionManager, scope);
        this.watch = new WindowWatch(scope, () => this.docks.forEach(d => d.check()));
        this._startHerd();
        this._build();
        // Dừng Ubuntu Dock giữa hiệu ứng đăng nhập thì chính nó báo lỗi.
        if (Main.layoutManager._startingUp)
            scope.connect(Main.layoutManager, 'startup-complete', () => scope.idle(() => this._replace()));
        else
            this._replace();

        const apps = Shell.AppSystem.get_default();
        const soon = () => this._soon();
        scope.connect(favorites(), 'changed', soon);
        scope.connect(apps, 'app-state-changed', soon);
        scope.connect(apps, 'installed-changed', soon);
        scope.connect(Shell.WindowTracker.get_default(), 'notify::focus-app', () => this.docks.forEach(d => d.refresh()));
        scope.connect(Main.layoutManager, 'monitors-changed', () => this._build());
        scope.connect(St.Settings.get(), 'notify::enable-animations', () => this.wake());
        for (const k of ['theme', 'icon-size', 'magnify', 'magnify-scale', 'show-running', 'show-trash', 'widgets'])
            scope.connect(settings, `changed::${k}`, soon);
        scope.connect(settings, 'changed::all-monitors', () => this._build());
        scope.connect(settings, 'changed::hide-mode', () => this.docks.forEach(d => {
            d._strut();
            d.check();
        }));
        scope.connect(settings, 'changed::animate', () => this.wake());
        scope.connect(settings, 'changed::replace-ubuntu-dock', () => this._replace());
        if (this.light)
            Main.notify('Dock Studio', 'Lần trước dock không chạy êm nên lần này mở ở chế độ nhẹ, không cảnh động và không thú.');
    }

    get theme() {
        const t = this.light || this._plain ? 'muc' : this.settings.get_string('theme');
        return SCENES[t] ? t : 'muc';
    }

    sceneFor() {
        const [Scene, look] = SCENES[this.theme];
        return {Scene, look};
    }

    get look() {
        return SCENES[this.theme][1];
    }

    widgetKinds() {
        const kinds = [...new Set(this.settings.get_strv('widgets'))].filter(k => WIDGETS[k] && !this._dropped.has(k));
        for (const [k, s] of this._sources) {
            if (!kinds.includes(k)) {
                this._sources.delete(k);
                s.stop();
            }
        }
        return kinds.map(kind => ({kind, units: WIDGETS[kind].units}));
    }

    makeWidget(kind, dock) {
        let s = this._sources.get(kind);
        try {
            if (!s)
                this._sources.set(kind, s = new WIDGETS[kind].Source(this));
            return new WIDGETS[kind].Tile(dock, s);
        } catch (e) {
            logError(e, `Dock Studio [${kind}]`);
            this.dropWidget(kind);
            return null;
        }
    }

    /** Tiện ích lỗi liên tục thì bỏ riêng nó tới lần đăng nhập sau, dock vẫn chạy. */
    dropWidget(kind) {
        this._dropped.add(kind);
        this._soon();
    }

    _startHerd() {
        if (this.light)
            return;
        try {
            this.herd = new Herd(this, () => this._dropHerd());
        } catch (e) {
            logError(e, 'Dock Studio [pets]');
        }
    }

    _dropHerd() {
        const h = this.herd;
        this.herd = null;
        try {
            h?.stop();
        } catch (e) {
            logError(e, 'Dock Studio [pets]');
        }
        if (!this._stopped)
            this.wake();
    }

    dockChanged(dock) {
        if (dock.primary && this.herd)
            this.herd.scope.guard(() => this.herd.attach(dock))();
    }

    dockGone(dock) {
        this.herd?.detach(dock);
    }

    openPreferences() {
        this.extension.openPreferences();
    }

    _replace() {
        if (this.settings.get_boolean('replace-ubuntu-dock'))
            this.ubuntu.pause();
        else
            this.ubuntu.resume();
    }

    _soon() {
        this._pending ||= this.scope.later(60, () => {
            this._pending = 0;
            this.docks.forEach(d => d.rebuild());
        });
    }

    _build() {
        this.docks.forEach(d => d.destroy());
        this.docks = [];
        const {monitors, primaryIndex} = Main.layoutManager;
        for (const m of monitors) {
            if (m.index === primaryIndex || this.settings.get_boolean('all-monitors'))
                this.docks.push(new Dock(this, m, m.index === primaryIndex));
        }
        this.wake();
    }

    // Nhịp vẽ: chỉ chạy khi có dock đang hiện và có thứ chuyển động.

    get moving() {
        return !this.light && this.settings.get_boolean('animate') && St.Settings.get().enable_animations &&
            this.docks.some(d => d.primary && d.live && this.animated(d));
    }

    animated(dock) {
        return !!dock.scene?.moves || !!this.herd?.active;
    }

    wake() {
        const on = this.moving;
        if (on && !this._timer) {
            this._last = monotonic();
            this._pace = CALM_MS;
            this._timer = this.scope.every(CALM_MS, () => this._tick());
        } else if (!on && this._timer) {
            this._timer = this.scope.cancel(this._timer);
        }
    }

    _tick() {
        const now = monotonic(), dt = Math.min(0.2, now - this._last);
        this._last = now;
        this._t += dt;
        for (const d of this.docks) {
            if (d.primary && d.live)
                this.draw(d, dt);
        }
        this._cost += (monotonic() - now - this._cost) * 0.05;
        const pace = this.docks.some(d => d.primary && d.live && this.busy(d)) ? BUSY_MS : CALM_MS;
        if (pace !== this._pace) {
            this._pace = pace;
            this.scope.cancel(this._timer);
            this._timer = this.scope.every(pace, () => this._tick());
        }
    }

    busy(dock) {
        return !!dock.scene.busy || !!this.herd?.lively;
    }

    draw(dock, dt) {
        if (dock.scene.moves) {
            try {
                dock.scene.tick(this._t, dt);
            } catch (e) {
                this.dropScene(e);
            }
        }
        const {herd} = this;
        if (herd?.active)
            herd.scope.guard(() => herd.tick(dt))();
    }

    /** Cảnh lỗi thì lùi về giao diện Mực, dock và tiện ích vẫn chạy. */
    dropScene(e) {
        logError(e, `Dock Studio [${this.theme}]`);
        this._plain = true;
        this._soon();
    }

    /** Lỗi không cứu được ở khung dock: gỡ hết và trả Ubuntu Dock. */
    fatal() {
        this.stop();
        Main.notify('Dock Studio', 'Dock gặp lỗi nên đã tự tắt. Ubuntu Dock đã được trả lại.');
    }

    stop() {
        if (this._stopped)
            return;
        this._stopped = true;
        this.scope?.dispose();
        this._dropHerd();
        this.docks.forEach(d => {
            try {
                d.destroy();
            } catch (e) {
                logError(e, 'Dock Studio [stop]');
            }
        });
        this.docks = [];
        this._sources.forEach(s => {
            try {
                s.stop();
            } catch (e) {
                logError(e, 'Dock Studio [stop]');
            }
        });
        this._sources.clear();
        CauRong.purge();
        this._mark?.clear();
        this.ubuntu?.resume();
        this.settings = null;
    }
}
