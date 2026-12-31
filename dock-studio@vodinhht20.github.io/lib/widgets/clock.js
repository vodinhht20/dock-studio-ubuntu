import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GnomeDesktop from 'gi://GnomeDesktop';
import St from 'gi://St';

import {lunar} from './lunar.js';
import {Source, Tile, button, col, row, text} from './tile.js';

const DAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const LONG = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const ymd = d => [d.get_day_of_month(), d.get_month(), d.get_year()];
const moon = (...a) => {
    const l = lunar(...a);
    return `${l.day}/${l.month}${l.leap ? ' nhuận' : ''}`;
};

export class ClockSource extends Source {
    constructor(ctx) {
        super(ctx, 'clock');
        // Đồng hồ của GNOME tự bù khi máy ngủ dậy hoặc đổi múi giờ.
        this._wall = new GnomeDesktop.WallClock();
        this.scope.connect(this._wall, 'notify::clock', () => this.changed());
    }
}

export class ClockTile extends Tile {
    constructor(dock, source) {
        super(dock, source, 'clock', 128, null);
        const centre = {x_align: Clutter.ActorAlign.CENTER};
        this._time = text(this.css(20, {bold: true}), '', centre);
        this._date = text(this.css(10.5, {sub: true}), '', centre);
        this.face.child = col({}, this._time, this._date);
        this.update();
    }

    update() {
        const now = GLib.DateTime.new_now_local(), [d, m, y] = ymd(now);
        this._time.text = now.format('%H:%M');
        this._date.text = `${DAYS[now.get_day_of_week() % 7]} ${d}/${m} · ÂL ${moon(d, m, y)}`;
        this.face.accessible_name = `${this._time.text}, ${this._date.text}`;
    }

    fill() {
        const now = GLib.DateTime.new_now_local();
        this._month = GLib.DateTime.new_local(now.get_year(), now.get_month(), 1, 0, 0, 0);
        this._draw();
    }

    _turn(n) {
        this._month = n ? this._month.add_months(n) : GLib.DateTime.new_local(...ymd(GLib.DateTime.new_now_local()).reverse().slice(0, 2), 1, 0, 0, 0);
        this._draw();
    }

    _draw() {
        const p = this.panel, now = GLib.DateTime.new_now_local(), today = ymd(now), g = f => this.source.scope.guard(f);
        p.destroy_all_children();
        p.add_child(text('font-size:13pt;font-weight:700;', `${LONG[now.get_day_of_week() % 7]}, ${today[0]} tháng ${today[1]}, ${today[2]}`));
        p.add_child(text('opacity:0.8;', `Âm lịch ${moon(...today)}`));
        const [, m, y] = ymd(this._month);
        p.add_child(row({style: 'spacing:6px;padding-top:8px;'},
            text('font-weight:700;', `Tháng ${m}, ${y}`, {x_expand: true}),
            button('‹', g(() => this._turn(-1))), button('Hôm nay', g(() => this._turn(0))), button('›', g(() => this._turn(1)))));
        const grid = new St.Widget({layout_manager: new Clutter.GridLayout({column_spacing: 2, row_spacing: 2}), style: 'padding-top:6px;'}), g2 = grid.layout_manager;
        for (let i = 0; i < 7; i++)
            g2.attach(text('font-size:9pt;font-weight:700;width:40px;text-align:center;', DAYS[(i + 1) % 7]), i, 0, 1, 1);
        const lead = this._month.get_day_of_week() - 1, days = this._month.add_months(1).add_days(-1).get_day_of_month();
        for (let d = 1; d <= days; d++) {
            const on = d === today[0] && m === today[1] && y === today[2], l = lunar(d, m, y), i = lead + d - 1;
            const cell = col({style: `width:40px;padding:3px 0;border-radius:8px;${on ? 'background-color:#d9480f;color:#fff;' : ''}`},
                text('font-size:10.5pt;font-weight:600;', `${d}`, {x_align: Clutter.ActorAlign.CENTER}),
                text(`font-size:7.5pt;${on ? '' : 'color:#9aa0a6;'}`, l.day === 1 ? `1/${l.month}` : `${l.day}`, {x_align: Clutter.ActorAlign.CENTER}));
            g2.attach(cell, i % 7, 1 + Math.floor(i / 7), 1, 1);
        }
        p.add_child(grid);
    }
}
