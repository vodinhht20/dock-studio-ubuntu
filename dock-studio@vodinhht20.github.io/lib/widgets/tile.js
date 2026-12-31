import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';

import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {Scope} from '../safety.js';
import {canvas, quad, rect} from '../scene/ink.js';

export const text = (style, str = '', props = {}) => {
    const l = new St.Label({style, text: str, y_align: Clutter.ActorAlign.CENTER, ...props});
    l.clutter_text.ellipsize = Pango.EllipsizeMode.END;
    return l;
};
export const row = (props = {}, ...kids) => box(false, props, kids);
export const col = (props = {}, ...kids) => box(true, props, kids);
function box(vertical, props, kids) {
    const b = new St.BoxLayout({vertical, y_align: Clutter.ActorAlign.CENTER, ...props});
    kids.forEach(k => b.add_child(k));
    return b;
}

/** Nguồn dữ liệu dùng chung cho các dock; hỏng thì chỉ tiện ích đó bị gỡ. */
export class Source {
    constructor(ctx, kind) {
        this.ctx = ctx;
        this.tiles = new Set();
        this.scope = new Scope(kind, () => ctx.dropWidget(kind), 4);
    }

    changed() {
        for (const t of this.tiles)
            this.scope.guard(() => t.update())();
    }

    /** Có dock nào đang hiện để người dùng nhìn thấy không. */
    get seen() {
        return this.ctx.docks.some(d => d.live);
    }

    stop() {
        this.scope.dispose();
    }
}

/** Ô tiện ích trên dock: nền mờ, bấm mở bảng chi tiết. */
export class Tile {
    constructor(dock, source, kind, units, title) {
        this.dock = dock;
        this.source = source;
        this.id = `ds:w:${kind}`;
        this.title = title;
        this.k = dock.k;
        const {k} = this, look = dock.ctx.look;
        this.look = look;
        this.width = Math.round(units * k);
        this.actor = new St.Widget({width: this.width, height: dock.barH});
        const m = Math.round(3 * k), h = Math.round(54 * k), r = Math.round(13 * k), w = this.width - m * 2, y = Math.round((dock.barH - h) / 2);
        const edge = `border-radius:${r}px;border:1px solid`, plate = `background-color:${look.tile};${edge} ${look.line};`;
        if (look.flap) {
            const back = new St.Widget({x: m, y, width: w, height: h, style: plate});
            back.add_child(canvas(w, h, i => i.clip(rect(0, 0, w, h, r), () => i.s([['M', 0, 1], quad([0, 1], [w / 2, 17 * k], [w, 1])], look.flap, 1, 0.45))));
            this.actor.add_child(back);
        }
        this.face = new St.Button({
            x: m, y, width: w, height: h, track_hover: true,
            style: `${look.flap ? `${edge} transparent;` : plate}padding:0 ${Math.round(9 * k)}px;`,
            style_class: 'ds-tile', accessible_name: title,
        });
        this.actor.add_child(this.face);
        const g = f => source.scope.guard(f);
        this.face.connect('clicked', g(() => this.activate()));
        this.face.connect('notify::hover', g(() => this.face.hover ? dock.showTip(this) : dock.hideTip(this)));
        this.face.connect('button-press-event', (_a, event) => {
            if (event.get_button() !== Clutter.BUTTON_SECONDARY)
                return Clutter.EVENT_PROPAGATE;
            g(() => this.popup())();
            return Clutter.EVENT_STOP;
        });
        source.tiles.add(this);
    }

    css(px, {bold = false, sub = false, color = null} = {}) {
        return `font-size:${Math.max(8, px * this.k).toFixed(1)}px;font-weight:${bold ? 700 : 500};color:${color ?? (sub ? this.look.sub : this.look.ink)};`;
    }

    update() {}

    activate() {
        this.popup();
    }

    popup() {
        this.dock.hideTip();
        if (this.menu?.isOpen) {
            this.menu.close();
            return;
        }
        this.menu?.destroy();
        const menu = this.menu = new PopupMenu.PopupMenu(this.face, 0.5, St.Side.BOTTOM);
        this.panel = new St.BoxLayout({vertical: true, x_expand: true, style_class: 'ds-panel-box'});
        menu.box.add_child(this.panel);
        this.fill(menu);
        this.dock.adoptMenu(menu);
        menu.connect('open-state-changed', (_m, open) => {
            if (!open)
                this.panel = null;
        });
        menu.open(true);
    }

    fill() {}

    destroy() {
        this.source.tiles.delete(this);
        this.menu?.destroy();
        this.menu = this.panel = null;
        this.actor.destroy();
    }
}

export const button = (label, fn, on = false) => {
    const b = new St.Button({label, style_class: on ? 'ds-chip ds-chip-on' : 'ds-chip', can_focus: true});
    b.connect('clicked', fn);
    return b;
};
export const iconButton = (icon, size, color, fn) => {
    const b = new St.Button({style_class: 'ds-icon-button', y_align: Clutter.ActorAlign.CENTER, can_focus: true,
        child: new St.Icon({icon_name: icon, icon_size: Math.round(size), style: `color:${color};`})});
    b.connect('clicked', fn);
    return b;
};
/** Thanh mức ngang; đặt giá trị 0…1 qua hàm trả về. */
export function meter(w, h, color, back) {
    const a = new St.Widget({width: Math.round(w), height: Math.max(3, Math.round(h)), y_align: Clutter.ActorAlign.CENTER, style: `background-color:${back};border-radius:4px;`});
    const f = new St.Widget({height: a.height, width: 0, style: `background-color:${color};border-radius:4px;`});
    a.add_child(f);
    a.set = v => {
        f.width = Math.round(Math.max(0, Math.min(1, v)) * a.width);
    };
    return a;
}
