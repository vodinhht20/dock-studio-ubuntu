import Rsvg from 'gi://Rsvg';
import St from 'gi://St';

import {backdrop, bush, edgeFade, gait, hat, pace, person, stepOf} from './common.js';
import {Sprite, canvas, clamp, dir, frac, hash, oval, poly, quad, rect, ribbon, star} from './ink.js';

export const look = {ink: '#ffffff', sub: '#d9ecd9', tile: 'rgba(16,48,36,0.55)', line: 'rgba(228,244,208,0.30)', accent: '#ffe9b0', lift: 0};

const DARK = 0x2C2A26, MOSS = [0x7A7566, 0x5C5A4C, 0x8E9A6A];

function arch(i, x, y, w, h, col, frame) {
    const a = [x, y - h * 0.55], m = [x + w / 2, y - h], b = [x + w, y - h * 0.55];
    const p = [['M', x, y], ['L', ...a], quad(a, [x + w * 0.04, y - h * 0.88], m), quad(m, [x + w * 0.96, y - h * 0.88], b), ['L', x + w, y], ['Z']];
    i.f(p, col);
    if (frame)
        i.s(p, frame, 0.5);
}

/** Mái ngói cong kiểu Việt: tâm, mép dưới, rộng, cao, nửa rộng bờ nóc, đầu đao hất lên. */
function roof(i, cx, y, W, H, top, up, cs, ridge) {
    const a = W / 2, side = d => [cx + d * (top + (a - top) * 0.3), y - H * 0.42];
    const p = [['M', cx - a, y - up], quad([cx - a, y - up], [cx - a * 0.86, y], [cx - a * 0.6, y]), ['L', cx + a * 0.6, y],
        quad([cx + a * 0.6, y], [cx + a * 0.86, y], [cx + a, y - up]), quad([cx + a, y - up], side(1), [cx + top, y - H]),
        ['L', cx - top, y - H], quad([cx - top, y - H], side(-1), [cx - a, y - up]), ['Z']];
    i.v(p, cs);
    i.clip(p, () => {
        const n = Math.floor(W / 1.3);
        for (let j = 0; j <= n; j++) {
            const u = j / n * 2 - 1;
            i.l(cx + u * a, y + 0.4, cx + u * top, y - H, cs[cs.length - 1], 0.34, 0.75);
        }
        i.l(cx - a, y - 0.3, cx + a, y - 0.3, ridge, 0.8, 0.8);
    });
    i.l(cx - top, y - H, cx + top, y - H, ridge, 1.1);
    for (const d of [-1, 1]) {
        const s = [cx + d * top, y - H];
        i.s([['M', ...s], quad(s, side(d), [cx + d * (a + 0.7), y - up - 0.9])], ridge, 0.75);
        i.f(oval(cx + d * top, y - H - 0.7, 0.9, 1), ridge);
    }
}

function age(i, x, y, w, h, n, s, cs) {
    for (let j = 0; j < n; j++) {
        const z = 0.4 + 1.3 * hash(j, s + 2);
        i.f(oval(x + w * hash(j, s), y + h * hash(j, s + 1), z, z * 1.5), cs[j % cs.length], 0.3);
    }
}

function trees(i, s, cs, H) {
    for (let j = 0; j < 26; j++) {
        const u = (j + 0.5) / 26, e = Math.sin(u * Math.PI) ** 0.6, r = (6 + 6 * hash(j, s)) * (0.5 + 0.5 * e);
        bush(i, -120 + 240 * u, 1 - H * e * hash(j, s + 1) * 0.55, r, s * 50 + j, cs);
    }
}

