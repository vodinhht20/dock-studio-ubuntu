import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {Source, Tile, col, meter, row, text} from './tile.js';

const read = (path, scope, fn) => Gio.File.new_for_path(path).load_contents_async(scope.cancellable, (f, res) => {
    try {
        const [, bytes] = f.load_contents_finish(res);
        scope.guard(fn)(new TextDecoder().decode(bytes));
    } catch (e) {
        scope.fail(e);
    }
});
const gb = b => `${(b / 1024 ** 3).toFixed(1).replace('.', ',')} GB`;

export class SystemSource extends Source {
    constructor(ctx) {
        super(ctx, 'system');
        this.cpu = this.mem = 0;
        this.scope.everySeconds(4, () => this.seen && this._poll());
        this._poll();
    }

    _poll() {
        read('/proc/stat', this.scope, s => {
            const v = s.slice(0, s.indexOf('\n')).trim().split(/\s+/).slice(1, 9).map(Number), all = v.reduce((a, b) => a + b, 0), idle = v[3] + v[4];
            if (this._last && all > this._last.all)
                this.cpu = 1 - (idle - this._last.idle) / (all - this._last.all);
            this._last = {all, idle};
        });
        read('/proc/meminfo', this.scope, s => {
            const kb = n => Number(s.match(new RegExp(`^${n}:\\s+(\\d+)`, 'm'))?.[1] ?? 0) * 1024;
            this.total = kb('MemTotal');
            this.used = this.total - kb('MemAvailable');
            this.mem = this.total ? this.used / this.total : 0;
            this.changed();
        });
    }

    details(done) {
        read('/proc/uptime', this.scope, s => {
            const m = Math.floor(Number(s.split(' ')[0]) / 60);
            this.up = m < 60 ? `${m} phút` : m < 1440 ? `${Math.floor(m / 60)} giờ ${m % 60} phút` : `${Math.floor(m / 1440)} ngày ${Math.floor(m % 1440 / 60)} giờ`;
            done();
        });
        Gio.File.new_for_path(GLib.get_home_dir()).query_filesystem_info_async('filesystem::size,filesystem::free', GLib.PRIORITY_LOW, this.scope.cancellable, (f, res) => {
            try {
                const i = f.query_filesystem_info_finish(res), size = i.get_attribute_uint64('filesystem::size');
                this.disk = {size, used: size - i.get_attribute_uint64('filesystem::free')};
                this.scope.guard(done)();
            } catch (e) {
                this.scope.fail(e);
            }
        });
    }
}

export class SystemTile extends Tile {
    constructor(dock, source) {
        super(dock, source, 'system', 112, null);
        const k = this.k, w = this.width - Math.round(6 * k) - Math.round(18 * k) - 2, line = name => {
            const m = meter(w - 52 * k, 5 * k, this.look.accent, 'rgba(255,255,255,0.18)'), n = text(`${this.css(10, {bold: true})}width:${Math.round(22 * k)}px;text-align:right;`);
            return {m, n, box: row({}, text(`${this.css(9.5, {sub: true})}width:${Math.round(30 * k)}px;`, name), m, n)};
        };
        this._cpu = line('CPU');
        this._mem = line('RAM');
        this.face.child = col({style: `spacing:${Math.round(5 * k)}px;`, x_align: Clutter.ActorAlign.CENTER}, this._cpu.box, this._mem.box);
        this.update();
    }

    update() {
        const {cpu, mem} = this.source;
        for (const [l, v] of [[this._cpu, cpu], [this._mem, mem]]) {
            const s = `${Math.round(v * 100)}`;
            if (l.n.text !== s) {
                l.n.text = s;
                l.m.set(v);
            }
        }
        this.face.accessible_name = `CPU ${this._cpu.n.text}%, RAM ${this._mem.n.text}%`;
        if (this.panel)
            this._draw();
    }

    fill() {
        this._draw();
        this.source.details(() => this.panel && this._draw());
    }

    _draw() {
        const s = this.source, p = this.panel;
        p.destroy_all_children();
        p.add_child(text('font-size:13pt;font-weight:700;', 'Tình trạng máy'));
        const line = (name, v, note) => {
            const m = meter(150, 7, '#3fa66a', 'rgba(128,128,128,0.3)');
            m.set(v);
            p.add_child(row({style: 'spacing:10px;padding-top:8px;'}, text('width:52px;', name), m, text('', note)));
        };
        line('CPU', s.cpu, `${Math.round(s.cpu * 100)}%`);
        line('RAM', s.mem, `${gb(s.used ?? 0)} / ${gb(s.total ?? 0)}`);
        if (s.disk)
            line('Ổ đĩa', s.disk.used / s.disk.size, `${gb(s.disk.used)} / ${gb(s.disk.size)}`);
        if (s.up)
            p.add_child(text('padding-top:8px;opacity:0.8;', `Đã chạy ${s.up}`));
    }
}
