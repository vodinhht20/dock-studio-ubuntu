import {clamp, frac, hash, oval, poly, rect, ribbon} from './ink.js';

/** Đi qua đi lại giữa hai điểm; mờ dần ở hai đầu để không thấy nó quay ngoắt. */
export function pace(t, a, b, sec, off) {
    const u = (t / sec + off) % 2, back = u >= 1, v = back ? 2 - u : u, f = frac(u);
    return {x: a + (b - a) * v, flip: back, alpha: Math.min(1, Math.min(f, 1 - f) * sec * 0.9)};
}

/** Thứ tự khung của dáng đi `n` khung. */
export const gait = (t, off, n, speed = 1.1) => Math.floor(frac(t * speed + off) * n);
export const stepOf = (f, n, amp = 1.4) => amp * Math.sin(f / n * 2 * Math.PI);

export function bush(i, x, y, r, s, cs = [0x2F6B34, 0x43883F, 0x6BAF4F]) {
    for (let j = 0; j < 26; j++) {
        const a = hash(j, s) * 2 * Math.PI, d = r * Math.sqrt(hash(j, s + 1)), px = x + Math.cos(a) * d, py = y - r * 0.62 + Math.sin(a) * d * 0.72;
        i.f(oval(px, py, r * 0.36, r * 0.32), cs[py > y - r * 0.5 ? 0 : 1]);
    }
    for (let j = 0; j < 30; j++) {
        const a = -hash(j, s + 5) * Math.PI, d = r * (0.3 + 0.6 * hash(j, s + 6));
        i.f(oval(x + Math.cos(a) * d - r * 0.1, y - r * 0.72 + Math.sin(a) * d * 0.62, r * 0.14, r * 0.11), cs[2], 0.85);
    }
}

export function hat(i, x, y, z) {
    i.at(x, y, z, () => {
        i.v('M-5.4 1.2 L0 -4.2 L5.4 1.2 C3 2.2 -3 2.2 -5.4 1.2 Z', [0xFBE9B8, 0xD9B56E]);
        for (let j = 1; j < 4; j++) {
            const u = j / 4, y0 = -4.2 + 5.4 * u;
            i.s([['M', -5.4 * u, y0], ['C', -3 * u, y0 + 1, 3 * u, y0 + 1, 5.4 * u, y0]], 0xB08A4A, 0.3, 0.8);
        }
        i.l(-2.6, 1, -1.4, 3.4, 0xC23B4E, 0.4);
    });
}

export function person(i, shirt, pants, {cap = false, step = 0, skin = 0xD9A07A, dress = false} = {}) {
    const body = 'M-2.7 -17.6 C-2.4 -19.4 2.2 -19.4 2.7 -17.6 L2.7 -10.4 L-2.7 -10.4 Z';
    i.f(ribbon([[0.4, -11, 1.9], [-0.6 - step, -5.6, 1.4], [-1.2 - step * 2, -0.8, 1]]), pants);
    i.f(ribbon([[0.2, -11, 2], [0.9 + step, -5.6, 1.5], [0.9 + step * 2, -0.8, 1]]), pants);
    i.f(oval(-0.4 - step * 2, -0.5, 1.5, 0.7), 0x2B211B);
    i.f(oval(1.8 + step * 2, -0.5, 1.5, 0.7), 0x2B211B);
    if (dress) {
        i.f('M-2.6 -18 C-3 -12 -4.4 -6 -5 -2.6 L3.6 -2.6 C3.4 -7 3 -13 2.6 -18 Z', shirt);
        i.l(0.6, -11, 0.2, -2.8, 0, 0.4, 0.18);
    }
    i.f(body, shirt);
    i.clip(body, () => i.f(rect(-3, -20, 2, 12), 0, 0.14));
    i.f(ribbon([[0, -17.2, 1.15], [0.6 - step * 0.6, -13.6, 0.95], [2.4 - step, -10.6, 0.75]]), shirt);
    i.f(oval(2.7 - step, -10, 0.85, 0.85), skin);
    i.f(rect(-0.7, -20, 1.6, 2), skin);
    i.f(oval(0.3, -21.6, 2.15, 2.5), skin);
    i.f('M-2.3 -20.6 C-3 -24.6 2 -25.2 2.4 -22.6 C1 -23 0 -22.6 -0.6 -21.6 L-0.9 -19.8 Z', 0x231711);
    i.f(oval(1.5, -21.6, 0.28, 0.35), 0x231711);
    if (cap)
        hat(i, 0.2, -22.8, 1);
}

/** Nền dock bo góc với chuyển màu dọc, chép từ Backdrop. */
export function backdrop(i, w, h, top, r, cs, rim, rimA) {
    i.v(rect(0, top, w, h, r), cs);
    i.s(rect(0.5, top + 0.5, w - 1, h - 1, r - 0.5), rim, 1, rimA);
}

export const edgeFade = (x, w, r, m) => clamp(Math.max(0, Math.min(x, w - x) - r * 0.6) / m, 0, 1);