function turtleTower(i) {
    i.f(oval(0, 0.6, 42, 2.4), 0x4E6B2E, 0.9);
    i.v('M-42 0.6 C-34 -2.4 -20 -3.4 0 -3.4 C20 -3.4 34 -2.4 42 0.6 C30 2.6 -30 2.6 -42 0.6 Z', [0x9CC25A, 0x5F8A38]);
    for (let j = 0; j < 70; j++) {
        const x = -38 + 76 * hash(j, 1);
        i.l(x, 0.4, x + 0.8, -1.6 - 1.6 * hash(j, 2), j % 3 ? 0x4F7A30 : 0xC6DB7A, 0.4);
    }
    const st = [0xE6DFCD, 0xB9B09B], across = {across: true}, fr = 0xF5F0E2;
    const cornice = (y, w) => {
        i.v(rect(-w / 2, y - 1.6, w, 1.7), [0xF2ECDC, 0x8F8772]);
        i.l(-w / 2, y + 0.2, w / 2, y + 0.2, 0x5C5748, 0.4, 0.8);
    };
    i.v(rect(-15.5, -4.6, 31, 3.4), [0xC9C1AC, 0x8E8672]);
    i.f(rect(-4, -2.8, 8, 1.6), 0x777160);
    i.v(rect(-13, -18, 26, 14), st, across);
    age(i, -13, -18, 26, 13, 46, 3, MOSS);
    for (const x of [-10.6, -2.8, 5])
        arch(i, x, -4.6, 5.5, 10.4, DARK, fr);
    cornice(-18, 29);
    i.v(rect(-10.6, -29, 21.2, 9.6), st, across);
    age(i, -10.6, -29, 21, 9, 34, 8, MOSS);
    for (const x of [-8.4, -2.2, 4])
        arch(i, x, -19.8, 4.4, 7, DARK, fr);
    for (let j = 0; j < 13; j++)
        i.l(-13 + j * 2.17, -19.8, -13 + j * 2.17, -21.6, 0xD8D0BC, 0.6);
    i.l(-13.4, -21.8, 13.4, -21.8, 0xE9E2D0, 0.7);
    cornice(-29, 23.6);
    i.v(rect(-6.8, -37.6, 13.6, 7.2), st, across);
    age(i, -6.8, -37, 13.6, 6, 20, 13, MOSS);
    i.f(oval(0, -33.8, 2.1, 2.1), DARK);
    i.s(oval(0, -33.8, 2.1, 2.1), fr, 0.6);
    for (const x of [-5.6, 3.8])
        arch(i, x, -31.6, 1.9, 4, DARK);
    roof(i, 0, -37.4, 18, 4.4, 5.4, 2.4, [0x9A8F78, 0x575142], 0xCFC6B0);
    i.v(rect(-3.4, -44, 6.8, 2.6), [0xD8D0BC, 0x9A917C]);
    roof(i, 0, -43.6, 10.4, 3, 2.8, 1.6, [0x9A8F78, 0x575142], 0xCFC6B0);
    i.f(star(0, -47.6, 1.1), 0xCFC6B0);
    bush(i, -14.6, -3.6, 2.4, 7); bush(i, 16, -3, 1.9, 9); bush(i, -9.4, -29.6, 1.3, 11); bush(i, 7.6, -19, 1.1, 14);
}

function theHuc(i) {
    const y = x => -8 - 8.4 * (1 - ((x + 14) / 58) ** 2), red = [0xA85A3C, 0x6E3626], wall = [0xE9D9B0, 0xC4AE7E];
    for (let j = 0; j < 9; j++)
        bush(i, 44 + j * 3.6, -2 - 8 * hash(j, 4), 7 + 3 * hash(j, 5), 60 + j, [0x2C5A34, 0x3F7A40, 0x6CA552]);
    i.v(rect(38, -5, 36, 8, 1), [0xB7AE98, 0x756E5C]);
    age(i, 38, -5, 36, 6, 24, 3, [0x5C5A4C, 0x8E9A6A]);
    i.v(rect(47, -20, 17, 15.6), wall);
    arch(i, 52, -4.6, 7, 11.6, 0x4A2A1C, 0x8E3A26);
    for (const x of [48.2, 60.6]) {
        i.f(rect(x, -15, 2.2, 9), 0xC9382B);
        i.l(x + 1.1, -14, x + 1.1, -7, 0xF2C94C, 0.5);
    }
    roof(i, 55.5, -19.6, 24, 4.8, 8, 2.6, red, 0xD9C08A);
    i.v(rect(50, -29, 11, 5), wall);
    i.f(oval(55.5, -26.6, 1.8, 1.8), 0x4A2A1C);
    i.s(oval(55.5, -26.6, 1.8, 1.8), 0xC9382B, 0.6);
    roof(i, 55.5, -28.6, 18, 5, 4.6, 2.6, red, 0xD9C08A);
    for (let j = 0; j < 10; j++) {
        const x = -66 + j * 11.4;
        for (const d of [-1, 1]) {
            i.l(x + d * 0.8, y(x), x + d * 3, 4, 0x7E1A16, 1.5);
            i.l(x + d * 0.8 - 0.3, y(x), x + d * 3 - 0.3, 4, 0xD8402F, 0.6);
        }
        i.l(x - 2, -2.4, x + 2, -2.4, 0xA8281F, 0.9);
    }
    const line = up => poly(Array.from({length: 60}, (_, j) => [-70 + j * 2, y(-70 + j * 2) - up]), false);
    i.s(line(0), 0x8E1C17, 2.8);
    i.s(line(0), 0xE5503A, 1);
    for (let j = 0; j < 20; j++) {
        const a = -70 + j * 5.9, b = a + 5.9;
        i.l(a, y(a) - 3.4, b, y(b) - 0.8, 0xC22E22, 0.6);
        i.l(a, y(a) - 0.8, b, y(b) - 3.4, 0xC22E22, 0.6);
    }
    i.s(line(3.4), 0xC9301F, 0.8);
    i.s(line(6), 0xE2442F, 1.2);
    for (let j = 0; j <= 20; j++) {
        const a = -70 + j * 5.9;
        i.l(a, y(a), a, y(a) - 7, 0xB3251B, 1.1);
        i.f(oval(a, y(a) - 7.4, 0.9, 0.9), 0xF0785A);
    }
}

