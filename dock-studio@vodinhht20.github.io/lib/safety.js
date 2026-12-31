import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {ExtensionState} from 'resource:///org/gnome/shell/misc/extensionUtils.js';

/** Số nguồn, tín hiệu và phạm vi còn sống. Bài chạy thử đọc số này để tìm chỗ rò. */
export const live = {scopes: 0, sources: 0, signals: 0};

const WINDOW_US = 60 * 1000000;

/**
 * Giữ mọi timer, tín hiệu và yêu cầu bất đồng bộ của một phần của dock.
 * Lỗi lặp lại quá giới hạn trong một phút thì gọi onTrip để tắt riêng phần đó.
 */
export class Scope {
    constructor(name, onTrip = null, limit = 5) {
        this.name = name;
        this.dead = false;
        this.tripped = false;
        this.cancellable = new Gio.Cancellable();
        this._onTrip = onTrip;
        this._limit = limit;
        this._errors = [];
        this._sources = new Set();
        this._signals = [];
        live.scopes++;
    }

    guard(fn) {
        return (...args) => {
            if (this.dead)
                return undefined;
            try {
                const r = fn(...args);
                if (r instanceof Promise)
                    r.catch(e => this.fail(e));
                return r;
            } catch (e) {
                this.fail(e);
                return undefined;
            }
        };
    }

    fail(e) {
        if (this.dead || e?.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
            return;
        logError(e, `Dock Studio [${this.name}]`);
        const now = GLib.get_monotonic_time();
        this._errors = this._errors.filter(t => now - t < WINDOW_US);
        this._errors.push(now);
        if (this._errors.length >= this._limit)
            this.trip();
    }

    trip() {
        if (this.tripped || !this._onTrip)
            return;
        this.tripped = true;
        // Không gỡ ngay: đang đứng trong callback của chính phần bị lỗi.
        GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            try {
                if (!this.dead)
                    this._onTrip(this);
            } catch (e) {
                logError(e, `Dock Studio [${this.name}] trip`);
            }
            return GLib.SOURCE_REMOVE;
        });
    }

    _track(add, fn) {
        const run = this.guard(fn);
        let id = 0;
        id = add(() => {
            const keep = !this.dead && run() === true;
            if (!keep && this._sources.delete(id))
                live.sources--;
            return keep ? GLib.SOURCE_CONTINUE : GLib.SOURCE_REMOVE;
        });
        this._sources.add(id);
        live.sources++;
        return id;
    }

    later(ms, fn) {
        return this._track(cb => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, cb), () => {
            fn();
            return false;
        });
    }

    idle(fn) {
        return this._track(cb => GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, cb), () => {
            fn();
            return false;
        });
    }

    /** Lặp lại tới khi bị gỡ, kể cả khi một lượt bị lỗi. */
    every(ms, fn) {
        const run = this.guard(fn);
        return this._track(cb => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, cb), () => {
            run();
            return true;
        });
    }

    everySeconds(s, fn) {
        const run = this.guard(fn);
        return this._track(cb => GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, s, cb), () => {
            run();
            return true;
        });
    }

    cancel(id) {
        if (id && this._sources.delete(id)) {
            GLib.source_remove(id);
            live.sources--;
        }
        return 0;
    }

    /** Chỉ dùng cho đối tượng sống lâu hơn phần này; actor của dock tự gỡ tín hiệu khi bị huỷ. */
    connect(obj, signal, fn) {
        const id = obj.connect(signal, this.guard(fn));
        this._signals.push({obj, id});
        live.signals++;
        return id;
    }

    forget(obj) {
        this._signals = this._signals.filter(s => {
            if (s.obj !== obj)
                return true;
            obj.disconnect(s.id);
            live.signals--;
            return false;
        });
    }

    dispose() {
        if (this.dead)
            return;
        this.dead = true;
        this.cancellable.cancel();
        for (const id of this._sources)
            GLib.source_remove(id);
        live.sources -= this._sources.size;
        this._sources.clear();
        for (const {obj, id} of this._signals) {
            try {
                obj.disconnect(id);
            } catch (e) {
                logError(e, `Dock Studio [${this.name}] dispose`);
            }
        }
        live.signals -= this._signals.length;
        this._signals = [];
        live.scopes--;
    }
}

/**
 * Dấu "đang khởi động". Còn sót lại từ lần trước nghĩa là lần đó không chạy êm nổi một phút.
 * Dùng tệp thay cho GSettings vì dconf ghi trễ, shell sập thì mất.
 */
export class StartMark {
    constructor() {
        const dir = GLib.build_filenamev([GLib.get_user_state_dir(), 'dock-studio']);
        GLib.mkdir_with_parents(dir, 0o700);
        this._path = GLib.build_filenamev([dir, 'starting']);
        this.found = GLib.file_test(this._path, GLib.FileTest.EXISTS);
    }

    set() {
        try {
            GLib.file_set_contents(this._path, '1');
        } catch (e) {
            logError(e, 'Dock Studio [mark]');
        }
    }

    clear() {
        GLib.unlink(this._path);
    }
}

/**
 * Tạm dừng Ubuntu Dock mà không ghi vào thiết lập: shell sập thì lần đăng nhập sau nó tự có lại.
 * GNOME không bảo đảm thứ tự bật extension và có lúc tự tắt rồi bật lại các extension khác,
 * nên trong lúc tạm dừng, lệnh bật tắt của GNOME chỉ được ghi nhớ và áp dụng khi trả lại.
 */
export class UbuntuDock {
    constructor(manager, scope, uuid = 'ubuntu-dock@ubuntu.com') {
        this._manager = manager;
        this._uuid = uuid;
        this._obj = null;
        this._wanted = false;
        scope.connect(manager, 'extension-state-changed', (_m, ext) => {
            if (ext.uuid === uuid && this._wanted)
                this._take(ext);
        });
    }

    pause() {
        this._wanted = true;
        const ext = this._manager.lookup(this._uuid);
        if (ext)
            this._take(ext);
    }

    _take(ext) {
        const obj = ext.stateObj;
        if (this._obj || !obj || ![ExtensionState.ACTIVE, ExtensionState.ACTIVATING, ExtensionState.INACTIVE].includes(ext.state))
            return;
        this._obj = obj;
        this._on = ext.state === ExtensionState.ACTIVE;
        if (this._on)
            obj.disable();
        obj.enable = () => {
            this._on = true;
        };
        obj.disable = () => {
            this._on = false;
        };
    }

    resume() {
        this._wanted = false;
        const obj = this._obj;
        if (!obj)
            return;
        this._obj = null;
        delete obj.enable;
        delete obj.disable;
        if (this._on)
            obj.enable();
    }
}
