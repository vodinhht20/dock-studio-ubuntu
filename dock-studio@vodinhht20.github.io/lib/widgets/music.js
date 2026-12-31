import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {Source, Tile, col, iconButton, row, text} from './tile.js';

const PREFIX = 'org.mpris.MediaPlayer2', PATH = '/org/mpris/MediaPlayer2', PLAYER = `${PREFIX}.Player`, TIMEOUT = 3000;

export class MusicSource extends Source {
    constructor(ctx) {
        super(ctx, 'music');
        this.players = new Map();
        const bus = this._bus = Gio.DBus.session, F = Gio.DBusSignalFlags, g = f => this.scope.guard(f);
        this._subs = [
            bus.signal_subscribe('org.freedesktop.DBus', 'org.freedesktop.DBus', 'NameOwnerChanged', '/org/freedesktop/DBus', PREFIX, F.MATCH_ARG0_NAMESPACE,
                g((_c, _s, _p, _i, _n, args) => {
                    const [name, , owner] = args.deepUnpack();
                    if (owner) {
                        this._add(name, owner);
                    } else {
                        this.players.delete(name);
                        this.changed();
                    }
                })),
            bus.signal_subscribe(null, 'org.freedesktop.DBus.Properties', 'PropertiesChanged', PATH, PLAYER, F.NONE,
                g((_c, sender, _p, _i, _n, args) => {
                    const [, props] = args.deepUnpack(), p = [...this.players.values()].find(x => x.owner === sender);
                    if (p)
                        this._apply(p, props);
                })),
        ];
        this._call('org.freedesktop.DBus', '/org/freedesktop/DBus', 'org.freedesktop.DBus', 'ListNames', null, r => {
            for (const name of r.deepUnpack()[0].filter(n => n.startsWith(`${PREFIX}.`)))
                this._call('org.freedesktop.DBus', '/org/freedesktop/DBus', 'org.freedesktop.DBus', 'GetNameOwner', new GLib.Variant('(s)', [name]), o => this._add(name, o.deepUnpack()[0]));
        });
    }

    /** Trình phát treo hoặc vừa thoát là chuyện thường, chỉ bỏ qua chứ không tính lỗi. */
    _call(dest, path, iface, method, args, done = null) {
        this._bus.call(dest, path, iface, method, args, null, Gio.DBusCallFlags.NO_AUTO_START, TIMEOUT, this.scope.cancellable, (c, res) => {
            let r;
            try {
                r = c.call_finish(res);
            } catch (e) {
                console.debug(`Dock Studio: ${dest} không trả lời: ${e.message}`);
                return;
            }
            if (done)
                this.scope.guard(done)(r);
        });
    }

    _add(name, owner) {
        const p = {name, owner, status: 'Stopped', title: '', artist: '', art: '', at: 0};
        this.players.set(name, p);
        this._call(name, PATH, 'org.freedesktop.DBus.Properties', 'GetAll', new GLib.Variant('(s)', [PLAYER]), r => this._apply(p, r.deepUnpack()[0]));
    }

    _apply(p, props) {
        const status = props.PlaybackStatus?.deepUnpack?.(), meta = props.Metadata?.deepUnpack?.();
        if (typeof status === 'string')
            p.status = status;
        if (meta && typeof meta === 'object') {
            const get = k => meta[k]?.recursiveUnpack?.(), artist = get('xesam:artist');
            p.title = String(get('xesam:title') ?? '');
            p.artist = Array.isArray(artist) ? artist.join(', ') : String(artist ?? '');
            p.art = String(get('mpris:artUrl') ?? '');
        }
        p.at = GLib.get_monotonic_time();
        this.changed();
    }

    get current() {
        return [...this.players.values()].filter(p => p.title && p.status !== 'Stopped')
            .sort((a, b) => (b.status === 'Playing') - (a.status === 'Playing') || b.at - a.at)[0] ?? null;
    }

    send(method) {
        const p = this.current;
        if (p)
            this._call(p.name, PATH, PLAYER, method, null);
    }

    stop() {
        this._subs.forEach(id => this._bus.signal_unsubscribe(id));
        super.stop();
    }
}

/** Chỉ nhận ảnh bìa có sẵn trên máy, không tải từ địa chỉ do trình phát đưa ra. */
const cover = (p, size) => new St.Icon({
    icon_size: Math.round(size), y_align: Clutter.ActorAlign.CENTER, style: 'border-radius:6px;',
    ...p?.art.startsWith('file://') ? {gicon: new Gio.FileIcon({file: Gio.File.new_for_uri(p.art)}), fallback_icon_name: 'audio-x-generic-symbolic'} : {icon_name: 'audio-x-generic-symbolic'},
});

export class MusicTile extends Tile {
    constructor(dock, source) {
        super(dock, source, 'music', 158, null);
        this.update();
    }

    update() {
        const p = this.source.current, key = p ? [p.name, p.title, p.artist, p.art, p.status].join('\n') : '';
        if (key === this._key)
            return;
        this._key = key;
        const k = this.k, on = p?.status === 'Playing';
        this.face.child?.destroy();
        const icon = cover(p, p?.art.startsWith('file://') ? 36 * k : 22 * k);
        icon.style += `color:${this.look.ink};`;
        const names = col({x_expand: true}, text(this.css(11.5, {bold: true}), p ? p.title : 'Chưa phát nhạc'));
        names.add_child(text(this.css(10, {sub: true}), p ? p.artist || 'Không rõ nghệ sĩ' : 'Mở nhạc để hiện ở đây'));
        const r = row({style: `spacing:${Math.round(8 * k)}px;`, x_expand: true}, icon, names);
        if (p)
            r.add_child(iconButton(on ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic', 15 * k, this.look.ink, this.source.scope.guard(() => this.source.send('PlayPause'))));
        this.face.child = r;
        this.title = p ? `${p.title}${p.artist ? `, ${p.artist}` : ''}` : null;
        this.face.accessible_name = this.title ?? 'Chưa phát nhạc';
        if (this.panel)
            this._draw();
    }

    fill() {
        this._draw();
    }

    _draw() {
        const p = this.source.current, box = this.panel, g = m => this.source.scope.guard(() => this.source.send(m));
        box.destroy_all_children();
        if (!p) {
            box.add_child(text('', 'Chưa có trình phát nhạc nào đang chạy.'));
            return;
        }
        box.add_child(row({style: 'spacing:12px;'}, cover(p, 72), col({}, text('font-size:12pt;font-weight:700;max-width:260px;', p.title), text('max-width:260px;opacity:0.8;', p.artist))));
        box.add_child(row({style: 'spacing:14px;padding-top:10px;', x_align: Clutter.ActorAlign.CENTER},
            iconButton('media-skip-backward-symbolic', 20, '#8a8f98', g('Previous')),
            iconButton(p.status === 'Playing' ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic', 26, '#8a8f98', g('PlayPause')),
            iconButton('media-skip-forward-symbolic', 20, '#8a8f98', g('Next'))));
    }
}