function khueVan(i) {
    i.v(rect(-22, -3, 44, 4), [0xC9B99A, 0x8A7A60]);
    i.v(rect(-18, -5, 36, 2.2), [0xD8C8A8, 0x9A8A6E]);
    for (const x of [-14, 9]) {
        i.v(rect(x, -23, 5, 18.4), [0xF2E2C0, 0xBFA67C], {across: true});
        age(i, x, -23, 5, 18, 12, x + 40, [0x8A7A5E, 0x9AA06E]);
        i.s(rect(x + 1, -21, 3, 14, 0.4), 0x9E8258, 0.4);
        i.f(rect(x - 0.7, -23.6, 6.4, 1.4), 0xD8C49A);
    }
    for (const x of [-7.4, 4.4])
        i.v(rect(x, -22, 3, 17.4), [0xB89C72, 0x8A7050], {across: true});
    i.v(rect(-16, -25.4, 32, 2.4), [0x9A3A24, 0x5E2014]);
    i.v(rect(-11.4, -36.6, 22.8, 11.4), [0xC23A24, 0x8A2216]);
    for (let j = 0; j < 11; j++)
        i.l(-11 + j * 2.2, -28.6, -11 + j * 2.2, -25.6, 0xF08A5A, 0.5);
    i.l(-11.6, -28.8, 11.6, -28.8, 0xF08A5A, 0.8);
    for (let a = 0; a < 16; a++) {
        const [x, y] = dir(a * Math.PI / 8);
        i.l(x * 2.6, -32.6 + y * 2.6, x * 4.7, -32.6 + y * 4.7, 0xFFCF7A, 0.45);
    }
    i.f(oval(0, -32.6, 2.9, 2.9), 0xFFE9B0);
    i.s(oval(0, -32.6, 4.4, 4.4), 0xF2B45A, 0.5);
    i.s(oval(0, -32.6, 2.9, 2.9), 0x7A2A14, 0.7);
    const red = [0xB4573C, 0x6E3022];
    roof(i, 0, -36.2, 33, 5.2, 10, 2.6, red, 0xE0C08A);
    i.v(rect(-8, -43, 16, 2.6), [0xA8321F, 0x7A2016]);
    roof(i, 0, -42.6, 24, 5, 6.6, 2.4, red, 0xE0C08A);
    i.f(oval(0, -48.4, 1.3, 1.3), 0xF2C94C);
    bush(i, -22, 0, 4, 3); bush(i, 22, 0, 4.4, 5);
}

