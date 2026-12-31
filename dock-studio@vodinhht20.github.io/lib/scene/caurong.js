import Cairo from 'cairo';

import {backdrop, bush, pace} from './common.js';
import {Sprite, canvas, clamp, hash, oval, poly, rect, ribbon, smooth} from './ink.js';

export const look = {ink: '#ffffff', sub: '#c9c4f2', tile: 'rgba(18,16,48,0.62)', line: 'rgba(157,140,255,0.35)', accent: '#ffc63e', lift: 10};

// Thân rồng theo tỉ lệ ảnh thật: mặt cầu ở y = 0, dài 1000 đơn vị. Mỗi điểm là [x, y, bán kính].
const SPINE = (() => {
    const o = [];
    const arch = (a, b, h, r) => {
        const n = Math.floor((b - a) / 7);
        for (let j = 0; j <= n; j++) {
            const u = j / n;
            o.push([a + (b - a) * u, 3 - (h + 3) * 4 * u * (1 - u), r]);
        }
    };
    const dip = (a, b, d, r) => {
        const n = Math.max(2, Math.floor((b - a) / 9));
        for (let j = 1; j < n; j++)
            o.push([a + (b - a) * j / n, 3 + d * Math.sin(j / n * Math.PI), r]);
    };
    for (const [x, y] of [[118, -25], [130, -25.5], [142, -21], [152, -13], [162, -5]])
        o.push([x, y, 4.6]);
    dip(166, 235, 7, 4.6); arch(235, 437, 33, 4.6); dip(437, 529, 8, 4.8); arch(529, 760, 48, 5);
    dip(760, 815, 6, 4.2); arch(815, 918, 20, 3.7); dip(918, 944, 3, 3);
    o.push([950, 0, 2.7], [960, -6, 2.3], [970, -11, 1.7], [980, -13.6, 1.1], [990, -14, 0.5]);
    return o;
})();
const NORMAL = SPINE.map((_, i) => {
    const a = SPINE[Math.max(0, i - 1)], b = SPINE[Math.min(SPINE.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], m = Math.max(0.01, Math.hypot(x, y));
    return [y / m, -x / m];
});
const off = (i, k) => [SPINE[i][0] + NORMAL[i][0] * k, SPINE[i][1] + NORMAL[i][1] * k];
const TUBES = [-0.84, -0.42, 0, 0.42, 0.84].map(o => smooth(SPINE.map((q, i) => off(i, q[2] * o)), false));
const BODY = ribbon(SPINE.map(q => [q[0], q[1], q[2] + 0.7]), 0.2);
const RIBS = SPINE.flatMap((q, i) => [['M', ...off(i, q[2])], ['L', ...off(i, -q[2])]]);
const FINS = SPINE.slice(0, -1).flatMap((q, i) => {
    const e = SPINE[i + 1], h = q[2] * 0.95, dx = (e[0] - q[0]) * 0.95, dy = (e[1] - q[1]) * 0.95, a = off(i, q[2]), b = off(i, q[2] + h), c = off(i + 1, e[2]);
    return [['M', ...a], ['L', b[0] + dx, b[1] + dy], ['L', ...c], ['Z']];
});
const CABLES = SPINE.filter(q => q[1] < -7 && q[0] > 235 && q[0] < 918).flatMap(q => [['M', q[0], q[1]], ['L', q[0], 0]]);

function hsv(h, s, v) {
    const f = n => {
        const k = (n + (h - Math.floor(h)) * 6) % 6;
        return v - v * s * clamp(Math.min(k, 4 - k), 0, 1);
    };
    return [f(5), f(3), f(1)];
}

function dragon(i, hue, bright = 1) {
    const c = i.c;
    const paint = (p, b, w) => {
        const g = new Cairo.LinearGradient(60, 0, 990, 0);
        for (let j = 0; j <= 8; j++)
            g.addColorStopRGBA(j / 8, ...hsv(hue(j / 8), 0.74, b * bright), 1);
        i.trace(p);
        c.setSource(g);
        if (w) {
            c.setLineWidth(w);
            c.stroke();
        } else {
            c.fill();
        }
    };
    paint(FINS, 0.98);
    i.s(FINS, 0x5A2A08, 0.45, 0.75);
    i.f(BODY, 0x5A2A08);
    TUBES.forEach((p, n) => paint(p, [0.74, 0.86, 0.96, 1, 1][n], 1.75));
    i.s(RIBS, 0x5A2A08, 0.7, 0.55);
    i.s(TUBES[4], 0xFFFFFF, 0.5, 0.6);
    i.s(TUBES[3], 0xFFFFFF, 0.5, 0.3);
}

function city(i, s) {
    for (let j = 0; j < 17; j++) {
        const x = -146 + j * 17, H = 12 + 18 * hash(j, s) * Math.sin((j + 1) / 18 * Math.PI);
        i.v(rect(x, -H, 18, H + 1), [0x2C2F66, 0x1D1C48]);
        for (let q = 0; q < 12; q++) {
            if (hash(q, j + s) < 0.45)
                i.f(rect(x + 2 + q % 5 * 3, -H + 2 + Math.floor(q / 5) * 4, 1.2, 1.4), 0xFFD98A, 0.6);
        }
    }
    const B = [[-112, 15, 26, 0], [-90, 13, 37, 1], [-66, 17, 30, 2], [-42, 12, 47, 3], [-22, 18, 34, 0], [2, 15, 53, 4], [24, 17, 31, 1], [48, 12, 42, 2], [68, 18, 27, 0], [94, 13, 34, 3], [114, 14, 20, 1]];
    const tones = [[0x4C5CA8, 0x23265C], [0x5A4A94, 0x2A2358], [0x3C6A94, 0x1E2E5A], [0x6A5490, 0x2E2558], [0x3E86B4, 0x1F3264]];
    B.forEach(([x, w, H, k], n) => {
        const p = k === 4 ? [['M', x, 1], ['L', x, -H * 0.9], ['C', x + 2, -H, x + w * 0.5, -H * 1.02, x + w, -H * 0.8], ['L', x + w, 1], ['Z']]
            : k === 3 ? poly([[x, 1], [x, -H + 6], [x + w / 2, -H], [x + w, -H + 6], [x + w, 1]]) : rect(x, -H, w, H + 1);
        i.v(p, tones[k]);
        i.clip(p, () => {
            const nx = Math.floor(w / 2.5);
            for (let y = -H + 4, r = 0; y < -1; y += 3, r++) {
                for (let q = 0; q < nx; q++) {
                    const h = hash(q + r * 17, n + s);
                    if (h < 0.62)
                        i.f(rect(x + 1.2 + q * 2.5, y, 1.5, 1.7), h < 0.4 ? 0xFFE3A0 : h < 0.52 ? 0xA8E4FF : 0xFFB37A, 0.95);
                }
            }
            i.f(rect(x + w - 2.4, -H, 2.4, H), 0x0A0A24, 0.3);
            i.l(x + 0.4, -H, x + 0.4, 0, 0x9FB4FF, 0.5, 0.5);
        });
        if (n % 3 === 0) {
            i.l(x + w / 2, -H, x + w / 2, -H - 5, 0x8A93C8, 0.5);
            i.glow(x + w / 2, -H - 5, 3, 0xFF4A4A, 0.9);
        }
        if (n % 4 === 1) {
            i.f(rect(x + 2, -H - 2.4, w - 4, 2.4), 0xFF5FA2);
            i.glow(x + w / 2, -H, 9, 0xFF5FA2, 0.4);
        }
    });
    i.at(132, -13, 1, () => {
        i.s('M0 0 L-6 14 M0 0 L6 14', 0x8A93C8, 0.8);
        i.s(oval(0, 0, 11, 11), 0x6BE4F0, 0.8);
        i.s(oval(0, 0, 8.6, 8.6), 0xFF7ABF, 0.4);
        for (let q = 0; q < 14; q++) {
            const a = q / 14 * 2 * Math.PI, x = Math.cos(a) * 11, y = Math.sin(a) * 11;
            i.l(0, 0, x, y, 0xB9A8FF, 0.3);
            i.f(oval(x, y, 1.2, 1.2), [0xFFC24B, 0xFF5FA2, 0x6BF0A8][q % 3]);
        }
    });
    for (let j = 0; j < 40; j++)
        bush(i, -146 + j * 7.4, 1, 2.4, j, [0x14304A, 0x1E4A54, 0x3A7A64]);
}

function sontra(i) {
    const p = smooth([[-150, 2], [-120, -8], [-84, -19], [-52, -24], [-18, -36], [14, -31], [44, -33], [78, -20], [112, -13], [150, 2]]);
    i.v(p, [0x3B4A86, 0x1A2250]);
    i.clip(p, () => {
        for (let j = 0; j < 340; j++)
            i.f(oval(-150 + 300 * hash(j, 1), -36 * hash(j, 2), 2.4, 1.3), j % 2 ? 0x141B42 : 0x4C609C, 0.5);
        for (let j = 0; j < 16; j++)
            i.f(oval(-110 + 220 * j / 16, -7 - 9 * Math.sin(j / 16 * 5), 0.6, 0.6), 0xFFE3A0);
    });
    i.at(60, -24, 0.62, () => {
        i.glow(0, -9, 18, 0xCFE4FF, 0.55);
        i.v('M-3 0 C-4 -8 -3 -14 0 -15 C3 -14 4 -8 3 0 Z', [0xFFFFFF, 0xB9C9E8]);
        i.f(oval(0, -16.6, 1.8, 2.2), 0xFFFFFF);
        i.f('M-2.6 -14 C-2.8 -20.6 2.8 -20.6 2.6 -14 L1.6 -15 C1.6 -19 -1.6 -19 -1.6 -15 Z', 0xE2ECFA);
        i.f(rect(-4, 0, 8, 2.4, 0.6), 0xB9C9E8);
    });
}

function cruise(i) {
    i.v('M-31 -5 L32 -5 C31 0 28 4 23 4 L-25 4 C-29 3 -31 0 -31 -5 Z', [0xF7F9FC, 0x8E9BC4]);
    i.f('M-31 -3.4 L31.8 -3.4 L31.4 -2 L-30.8 -2 Z', 0xE5383B);
    i.v(rect(-26, -12, 46, 7.4, 0.8), [0xEEF2FA, 0xB4BEDC]);
    i.v(rect(-21, -18.4, 33, 6.6, 0.8), [0xEEF2FA, 0xB4BEDC]);
    for (let j = 0; j < 10; j++) {
        i.v(rect(-24 + j * 4.3, -10.6, 3.2, 3.8, 0.4), [0xFFF2B8, 0xFFB84A]);
        if (hash(j, 3) < 0.6) {
            i.f(oval(-22.4 + j * 4.3, -8.4, 0.8, 0.9), 0x4A2A3A);
            i.f(rect(-23.4 + j * 4.3, -7.8, 2, 1), 0x4A2A3A);
        }
    }
    for (let j = 0; j < 7; j++)
        i.v(rect(-19 + j * 4.3, -17.2, 3.2, 3.4, 0.4), [0xFFF2B8, 0xFFB84A]);
    i.f(rect(-23, -20, 38, 1.7, 0.8), 0xF24A7A);
    i.v('M20 -12 L26 -8 L26 -5 L20 -5 Z', [0xCFE4FF, 0x5A78B0]);
    for (let j = 0; j < 16; j++)
        i.f(oval(-22 + j * 2.4, -20.8, 0.7, 0.7), [0xFFD84A, 0x6BF0A8, 0xFF7ABF, 0x6BE4F0][j % 4]);
    i.l(-15, -20, -15, -24, 0xB4BEDC, 0.5);
    i.f('M-15 -24 L-10.6 -22.8 L-15 -21.6 Z', 0xE5383B);
}

function dragonHead(i) {
    const G = [0xFFF0A8, 0xFFC63E, 0xE88A1C], D = 0x7A3A0C;
    const mane = ['M8 -10 C18 -20 30 -22 46 -34 C42 -22 36 -14 24 -8 Z', 'M10 -4 C22 -12 34 -12 50 -20 C44 -8 34 -2 22 0 Z', 'M10 3 C22 -3 34 -1 48 -6 C42 5 30 9 18 8 Z', 'M8 9 C18 6 28 9 40 8 C32 17 20 18 12 15 Z', 'M4 -14 C10 -24 18 -28 28 -37 C27 -26 22 -18 14 -11 Z'];
    const shine = ['M12 -11 C22 -17 32 -21 41 -29', 'M14 -4 C26 -9 36 -11 45 -16', 'M14 4 C24 1 34 2 43 -2', 'M12 11 C20 10 28 12 35 11', 'M8 -15 C13 -22 19 -26 25 -33'];
    mane.forEach((q, j) => {
        i.v(q, j % 2 ? [0xFFB83A, 0xC95A14] : [0xFFD860, 0xE8791A]);
        i.s(q, D, 0.7);
        i.s(shine[j], 0xFFF6C8, 0.7, 0.9);
    });
    const jaw = 'M12 6 C2 14 -14 17 -29 12.6 C-34 11 -36.6 7 -35 3.6 L-30 5.4 C-20 8.4 -8 6.4 2 0 Z';
    i.v(jaw, [G[1], G[2]]);
    i.s(jaw, D, 0.8);
    i.f('M-31 5 C-20 8.6 -8 6.6 3 0 L4 -4 C-6 -3 -20 -2.6 -34 -4 Z', 0x9A1E16);
    i.v('M-27 3.6 C-18 0.6 -8 1.6 0 -0.6 C-6 5.6 -18 7.6 -27 3.6 Z', [0xFF7A5A, 0xC9302A]);
    i.s('M-31 13 C-33 17 -32 20 -29 22 M-26 14 C-27 18 -25 21 -22 22 M-20 15 C-20 19 -18 21 -15 21', 0xFFC63E, 1.3);
    const u = 'M14 2 C6 -4 -6 -4 -18 -4 C-28 -4 -36 -4.6 -42 -7 C-47 -9.4 -48.6 -15 -45 -18.6 C-42 -21.4 -37.6 -20.6 -35.6 -17.8 C-30 -18.4 -24 -21 -18 -24.6 C-8 -29 8 -24 14 -12 C17 -6 17 -1 14 2 Z';
    i.v(u, G);
    i.clip(u, () => {
        for (let r = 0; r < 5; r++) {
            for (let q = 0; q < 5; q++) {
                const x = 12 - q * 4.2 - r % 2 * 2, y = -20 + r * 4.4;
                if (x <= -6)
                    continue;
                i.f(oval(x, y, 2.4, 2.2), 0xE88A1C, 0.55);
                i.s(oval(x, y, 2.4, 2.2), D, 0.35, 0.8);
                i.f(oval(x - 0.6, y - 0.7, 0.8, 0.6), 0xFFF6C8, 0.9);
            }
        }
        i.s('M-34 -16 C-26 -14.6 -18 -16 -12 -19', D, 0.7, 0.6);
        i.s('M-38 -8.4 C-28 -6 -14 -7 -4 -7.4', 0xFFF6C8, 0.9, 0.8);
    });
    i.s(u, D, 0.9);
    for (let j = 0; j < 8; j++) {
        const x = -39 + j * 4.4, y = j === 1 ? 3 : -0.4;
        i.f(poly([[x, -5.6], [x + 3.4, -5], [x + 1.6, y]]), 0xFFFDF0);
        i.s(poly([[x, -5.6], [x + 1.6, y], [x + 3.4, -5]], false), D, 0.35);
    }
    for (let j = 0; j < 6; j++) {
        const x = -31 + j * 4.6;
        i.f(poly([[x, 6], [x + 3, 6.8], [x + 1.4, 2]]), 0xFFFDF0);
        i.s(poly([[x, 6], [x + 1.4, 2], [x + 3, 6.8]], false), D, 0.35);
    }
    i.f(oval(-42.4, -14.6, 1.9, 1.5), 0x5A2408);
    i.s('M-46 -17 C-45 -23 -39 -24 -37 -20', 0xFFE68A, 1.6);
    i.s('M-46 -17 C-45 -23 -39 -24 -37 -20', D, 0.35);
    for (const q of ['M-43 -10 C-52 -8 -51 2 -45 3 C-42 3.4 -41 0 -43.4 -0.6', 'M-39 -9 C-45 -2 -43 7 -38 9']) {
        i.s(q, D, 1.9);
        i.s(q, 0xFFD860, 1.2);
    }
    const heart = 'M0 6 C-8 1.4 -7.4 -6 -3.4 -6 C-1.4 -6 0 -4.4 0 -3 C0 -4.4 1.4 -6 3.4 -6 C7.4 -6 8 1.4 0 6 Z';
    i.at(-15, -14, 1.05, () => {
        i.f(heart, 0xFFFFFF);
        i.s(heart, 0xC9302A, 1);
        i.f(oval(-1, -0.8, 2.2, 2.5), 0x14100E);
        i.f(oval(-1.8, -1.8, 0.8, 0.8), 0xFFFFFF);
    });
    for (const [q, cs] of [['M-24 -20 C-18 -30 -8 -30 0 -36 C-1 -27 -6 -22 -14 -21 Z', [0xFFF0A8, 0xE8791A]], ['M2 -24 C6 -32 14 -33 20 -30 C16 -29 11 -26 9 -19 Z', [0xFFF9DC, 0xD9A05A]]]) {
        i.v(q, cs);
        i.s(q, D, 0.6);
    }
    i.v(oval(6, -4, 4.4, 4.8), [0xFFE68A, 0xE8791A]);
    i.s(oval(6, -4, 5, 5.4), D, 0.6);
    i.s('M6 -4 C8 -7 3 -8 3 -4 C3 0 9 1 9.4 -3.6', D, 0.7);
}

// Cụm lửa, khói, bụi nước: vẽ sẵn một lần, lúc phun chỉ dán ảnh.
const PUFF = 32;
const TONES = {core: [0xFFFFF4, 0xFFC03C], flame: [0xFFC24A, 0xE84A10], dying: [0xF2641A, 0x7A1408], ash: [0x8A7884, 0x33283A], mist: [0xFFFFFF, 0x9CC4EA]};
const puffs = new Map();
function puff(kind, n) {
    const key = `${kind}${n % 3}`;
    let s = puffs.get(key);
    if (s)
        return s;
    s = new Cairo.ImageSurface(Cairo.Format.ARGB32, PUFF, PUFF);
    const cr = new Cairo.Context(s), seed = kind.length * 31 + n % 3 * 7, R = PUFF / 2, [hot, cold] = TONES[kind];
    const rgb = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
    for (let j = 0; j < 11; j++) {
        const a = j * 2.4 + hash(j, seed), d = j ? R * 0.5 * Math.sqrt(hash(j, seed + 1)) : 0, r = R * (j ? 0.26 + 0.24 * hash(j, seed + 2) : 0.55);
        const x = R + Math.cos(a) * d, y = R + Math.sin(a) * d, g = new Cairo.RadialGradient(x, y - r * 0.2, 0, x, y, r);
        g.addColorStopRGBA(0, ...rgb(hot), 0.55);
        g.addColorStopRGBA(0.6, ...rgb(cold), 0.32);
        g.addColorStopRGBA(1, ...rgb(cold), 0);
        cr.setSource(g);
        cr.arc(x, y, r, 0, 2 * Math.PI);
        cr.fill();
    }
    cr.$dispose();
    puffs.set(key, s);
    return s;
}
export const purge = () => puffs.clear();

const TURN = 22;
/** Chia thời gian thành từng lượt 22 giây, mỗi lượt bốc thăm lửa, nước hay nghỉ. */
export function breathAt(t, luck) {
    const n = Math.floor(t / TURN), r = hash(n, luck);
    if (r >= 0.84)
        return null;
    const f = t - n * TURN - 1 - 8 * hash(n, luck + 1), dur = 5 + 4 * hash(n, luck + 2);
    return f >= 0 && f < dur ? {fire: r < 0.42, f, dur} : null;
}
// Lửa và nước vẽ sẵn thành vòng lặp kín: tần suất hạt nhân LOOP phải là số nguyên để mối nối không giật.
const LOOP = 1.6, CELLS = 32, TAU = 2 * Math.PI / LOOP;
function stream(t, rate, life, fn) {
    const last = Math.floor(t * rate), N = Math.round(rate * LOOP);
    for (let m = last - Math.floor(rate * life); m <= last; m++) {
        const u = (t - m / rate) / life;
        if (u >= 0 && u < 1)
            fn((m % N + N) % N, u);
    }
}
function stamp(i, kind, n, x, y, rx, ry, rot, a) {
    if (a <= 0.02)
        return;
    const c = i.c;
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.scale(rx * 2 / PUFF, ry * 2 / PUFF);
    // Bộ lọc mặc định của Cairo khi thu nhỏ ảnh chậm gấp nhiều lần mà cụm mờ thế này nhìn không khác.
    c.setSourceSurface(puff(kind, Math.abs(n)), -PUFF / 2, -PUFF / 2);
    c.getSource().setFilter?.(Cairo.Filter.BILINEAR);
    c.paintWithAlpha(Math.min(1, a));
    c.restore();
}

/** Toạ độ tính từ miệng rồng, đơn vị là cỡ cầu; `sea` là độ sâu mặt sông. */
function fire(i, t) {
    const flick = 0.86 + 0.14 * Math.sin(t * TAU * 5) * Math.sin(t * TAU * 3);
    const way = (u, m) => {
        const s = (1 - Math.exp(-2.4 * u)) / 0.909, R = 84 + 22 * hash(m, 1);
        return [-R * s, (hash(m, 2) - 0.5) * 24 * s ** 1.3 - 17 * u ** 2.1 + 2.6 * u * Math.sin(u * 5.7 + m * 1.7)];
    };
    i.at(-44, 0, 1, () => i.glow(0, 0, 80, 0xFF6A1A, 0.42 * flick), {zy: 0.5});
    stream(t, 5, 2.3, (m, u) => {
        const r = 5 + 13 * u;
        stamp(i, 'ash', m, -(48 + 34 * hash(m, 4) + 16 * u), -(6 + 30 * u), r * 1.2, r, hash(m, 5) - 0.5, 0.34 * Math.min(1, u * 5) * (1 - u));
    });
    stream(t, 40, 0.95, (m, u) => {
        const p = way(u, m), q = way(Math.max(0, u - 0.05), m), r = (3 + 13.5 * u ** 0.75) * (0.72 + 0.56 * hash(m, 3));
        const rot = Math.atan2(p[1] - q[1], p[0] - q[0]) + (hash(m, 6) - 0.5) * 1.1 * u, a = Math.min(1, u * 14) * (1 - u) ** 0.65;
        const hot = Math.max(0, 1 - u / 0.42), cold = clamp((u - 0.36) / 0.5, 0, 1);
        i.c.setOperator(u < 0.5 ? Cairo.Operator.ADD : Cairo.Operator.OVER);
        stamp(i, 'dying', m, ...p, r * 1.45, r, rot, a * cold);
        stamp(i, 'flame', m + 1, ...p, r * 1.6, r * 0.94, rot, a * (1 - cold) * 0.85);
        stamp(i, 'core', m + 2, ...p, r * 1.5, r * 0.62, rot, a * hot * 0.8);
    });
    i.c.setOperator(Cairo.Operator.OVER);
    i.at(-7, 0, 1.9, () => i.glow(0, 0, 9, 0xFFF0B0, 0.85 * flick), {zy: 1});
    stream(t, 15, 1.5, (m, u) => {
        const s = 1 - Math.exp(-2.2 * u), r = (0.5 + 0.7 * hash(m, 9)) * (1 - 0.6 * u);
        i.f(oval(-(30 + 92 * hash(m, 7)) * s, (hash(m, 8) - 0.5) * 34 * s - 26 * u * u + 3 * Math.sin(u * 7 + m), r, r), u < 0.4 ? 0xFFE79A : 0xFF8A34, 1 - u);
    });
}

function water(i, t, sea) {
    const top = sea - 5;
    const way = (u, m) => {
        const s = (1 - Math.exp(-1.2 * u)) / 0.699, R = 74 + 30 * hash(m, 1), a = 56 + 26 * (hash(m, 2) - 0.5);
        return [-R * s, -a * u + (sea + a) * u * u];
    };
    i.at(-34, 4, 1, () => i.glow(0, 0, 66, 0x6FC8FF, 0.3), {zy: 0.5});
    stream(t, 20, 1.15, (m, u) => {
        const p = way(u, m), r = (2 + 11 * u ** 0.85) * (0.75 + 0.5 * hash(m, 3));
        stamp(i, 'mist', m, p[0], p[1] - 3 * u, r * 1.35, r, hash(m, 4) * 6, 0.62 * Math.min(1, u * 12) * (1 - u) ** 0.6);
    });
    const thick = [], thin = [], drops = [], spray = [];
    stream(t, 90, 0.95, (m, u) => {
        const p = way(u, m), q = way(Math.max(0, u - 0.03 - 0.035 * hash(m, 5)), m);
        if (hash(m, 6) < 0.35 && u > 0.25) {
            const r = 0.45 + 0.6 * hash(m, 7);
            drops.push(['E', p[0] + (hash(m, 8) - 0.5) * 7 * u, p[1], r, r * 1.2]);
        } else {
            (u < 0.45 ? thick : thin).push(['M', ...q], ['L', ...p]);
        }
    });
    i.s(thick, 0xF4FBFF, 1.15, 0.72);
    i.s(thin, 0xCFE9FF, 0.75, 0.62);
    i.f(drops, 0xE8F6FF, 0.85);
    stream(t, 10, 1, (m, u) => i.s(oval(-(50 + 50 * hash(m, 1)), top + 2 + 11 * hash(m, 2), 2 + 13 * u, (2 + 13 * u) * 0.28), 0xDDF1FF, 0.8, 0.7 * (1 - u)));
    stream(t, 40, 0.42, (m, u) => {
        const r = 0.4 + 0.5 * hash(m, 4);
        spray.push(['E', -(48 + 54 * hash(m, 1)) + (hash(m, 2) - 0.5) * 12 * u, top + 2 - (5 + 7 * hash(m, 3)) * 4 * u * (1 - u), r, r]);
    });
    i.f(spray, 0xF0FAFF, 0.8);
}

/** Cầu Rồng Đà Nẵng về đêm: rồng phun lửa hoặc nước, xe chạy, tàu du lịch, đèn soi sông. */
export class CauRong {
    constructor(layer, {w, h, top, k, luck = Math.floor(Math.random() * 1e6)}) {
        this.moves = true;
        const small = w < 480 * k, r = 22 * k, z = small ? 0.62 * k : Math.min(k * 0.92, w / 1060), X0 = small ? -30 * k : (w - 1000 * z) / 2;
        const dy = top - 11 * z, a = r * 0.7, L = a - 6 * k, R = w - a + 6 * k, H = top + h;
        Object.assign(this, {w, h, top, k, z, luck, L, R, dy, small});

        layer.add_child(canvas(w, H, i => {
            backdrop(i, w, h, top, r, [0x2B2560, 0x17153C, 0x0B0B22], 0x9D8CFF, 0.28);
            const put = (x, y, s, fn) => i.at(x, y, s, () => fn(i));
            if (small) {
                put(w * 0.8, top, 0.6 * k, () => city(i, 2));
            } else {
                put(Math.max(w * 0.13, 158 * k), top + 1, 1.05 * k, sontra);
                put(w * 0.48, top + 1, 0.62 * k, () => city(i, 5));
                put(Math.min(w * 0.85, w - 156 * k), top + 1, k, () => city(i, 2));
            }
        }));
        this._shimmer = [0, 1, 2].map(n => {
            const c = canvas(w, h, i => i.clip(rect(0, 0, w, h, r), () => this._lights(i, n, X0)));
            c.set_position(0, top);
            layer.add_child(c);
            return c;
        });
        const bridge = fn => i => i.at(X0, dy, z, () => fn(i));
        layer.add_child(canvas(w, H, i => {
            const river = [];
            for (let j = 0; j < 90; j++)
                river.push(['R', hash(j, 6) * w, top + 3 + hash(j, 7) * (h - 6), (8 + 26 * hash(j, 8)) * k, 0.9, 0]);
            i.clip(rect(0, top, w, h, r), () => i.f(river, 0x0B0B22, 0.55));
            for (const x of [205, 483, 788]) {
                const X = X0 + x * z;
                if (X > a && X < w - a) {
                    i.v(poly([[-22, 4], [-14, 4], [0, 15], [14, 4], [22, 4], [6, 19], [-6, 19]].map(q => [X + q[0] * z, dy + q[1] * z])), [0x8C98D8, 0x3A3F7A]);
                    i.glow(X, dy + 10 * z, 16 * z, 0x9FB4FF, 0.25);
                }
            }
            for (let x = a + 30 * z; x < w - a; x += 46 * z) {
                const u = (x - X0) / z;
                if (u < 60 || u > 990)
                    i.f(rect(x, dy + 3 * z, 3 * z, 12 * z), 0x5A64A8);
            }
            bridge(() => {
                i.s(CABLES, 0xE9EEFF, 0.55, 0.5);
                i.s(TUBES[2], 0xFFC24B, 20, 0.16);
                dragon(i, () => 0.115);
            })(i);
            i.v(rect(L, dy, R - L, 5 * z, 1.4 * z), [0x7C86C8, 0x2A2C5E]);
            i.f(rect(L, dy + 3.6 * z, R - L, 1.1 * z), 0x6FA0FF, 0.85);
            const rail = [], lamps = [];
            for (let x = L + 4 * z, n = 0; x < R; x += 5 * z, n++) {
                rail.push(['M', x, dy], ['L', x, dy - (n % 7 === 3 ? 9 : 2.4) * z]);
                if (n % 7 === 3)
                    lamps.push(['E', x, dy - 9 * z, 1.1 * z, 0.9 * z]);
            }
            rail.push(['M', L, dy - 2.4 * z], ['L', R, dy - 2.4 * z]);
            i.s(rail, 0xB9C4FF, 0.6 * z, 0.7);
            i.f(lamps, 0xFFF2C4);
        }));
        this._led = canvas(w, H, bridge(i => dragon(i, u => 0.115 + (0.5 + 0.5 * Math.sin(u * 5)) * 0.8)));
        this._led.opacity = 0;
        this._led.hide();
        layer.add_child(this._led);

        this._cars = Array.from({length: 12}, (_, n) => new Sprite(layer, [-7, -7, 22, 9], z, i => {
            i.f('M-5.4 -0.6 L-5.4 -2.8 L-3.6 -3.2 L-2.2 -5 L2 -5 L3.6 -3 L5.4 -2.4 L5.4 -0.6 Z', [0xF2F4F7, 0xE5484D, 0x4FA3E0, 0xF2C94C][n % 4]);
            i.f('M-2.6 -3.2 L-1.8 -4.5 L1.7 -4.5 L2.8 -3.2 Z', 0x1B2440);
            for (const q of [-3.2, 3.2])
                i.f(oval(q, -0.6, 1.1, 1.1), 0x0C0E1C);
            i.glow(8.4, -2, 6, 0xFFF0B8, 0.6);
            i.f(oval(-5.3, -2, 0.5, 0.6), 0xFF4A4A);
        }));

        this.hx = X0 + 110 * z;
        this.hy = dy - 28 * z;
        const head = new Sprite(layer, [-52, -38, 104, 64], 0.62 * z, i => {
            i.glow(0, 0, 38, 0xFFB03A, 0.35);
            dragonHead(i);
        });
        head.set(this.hx, this.hy);

        this.mx = this.hx - 22 * z;
        this.my = this.hy + 1.5 * z;
        const sea = (top + 5 * z - this.my) / z;
        this._jets = [false, true].map(wet => {
            const s = new Sprite(layer, [-134, -62, 148, 62 + sea + 14], z, (i, n) => wet ? water(i, n / CELLS * LOOP, sea) : fire(i, n / CELLS * LOOP), CELLS);
            s.actor.hide();
            return s;
        });
        if (!small)
            this._ship = new Sprite(layer, [-34, -24, 68, 30], 0.82 * k, cruise);
    }

    _lights(i, part, X0) {
        const {w, h, k, z} = this;
        for (let n = part; n < Math.floor(w / (15 * k)); n += 3) {
            const x = (n + hash(n, 3)) * 15 * k, u = (x - X0) / (1000 * z), on = u > 0.06 && u < 0.99 && n % 5, len = (0.35 + 0.55 * hash(n, 4)) * h;
            i.v(rect(x, 0, (1.4 + 2.4 * hash(n, 5)) * k, len), Array(2).fill(on ? 0xFFB347 : [0xFFC24B, 0x6BA8FF, 0xFF5FA2, 0x6BE4F0][n % 4]), {alpha: [on ? 0.62 : 0.4, 0]});
        }
    }

    tick(t) {
        const {L, R, k, dy, w, top} = this;
        this._t = t;
        const n = this._n = (this._n ?? -1) + 1;
        if (n % 4 === 0) {
            const c = this._shimmer[n / 4 % 3];
            c.opacity = Math.round(218 + 37 * Math.sin(t * 1.3 + n / 4 % 3 * 2.1));
        }
        const show = Math.max(0, Math.sin(t * 0.05) - 0.55) / 0.45;
        this._led.visible = show > 0;
        this._led.opacity = Math.round(255 * Math.min(1, show * 1.6) * (0.8 + 0.2 * Math.sin(t * 2)));
        this._cars.forEach((c, i) => {
            const right = i % 2 === 0, sp = (16 + 16 * hash(i, 1)) * k, X = L + 8 * k + (hash(i, 2) * (R - L) + t * sp) % (R - L - 16 * k);
            c.set(right ? X : R + L - X, dy, {flip: !right});
        });
        const b = breathAt(t, this.luck);
        this.busy = !!b;
        this._jets.forEach((s, wet) => {
            const on = !!b && b.fire === !wet;
            if (on !== s.actor.visible)
                s.actor.visible = on;
            if (!on)
                return;
            const grow = clamp(b.f / 0.8, 0, 1), fall = clamp((b.dur - b.f) / 0.9, 0, 1);
            const force = (1 - (1 - grow) ** 2) * (0.25 + 0.75 * fall) * (wet ? 1 : 0.9 + 0.1 * Math.sin(b.f * 4.4) * Math.sin(b.f * 1.9 + 1));
            s.set(this.mx, this.my, {sx: 0.15 + 0.85 * force, sy: wet ? 0.6 + 0.4 * force : 0.3 + 0.7 * force, alpha: Math.min(1, grow * 4) * fall, frame: Math.floor(t / LOOP * CELLS) % CELLS});
        });
        if (this._ship) {
            const s = pace(t, 60 * k, w - 60 * k, 170, 0.3);
            this._ship.set(s.x, top + 2.6 * k + 0.6 * k * Math.sin(t * 0.9), {flip: s.flip, alpha: s.alpha, rot: 0.01 * Math.sin(t * 0.7)});
        }
    }
}
