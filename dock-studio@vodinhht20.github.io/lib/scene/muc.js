import {canvas, rect} from './ink.js';

export const look = {ink: '#f1f1ee', sub: '#a2a3a6', tile: 'rgba(34,35,39,1)', line: 'rgba(255,255,255,0.05)', accent: '#f1f1ee', lift: 0};

/** Mực: nền phẳng, không có gì chuyển động. */
export class Muc {
    constructor(layer, {w, h, top, k}) {
        this.moves = false;
        const r = 20 * k;
        const bg = canvas(w, h, i => {
            i.f(rect(0, 0, w, h, r), 0x0D0E10);
            i.s(rect(0.5, 0.5, w - 1, h - 1, r - 0.5), 0xFFFFFF, 1, 0.12);
        });
        bg.set_position(0, top);
        layer.add_child(bg);
    }

    tick() {}
}