function flagTower(i) {
    for (const [w, y, h] of [[46, 0, 7], [34, -7, 6], [23, -13, 5]]) {
        i.v(poly([[-w / 2, y], [-w / 2 + 1.4, y - h], [w / 2 - 1.4, y - h], [w / 2, y]]), [0xC98A62, 0x8A4E36]);
        for (let r = 0; r < h; r++)
            i.l(-w / 2 + 1, y - r, w / 2 - 1, y - r, 0x6E3A28, 0.25, 0.6);
        i.f(rect(-w / 2 + 0.6, y - h - 0.9, w - 1.2, 1.3), 0xE0B088);
    }
    arch(i, -2.6, 0, 5.2, 6, 0x3A1E14, 0xE0B088);
    arch(i, -2, -13, 4, 4.4, 0x3A1E14, 0xE0B088);
    i.v('M-5 -18 L-3.4 -37 L3.4 -37 L5 -18 Z', [0xD39A70, 0x8A4E36]);
    i.l(-1.7, -18, -1.2, -37, 0x6E3A28, 0.35);
    i.l(1.7, -18, 1.2, -37, 0xF0C49C, 0.35);
    for (const y of [-22, -27, -32])
        i.f([...oval(-1.6, y, 0.5, 0.9), ...oval(1.6, y, 0.5, 0.9)], 0x3A1E14);
    i.v(rect(-4.6, -40.6, 9.2, 3.8), [0xE0B088, 0xA8694A]);
    i.f(rect(-5.4, -41.6, 10.8, 1.3), 0xF0C8A0);
    i.f('M-4.4 -41.4 L0 -44.6 L4.4 -41.4 Z', 0x9A5A40);
    i.l(0, -44, 0, -62, 0xD8DEE8, 0.8);
}

function lamp(i) {
    i.v(rect(-0.7, -46, 1.4, 47), [0x3F4A60, 0x1E2536]);
    i.f(rect(-2, -3, 4, 4, 0.6), 0x2A3246);
    i.s('M0 -45 C0 -51 6 -52 9 -48', 0x3F4A60, 1.1);
    i.f('M6.6 -48.4 L11.4 -48.4 L10.4 -46.6 L7.6 -46.6 Z', 0x5A6680);
    i.glow(9, -46, 10, 0xFFE0A0, 0.75);
    i.f(oval(9, -46.4, 1.6, 0.9), 0xFFF6DC);
}

function flowerBike(i, step) {
    for (const x of [-6, 11]) {
        i.s(oval(x, -5.6, 5.2, 5.2), 0x23262B, 1);
        i.s(oval(x, -5.6, 4.6, 4.6), 0xB8C0C8, 0.3);
        for (let a = 0; a < 6; a++) {
            const [qx, qy] = dir(a * Math.PI / 6);
            i.l(x - qx * 4.6, -5.6 - qy * 4.6, x + qx * 4.6, -5.6 + qy * 4.6, 0xC8D0D8, 0.22);
        }
    }
    i.s('M-6 -5.6 L-2 -13 L8 -13.6 L2 -5.6 L-6 -5.6 M2 -5.6 L-2 -13 M11 -5.6 L8 -15.6 L5.6 -17', 0x2F6E62, 0.9);
    for (const [x, y] of [[-8, -13], [12.4, -12.6]]) {
        i.v(poly([[x - 5, y], [x + 5, y], [x + 3.6, y + 5], [x - 3.6, y + 5]]), [0xD0A060, 0x8A5E30]);
        for (let j = 0; j < 26; j++) {
            const a = hash(j, Math.floor(x) + 30) * 2 * Math.PI, d = Math.sqrt(hash(j, 6)), px = x + Math.cos(a) * 5 * d, py = y - 2.4 + Math.sin(a) * 3.2 * d;
            if (j < 9)
                i.f(oval(x + Math.cos(a) * 5.6 * d, y - 1.6 + Math.sin(a) * 3.4 * d, 1.5, 1), 0x4E8F46);
            i.f(oval(px, py, 1.15, 1.1), [0xFF7FA8, 0xFFD15C, 0xFFFFFF, 0xF2566A, 0xC79AF0][j % 5]);
            i.f(oval(px, py, 0.4, 0.4), 0xFFF2C0);
        }
    }
    i.at(-17, 0, 1, () => person(i, 0xF2EDE2, 0x2B2F3A, {cap: true, step}));
    i.f(ribbon([[-16.6, -17, 1], [-10, -15.6, 0.8], [-3, -14.6, 0.6]]), 0xF2EDE2);
}

