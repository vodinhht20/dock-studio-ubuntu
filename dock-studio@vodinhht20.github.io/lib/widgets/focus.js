import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {canvas} from '../scene/ink.js';
import {Source, Tile, button, row, text} from './tile.js';

// GNOME tắt extension khi khoá màn hình; giữ phiên đang đếm ở cấp module để mở khoá là chạy tiếp.
let kept = null;
const now = () => GLib.get_real_time() / 1e6;

export class FocusSource extends Source {
    constructor(ctx) {
        super(ctx, 'focus');
        this.minutes = ctx.settings.get_int('focus-minutes');
        this.scope.connect(ctx.settings, 'changed::focus-minutes', () => {
            this.minutes = ctx.settings.get_int('focus-minutes');
            this.changed();
        });
        if (kept)
            this._run();
    }

    get running() {
        return !!kept?.end;
    }

    get left() {
        return kept ? kept.end ? Math.max(0, kept.end - now()) : kept.left : this.minutes * 60;
    }

    get share() {
        return kept ? this.left / kept.total : 1;
    }

    start(minutes) {
        kept = {total: minutes * 60, end: now() + minutes * 60};
        this._run();
    }

    toggle() {
        if (!kept) {
            this.start(this.minutes);
            return;
        }
        kept = kept.end ? {total: kept.total, left: this.left} : {total: kept.total, end: now() + kept.left};
        this._run();
    }

    reset() {
        kept = null;
        this._run();
    }

    _run() {
        this._timer = this.scope.cancel(this._timer);
        if (this.running)
            this._timer = this.scope.everySeconds(1, () => this._tick());
        this.changed();
    }

    _tick() {
        if (this.left > 0) {
            this.changed();
            return;
        }
        const m = Math.round(kept.total / 60);
        this.reset();
        Main.notify('Hết giờ tập trung', `Đã xong ${m} phút. Nghỉ mắt một chút nhé.`);
        global.display.get_sound_player().play_from_theme('complete', 'Hết giờ tập trung', null);
    }
}

export class FocusTile extends Tile {
    constructor(dock, source) {
        super(dock, source, 'focus', 60, null);
        const s = Math.round(44 * this.k), [r, g, b] = [1, 3, 5].map(i => parseInt(this.look.accent.slice(i, i + 2), 16) / 255);
        this.face.style += 'padding:0;';
        this._ring = canvas(s, s, i => {
            const c = i.c, m = s / 2, w = 3.4 * this.k;
            c.setLineWidth(w);
            c.setSourceRGBA(1, 1, 1, 0.2);
            c.arc(m, m, m - w / 2, 0, 2 * Math.PI);
            c.stroke();
            c.setSourceRGBA(r, g, b, this.source.running ? 1 : 0.65);
            c.arc(m, m, m - w / 2, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * Math.max(0.001, this.source.share));
            c.stroke();
        });
        this._label = text(this.css(14, {bold: true}), '', {x_align: Clutter.ActorAlign.CENTER, x_expand: true, y_expand: true});
        const wrap = new St.Widget({layout_manager: new Clutter.BinLayout(), x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER, width: s, height: s});
        wrap.add_child(this._ring);
        wrap.add_child(this._label);
        this.face.child = wrap;
        this.update();
    }

    update() {
        const l = this.source.left, t = l >= 60 || !this.source.running ? `${Math.ceil(l / 60)}` : `${Math.ceil(l)}s`;
        // Vòng tròn chỉ cần vẽ lại khi nhích thấy được.
        const step = `${Math.round(this.source.share * 120)} ${this.source.running}`;
        if (step !== this._step) {
            this._step = step;
            this._ring.queue_repaint();
        }
        if (this._label.text !== t)
            this._label.text = t;
        this.title = this.source.running ? `Tập trung, còn ${t.endsWith('s') ? t : `${t} phút`}. Bấm để dừng` : `Bấm để tập trung ${Math.ceil(l / 60)} phút`;
        this.face.accessible_name = this.title;
    }

    activate() {
        this.dock.hideTip();
        this.source.toggle();
    }

    fill(menu) {
        const p = this.panel, g = f => this.source.scope.guard(() => {
            menu.close();
            f();
        });
        p.add_child(text('font-size:13pt;font-weight:700;', 'Hẹn giờ tập trung'));
        p.add_child(row({style: 'spacing:6px;padding-top:8px;'}, ...[15, 25, 45, 60].map(m => button(`${m} phút`, g(() => this.source.start(m)), m === this.source.minutes))));
        if (kept)
            p.add_child(row({style: 'spacing:6px;padding-top:8px;'}, button(this.source.running ? 'Tạm dừng' : 'Chạy tiếp', g(() => this.source.toggle())), button('Đặt lại', g(() => this.source.reset()))));
    }
}
