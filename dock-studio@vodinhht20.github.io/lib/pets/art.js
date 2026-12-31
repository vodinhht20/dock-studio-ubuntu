import Cairo from 'cairo';
import Rsvg from 'gi://Rsvg';

import {hash, oval, rect} from '../scene/ink.js';
import {isCat, isDog} from './breeds.js';

const PAD = 5, parts = new Map();

/** Một phần hình thú, vẽ sẵn từ SVG ở đúng cỡ đang dùng. */
export function part(dir, kind, name, res) {
    const key = `${kind}-${name}@${res.toFixed(2)}`;
    if (parts.has(key))
        return parts.get(key);
    let p = null;
    const file = name === 'earshade' ? 'ear' : name;
    try {
        const svg = Rsvg.Handle.new_from_file(`${dir}/${kind}-${file}.svg`), view = new Rsvg.Rectangle({x: PAD, y: PAD, width: 32, height: 32});
        const [, ink] = svg.get_geometry_for_layer(null, view);
        const x = Math.max(0, ink.x - 1), y = Math.max(0, ink.y - 1), w = Math.min(42 - x, ink.width + 2), h = Math.min(42 - y, ink.height + 2);
        const s = new Cairo.ImageSurface(Cairo.Format.ARGB32, Math.ceil(w * res), Math.ceil(h * res)), c = new Cairo.Context(s);
        c.scale(res, res);
        c.translate(-x, -y);
        svg.render_document(c, view);
        if (name === 'earshade') {
            c.setOperator(Cairo.Operator.ATOP);
            c.setSourceRGBA(0.29, 0.14, 0.086, 0.28);
            c.paint();
        }
        c.$dispose();
        p = {s, x: x - PAD, y: y - PAD, res};
    } catch (e) {
        logError(e, `Dock Studio [pets] ${kind}-${file}`);
    }
    parts.set(key, p);
    return p;
}
export const purge = () => parts.clear();

/** Món ăn đặt trên đất, `left` là phần còn lại. */
export function food(i, kind, left) {
    const draw = () => {
        if (isCat(kind)) {
            i.v('M-9 -4 C-5 -9 4 -9 7.4 -4.2 L12.4 -8 L11.4 -3.8 L12.4 0 L7.4 -3 C4 0.6 -5 0.6 -9 -4 Z', [0x7F98A8, 0xD9E4E8]);
            i.f(oval(-5.8, -4.8, 0.9, 0.9), 0x14181C);
            i.s('M-3.6 -6.6 C-2.8 -5 -2.8 -3 -3.6 -1.4', 0x51697A, 0.6);
            i.s('M-0.4 -5.6 Q1 -4 -0.4 -2.4 M2.2 -5.6 Q3.6 -4 2.2 -2.4 M4.8 -5.4 Q5.8 -4 4.8 -2.8', 0x51697A, 0.5, 0.8);
        } else if (isDog(kind)) {
            i.v('M-7 -5.4 C-10 -9.4 -13.4 -6 -10.8 -3.8 C-13.4 -1.6 -10 1.4 -7 -2.2 L7 -2.2 C10 1.4 13.4 -1.6 10.8 -3.8 C13.4 -6 10 -9.4 7 -5.4 Z', [0xFFFDF4, 0xDCCDB0]);
            i.l(-6, -4.4, 5, -4.4, 0xBFAE8E, 0.5, 0.7);
        } else if (kind === 'fox') {
            for (const [x, y, q] of [[-5, -3, 0xC2263F], [0.6, -3, 0xD9334C], [6, -3, 0xB11E36], [-2.2, -6.8, 0xD9334C], [3.4, -6.8, 0xC2263F]]) {
                i.f(oval(x, y, 3, 3), q);
                i.f(oval(x - 1, y - 1.1, 0.8, 0.7), 0xFFFFFF, 0.7);
            }
            i.f('M0 -9 C3 -13 7 -12.4 8 -10.4 C5 -8.6 2.4 -8.4 0 -9 Z', 0x4C9A4A);
        } else if (kind === 'rabbit') {
            i.v('M-11 -2.4 C-7 -6.6 1 -8.4 5.6 -7.4 C8.4 -6.4 8.2 -1.6 5.4 -0.8 C0 0.6 -7 -0.4 -11 -2.4 Z', [0xF79A3E, 0xDB6A1C]);
            i.s('M-4 -5.6 L-3 -4 M0 -7 L0.6 -5 M3 -1.2 L2.6 -2.8 M-2 -1 L-1.6 -2.2', 0xA94A0E, 0.6, 0.8);
            for (const y of [-11, -7, -3.4])
                i.at(0, 0, 1, () => i.f('M6 -4.4 C9 -6 12 -6 15 -4.4 C12 -3 9 -3 6 -4.4 Z', 0x57A34A), {rot: (y + 7) * 0.07});
        } else if (kind === 'capy') {
            i.f('M-11 -8.6 C-9 2.4 9 2.4 11 -8.6 Z', 0x2F7D3E);
            i.f('M-9.8 -8.6 C-8 0.8 8 0.8 9.8 -8.6 Z', 0xEAF3D6);
            i.f('M-8.8 -8.6 C-7.2 -0.4 7.2 -0.4 8.8 -8.6 Z', 0xEE4B4B);
            for (const [x, y] of [[-4.6, -6.4], [-1.2, -4.2], [2.6, -6.2], [5.4, -7], [1.2, -7.2]])
                i.f(oval(x, y, 0.6, 0.95), 0x26150F);
        } else {
            for (let j = 0; j < 16; j++) {
                const x = -9 + 18 * hash(j, 1), y = -1.4 - 2.6 * hash(j, 2) * (1 - Math.abs(x) / 11);
                i.at(x, y, 1, () => i.f(oval(0, 0, 1.7, 0.8), j % 3 === 0 ? 0xC99A3B : 0xE6BE5C), {rot: hash(j, 3) * 2 - 1});
            }
        }
    };
    if (left < 0.98)
        i.clip(rect(-14 + 26 * (1 - left), -20, 40, 24), draw);
    else
        draw();
}

export function heart(i) {
    i.f('M0 6 C-9 0 -8 -7 -3.6 -7 C-1.4 -7 0 -5 0 -3.8 C0 -5 1.4 -7 3.6 -7 C8 -7 9 0 0 6 Z', 0xF0506E);
    i.f(oval(-3.6, -4, 1.3, 1), 0xFFFFFF, 0.65);
}

export function zed(i) {
    i.s('M-3 -3.4 L3 -3.4 L-3 3.4 L3 3.4', 0x1C2A38, 3, 0.55);
    i.s('M-3 -3.4 L3 -3.4 L-3 3.4 L3 3.4', 0xFFFFFF, 1.5);
}

/** Bong bóng nghĩ tới đồ ăn khi đói. */
export function bubble(i, kind) {
    i.f(rect(-15, -11, 30, 21, 10), 0xFFFFFF);
    i.f(oval(-8, 12, 2.4, 2.2), 0xFFFFFF);
    i.at(0, 6, 0.9, () => food(i, kind, 1));
}