function folk(i, n, step) {
    person(i, ...[[0xF7F3EE, 0xF7F3EE], [0xC2274E, 0xF7F3EE], [0x3E6E9C, 0x2C2A33]][n], {cap: n === 0, step, dress: n < 2});
}

function cyclo(i) {
    for (const x of [7, 32, 37]) {
        i.s(oval(x, -6, 6, 6), 0x15181F, 1.2);
        i.s(oval(x, -6, 5.2, 5.2), 0xAEB8C6, 0.4);
        for (let q = 0; q < 10; q++) {
            const a = q / 10 * Math.PI, c = Math.cos(a) * 5, s = Math.sin(a) * 5;
            i.l(x - c, -6 - s, x + c, -6 + s, 0xAEB8C6, 0.2, 0.8);
        }
    }
    i.s('M7 -6 L15 -7 L20 -13 L8 -17 L7 -6 M15 -7 L9 -17 M20 -12 L34 -7', 0x3D6FB4, 1.1);
    i.s('M6 -18 L10 -18', 0x1D2027, 1.6);
    i.s(oval(15, -7, 2, 2), 0xAEB8C6, 0.6);
    i.v('M21 -8 L40 -8 C42 -8 42 -11 40 -11.4 L27 -13 L24 -24 L21 -24 Z', [0xC63B34, 0x7E1D1C]);
    i.at(31, -8.6, 0.62, () => {
        i.f('M-3 -4 C-3 -11 3 -11 3 -4 L8 -3 L8 0 L-3 0 Z', 0xF7F3EE);
        i.f(oval(0, -13, 2.2, 2.5), 0xD9A07A);
        i.f('M-2.4 -12 C-3 -16 2 -16.6 2.4 -14 L-1 -13 L-1 -9 Z', 0x231711);
    });
    i.v('M20 -25 C22 -33 36 -33 41 -22 L38 -21.4 C34 -27 27 -27 24 -23 Z', [0x2F8F83, 0x1C5B54]);
    i.f('M38 -21.6 L41 -22 L41 -9 L39 -9 Z', 0xCDE9F2, 0.35);
    i.s('M24 -23 L22 -9', 0x9AA4B6, 0.6);
    i.f(ribbon([[9, -18, 2], [13.6, -13.6, 1.5], [15.6, -7.6, 1]]), 0x3A4058);
    i.v('M6 -18 C5 -25 7.6 -28 10.4 -28 C13.6 -27.6 13.4 -21 12 -17.6 Z', [0x6FA8D6, 0x3E72A4]);
    i.f(ribbon([[10.6, -25.6, 1.4], [16, -22.6, 1], [20.6, -22, 0.8]]), 0x6FA8D6);
    i.f(oval(11.4, -30.4, 2.1, 2.4), 0xC98F68);
    hat(i, 11.4, -31.8, 1);
}

function wave(i, t) {
    const q = (u, v) => [u * 15, 1.5 + v * 9.6 + 1.3 * u * Math.sin(t * 4 - u * 6)];
    const edge = v => Array.from({length: 13}, (_, j) => q(j / 12, v));
    i.v(poly([...edge(0), ...edge(1).reverse()]), [0xE4342A, 0xC81E1E, 0xF04A3A], {across: true});
    i.f(star(...q(0.5, 0.5), 2.8), 0xFFEB3B);
}

const STEPS = 8, WAVES = 20;

/** Hồ Gươm: Tháp Rùa, cầu Thê Húc, Khuê Văn Các, Cột cờ, người qua lại, cụ rùa, lá rơi. */
export class HaNoi {
    constructor(layer, {w, h, top, k, assets}) {
        this.moves = true;
        const small = w < 480 * k, r = 22 * k, H = top + h;
        Object.assign(this, {w, h, top, k, small, r});
        const hold = (x, half) => {
            const m = half * k + r * 0.5;
            return m * 2 > w ? w / 2 : clamp(x, m, w - m);
        };
        const strip = (n, fn) => {
            for (let i = 0; i < n; i++) {
                const u = (i + 0.5) / n;
                fn(i, u * w, n === 1 ? 0.7 : 0.72 + 0.28 * Math.sin(u * Math.PI));
            }
        };
        const flipAt = (i, x, y, z, flip, fn) => i.at(x, y, flip ? -z : z, fn, {zy: z});

        layer.add_child(canvas(w, H, i => {
            backdrop(i, w, h, top, r, [0x86B08A, 0x4A8268, 0x24523F], 0xE4F4D0, 0.25);
            strip(small ? 1 : Math.max(4, Math.floor(w / (200 * k))), (n, x, z) =>
                flipAt(i, hold(x, 124 * z), top, z * 1.02 * k, n % 2 === 1, () => trees(i, 3 + n % 2, [0x7FA58C, 0x9CBF9A, 0xBBD4A8], 34)));
        }));
        const air = new St.Widget({width: w, height: top, clip_to_allocation: true});
        layer.add_child(air);
        this._haze = Array.from({length: small ? 2 : 4}, (_, n) => {
            const W = Math.min(w * 0.3, (170 + 130 * hash(n, 2)) * k), s = new Sprite(air, [-W, -10 * k, W * 2, 20 * k], 1, i => i.at(0, 0, 1, () => i.glow(0, 0, W, 0xFFFFFF, 0.55), {zy: 10 * k / W}));
            return {s, W, n};
        });
        const mirror = (i, x, z, a, fn) => {
            i.c.save();
            i.c.translate(x, top);
            i.c.scale(z * k, -0.58 * z * k);
            i.c.pushGroup();
            fn(i);
            i.c.popGroupToSource();
            i.c.paintWithAlpha(a);
            i.c.restore();
        };
        const quay = (i, a, b) => {
            const L = Math.max(r * 0.8, a * w), R = Math.min(w - r * 0.8, b * w);
            i.v(rect(L, top - 1.6 * k, R - L, 4.4 * k, 1.6 * k), [0xD8CDB4, 0x8A7E68]);
        };
        layer.add_child(canvas(w, H, i => {
            strip(small ? 1 : Math.max(5, Math.floor(w / (185 * k))), (n, x, z) =>
                flipAt(i, hold(x + 40 * k, 100 * z), top, z * 0.8 * k, n % 2 === 0, () => trees(i, 9 + n % 3, n % 3 === 1 ? [0x3C6E48, 0x6A8A44, 0xD8623C] : [0x3C6E48, 0x558C52, 0x86B566], 21)));
            i.clip(rect(0, top, w, h, r), () => {
                i.v(rect(0, top, w, h), [0x86B08A, 0x4A8268, 0x24523F]);
                if (!small) {
                    mirror(i, w * 0.105, 1, 0.2, khueVan);
                    mirror(i, w * 0.27, 1, 0.42, theHuc);
                }
                mirror(i, w * 0.5, small ? 0.9 : 1.12, 0.5, turtleTower);
            });
            i.s(rect(0.5, top + 0.5, w - 1, h - 1, r - 0.5), 0xE4F4D0, 1, 0.25);
            quay(i, 0, small ? 0.2 : 0.175);
            quay(i, small ? 0.84 : 0.66, 1);
            if (small)
                return;
            i.at(w * 0.27, top + 2 * k, k, () => theHuc(i));
            i.at(w * 0.105, top - 1.6 * k, 0.98 * k, () => khueVan(i));
            i.at(w * 0.895, top - 1.6 * k, 0.98 * k, () => flagTower(i));
            [0.7, 0.735, 0.835].forEach((x, n) => flipAt(i, x * w, top - 1.6 * k, 0.7 * k, n === 1, () => lamp(i)));
        }));
        this._ripples = canvas(w, h, i => i.clip(rect(0, 0, w, h, r), () => {
            for (const [n, s, c, a] of [[80, 0, 0xE4F4D0, 0.22], [30, 40, 0x1E4634, 0.3]]) {
                i.f(Array.from({length: n}, (_, j) => ['R', r + hash(j + s, 6) * (w - r * 2 - 44 * k), 2 + hash(j + s, 7) ** 1.2 * (h - 4), (10 + 34 * hash(j + s, 8)) * k, 0.9, 0]), c, a);
            }
        }));
        this._ripples.set_position(0, top);
        layer.add_child(this._ripples);

        // Khung cắt ở mặt nước để cụ rùa chìm xuống mà không lộ qua nền dock.
        this._lake = new St.Widget({width: w, height: top + 1.5 * k, clip_to_allocation: true});
        layer.add_child(this._lake);
        const svg = Rsvg.Handle.new_from_file(`${assets}/turtle.svg`);
        this._turtle = new Sprite(this._lake, [-22, -44, 44, 48], 0.42 * k, i => svg.render_document(i.c, new Rsvg.Rectangle({x: -20, y: -37.6, width: 40, height: 40})));

        if (!small) {
            this._flag = new Sprite(layer, [0, 0, 18, 13], k, (i, n) => wave(i, n / WAVES * Math.PI / 2), WAVES);
            this._flag.set(w * 0.895, top - 62.4 * k);
            this._bike = new Sprite(layer, [-26, -30, 50, 32], 0.86 * k, (i, f) => flowerBike(i, stepOf(f, STEPS)), STEPS);
            this._folk = [0, 1, 2].map(n => new Sprite(layer, [-9, -28, 20, 30], 0.84 * k, (i, f) => folk(i, n, stepOf(f, STEPS)), STEPS));
            this._cyclo = new Sprite(layer, [-4, -36, 50, 38], 0.8 * k, cyclo);
        }
        const tower = new Sprite(layer, [-46, -50, 92, 58], (small ? 0.9 : 1.12) * k, turtleTower);
        tower.set(w * 0.5, top);
        this._leaves = Array.from({length: Math.min(14, Math.floor(w / (64 * k)))}, (_, n) => new Sprite(layer, [-5, -7, 10, 14], 0.42 * k, i =>
            i.f('M0 6 C-4 2 -4 -3 0 -6 C4 -3 4 2 0 6 Z', [0xE5533A, 0xF2A23C, 0xC9D45A][n % 3])));
    }

    tick(t) {
        const {w, top, k, r} = this;
        this._t = t;
        const n = this._n = (this._n ?? -1) + 1;
        // Sương và sóng trôi rất chậm, dời thưa để GNOME bớt phải vẽ lại cả mặt hồ.
        if (n % 5 === 0) {
            for (const {s, W, n: j} of this._haze) {
                const x = (hash(j) * w + t * 5 * (0.6 + hash(j, 1)) * k) % (w + W * 2) - W;
                s.set(x, top - (4 + 18 * hash(j, 4)) * k, {alpha: clamp((Math.min(x, w - x) - r) / W, 0, 1) ** 1.5});
            }
            this._ripples.translation_x = 5 * k * Math.sin(t * 0.5);
        }
        const s = pace(t, 0.38 * w, 0.62 * w, 120, 0.1), up = clamp(1.6 * Math.sin(t * 0.09 + 1.2), 0, 1);
        if (this._lake.visible !== up > 0)
            this._lake.visible = up > 0;
        if (up > 0)
            this._turtle.set(s.x, top + (15 - 12 * up) * k, {flip: !s.flip});
        if (n % 2 === 0) {
            this._leaves.forEach((l, i) => {
                const u = frac(t * (0.05 + 0.04 * hash(i, 1)) + hash(i)), x = (hash(i, 2) * w + u * 60 * k + 8 * k * Math.sin(t * 0.9 + i) + w) % w, a = t * 1.1 + i;
                l.set(x, 10 * k + u * (top - 8 * k), {alpha: Math.min(1, u * 6) * Math.min(1, (1 - u) * 6) * edgeFade(x, w, r, 40 * k), rot: a, sy: 0.4 + 0.6 * Math.abs(Math.cos(a * 0.8))});
            });
        }
        if (this.small)
            return;
        this._flag.set(w * 0.895, top - 62.4 * k, {frame: Math.floor(frac(t * 2 / Math.PI) * WAVES)});
        const b = pace(t, 0.67 * w, 0.97 * w, 95, 0.3), y = top - 1.4 * k;
        this._bike.set(b.x, y, {flip: b.flip, alpha: b.alpha, frame: gait(t, 0.2, STEPS, 1)});
        this._folk.forEach((f, n) => {
            const p = pace(t, 0.68 * w, 0.98 * w, 110 + 24 * n, 0.5 + 0.43 * n);
            f.set(p.x, y, {flip: p.flip, alpha: p.alpha, frame: gait(t, n * 0.3, STEPS, 1)});
        });
        const c = pace(t, 0.67 * w, 0.98 * w, 60, 1.2);
        this._cyclo.set(c.x + (c.flip ? 20 : -20) * k, top - 1.2 * k, {flip: c.flip, alpha: c.alpha});
    }
}
