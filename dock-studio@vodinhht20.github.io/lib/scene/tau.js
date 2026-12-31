import St from 'gi://St';

import {backdrop, bush, hat, person} from './common.js';
import {Sprite, canvas, clamp, dir, frac, hash, oval, poly, quad, rect, ribbon} from './ink.js';

export const look = {ink: '#f8f6e8', sub: '#c2d3b8', tile: 'rgba(23,54,31,0.75)', line: 'rgba(255,255,255,0.14)', accent: '#ffcf4d', lift: 0};

const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];

function bogie(i, xs, r) {
    const a = xs[0], b = xs.at(-1);
    i.f(rect(a - r - 1, -r - 2.6, b - a + r * 2 + 2, 2.6, 0.8), 0x2A2C30);
    i.l(a - 1, -r - 0.4, b + 1, -r - 0.4, 0x4B4F56, 0.9);
    for (const x of xs) {
        i.f(oval(x, -r, r, r), 0x1A1B1E);
        i.f(oval(x, -r, r * 0.74, r * 0.74), 0x5D636B);
        i.f(oval(x, -r, r * 0.5, r * 0.5), 0x34383E);
        i.f(oval(x - r * 0.2, -r - r * 0.2, r * 0.2, r * 0.2), 0xC4CAD1);
    }
}

/** Đầu máy D19E: xanh dương phía trên, mận phía dưới, sọc trắng cam. */
function loco(i) {
    bogie(i, [10, 17, 24], 3);
    bogie(i, [51, 58, 65], 3);
    i.v(rect(29, -6.4, 17, 4.6, 1.4), [0x4A4E55, 0x24262A]);
    i.l(31, -5.4, 44, -5.4, 0x7B828B, 0.5);
    i.f(rect(-3, -6.6, 5, 1.6, 0.5), 0x2A2C30);
    i.f(rect(75, -6.6, 4.6, 1.6, 0.5), 0x2A2C30);
    const body = 'M1 -6 L1 -24 C1 -26 2.2 -27 4 -27 L57 -27 C64 -27 67.6 -24.4 70.4 -19 L75 -14 C76.8 -11.8 77.2 -9 77 -6 Z';
    i.v(body, [0x2F6CC4, 0x1E4F9E, 0x173C7C]);
    i.clip(body, () => {
        i.v(rect(0, -12.4, 80, 7), [0x8E2348, 0x65152F]);
        i.f(rect(0, -14.6, 80, 1.3), 0xFFFFFF);
        i.f(rect(0, -13.2, 80, 1.1), 0xF39A2B);
        i.f('M70 -20 L80 -20 L80 -5 L73 -5 C75 -10 73.4 -14 68 -14.6 Z', 0xF39A2B);
        i.f('M72.6 -17 L80 -17 L80 -5 L76 -5 C77 -10 76 -13.6 71.6 -14.6 Z', 0x8E2348);
        i.v(rect(0, -27, 80, 2.4), [0xC9D6E6, 0x5C86C0]);
        i.f(rect(0, -7.2, 80, 1.4), 0x2B0D18, 0.5);
        for (const [x, w] of [[5, 11], [18, 11], [31, 14]]) {
            i.f(rect(x, -23, w, 7, 0.5), 0x0F2C5C);
            for (let j = 0; j < 6; j++)
                i.l(x + 0.6, -22.2 + j * 1.1, x + w - 0.6, -22.2 + j * 1.1, 0x6E98D4, 0.36, 0.85);
        }
        for (const x of [16.8, 29.8, 46.4])
            i.l(x, -24, x, -7, 0x0E2A58, 0.4, 0.7);
        i.s(rect(47.6, -23.6, 4.6, 16.4, 0.5), 0x0E2A58, 0.5);
        i.f(rect(48.4, -22.6, 3, 4.2, 0.5), 0xAFD4E8);
        i.l(51.4, -15, 51.4, -13, 0xE9EEF3, 0.5);
    });
    i.v(rect(54, -23.2, 6, 6.6, 0.8), [0xD7EEF7, 0x4E7E99]);
    i.s(rect(54, -23.2, 6, 6.6, 0.8), 0x0B1E3D, 0.6);
    i.f(oval(57, -17.8, 1.5, 1.7), 0x1E2A38);
    i.f(oval(57, -20, 1.05, 1.15), 0xD9A67E);
    i.f('M55.8 -20.4 C56 -21.6 58 -21.6 58.2 -20.4 Z', 0x1B2F55);
    const glass = 'M62.4 -24.6 C65.4 -24 67.4 -21.8 69 -18.2 L62.4 -18.2 Z';
    i.v(glass, [0xE4F5FB, 0x3F6A84]);
    i.s(glass, 0x0B1E3D, 0.6);
    i.l(63.4, -19, 65.6, -23, 0xFFFFFF, 0.5, 0.7);
    i.text('ĐƯỜNG SẮT VIỆT NAM', 30, -10.2, 3.1, 0xFFFFFF);
    i.text('D19E', 64, -10.4, 3, 0xFFFFFF);
    i.f(rect(8, -28.6, 9, 1.8, 0.7), 0x3E434B);
    i.f(rect(20, -28.6, 9, 1.8, 0.7), 0x3E434B);
    i.f(rect(35, -29.2, 6, 2.4, 0.6), 0x2A2D33);
    i.l(56, -27, 56, -29.4, 0x2A2D33, 0.7);
    i.f('M55 -30.6 L60 -31.2 L60 -28.6 L55 -29.2 Z', 0xE5C66A);
    i.f(oval(74.2, -11.4, 1.5, 1.3), 0xFFF9DC);
    i.s(oval(74.2, -11.4, 1.5, 1.3), 0x2B0D18, 0.4);
    i.f(oval(71.2, -18.6, 0.9, 0.8), 0xFFF3C0);
    i.f('M70 -5.6 L78.4 -5.6 L76.6 -1.4 L70 -1.4 Z', 0x3A3D43);
    for (let j = 0; j < 4; j++)
        i.l(71 + j * 1.7, -5, 71 + j * 1.6, -1.8, 0xF2C230, 0.7);
    i.s(body, 0x0A1730, 0.5, 0.7);
}

function coach(i, n) {
    bogie(i, [9, 16.5], 2.9);
    bogie(i, [54.5, 62], 2.9);
    i.f(rect(25, -6, 20, 3.6, 0.6), 0x33363B);
    for (let j = 0; j < 3; j++)
        i.f(rect(26 + j * 6.4, -5.4, 5, 2.4, 0.3), 0x4B5058);
    i.f(rect(-2.6, -22, 3.4, 15.4), 0x24262A);
    for (let j = 0; j < 4; j++)
        i.l(-2.2 + j * 0.9, -21.6, -2.2 + j * 0.9, -7, 0x474B52, 0.35);
    i.f(rect(70, -6.4, 4, 1.4), 0x2A2C30);
    const body = 'M0.6 -5.6 L0.6 -23 C0.8 -25.4 3 -26 6 -26.2 L65 -26.2 C68 -26 70.2 -25.4 70.4 -23 L70.4 -5.6 Z';
    i.v(body, [0x2F6CC4, 0x1E4F9E, 0x1A4386]);
    i.clip(body, () => {
        i.v(rect(0, -27, 72, 3.2), [0xE3E8EC, 0x98A5B2]);
        i.f(rect(0, -13.6, 72, 1.2), 0xFFFFFF);
        i.f(rect(0, -12.3, 72, 1), 0xF39A2B);
        i.v(rect(0, -11.3, 72, 6), [0x8E2348, 0x5E132B]);
        for (const x of [5, 62]) {
            i.f(rect(x, -22.4, 4.4, 16, 0.5), 0x173C7C);
            i.s(rect(x, -22.4, 4.4, 16, 0.5), 0x0B1E3D, 0.4);
            i.f(rect(x + 0.8, -21.4, 2.8, 4.8, 0.6), 0xF7E2A2);
        }
        for (let j = 0; j < 8; j++) {
            const x = 11.8 + j * 6.15, pane = rect(x, -22, 4.8, 6.6, 0.9), q = hash(j, n * 7 + 1);
            i.v(pane, [0xFFF1BE, 0xF4C66A]);
            i.clip(pane, () => {
                if (q < 0.68) {
                    const skin = [0xE0AC82, 0xCB9066, 0xEBC19C][Math.floor(hash(j, n) * 2.99)], shirt = [0xD8474A, 0x2F8F83, 0xF1F1EC, 0x7E5BB8, 0x3E6FB0][Math.floor(hash(j, n + 40) * 4.99)];
                    const o = x + 1.6 + 1.6 * hash(j, n + 9);
                    i.f(oval(o, -15.2, 1.7, 1.9), shirt);
                    i.f(oval(o, -18.2, 1.05, 1.2), skin);
                    i.f(oval(o - 0.1, -18.8, 1.15, 0.85), 0x2A1B14);
                    if (hash(j, n + 77) < 0.25)
                        i.f(poly([[o - 2, -18.6], [o, -20.4], [o + 2, -18.6]]), 0xE8CF94);
                }
                if (q > 0.55) {
                    i.f(rect(x, -22, 1.5, 7), 0xD96C5C, 0.9);
                    i.f(rect(x + 3.5, -22, 1.4, 7), 0xD96C5C, 0.9);
                }
                i.l(x, -20.4, x + 5, -20.4, 0x6B4A20, 0.4, 0.8);
            });
            i.s(pane, 0x0B1E3D, 0.55);
        }
        i.f(rect(0, -24, 72, 0.7), 0x0B1E3D, 0.35);
        i.f(rect(0, -6.6, 72, 1.2), 0x1E0610, 0.5);
    });
    for (const x of [14, 30, 46]) {
        i.f(rect(x, -28, 10, 2, 0.7), 0xAEB8C2);
        for (let j = 0; j < 5; j++)
            i.l(x + 1.2 + j * 1.9, -27.4, x + 1.2 + j * 1.9, -26.6, 0x5E6A76, 0.4);
    }
    i.text(['TOA NẰM', 'TOA NGỒI', 'THỐNG NHẤT', 'TOA ĂN'][n % 4], 36, -9, 2.8, 0xFFFFFF);
    i.s(body, 0x0A1730, 0.45, 0.7);
}

function ballast(i) {
    i.v(rect(0, -4.4, 160, 6), [0xA59A8A, 0x6E6458]);
    for (let j = 0; j < 340; j++) {
        const z = 0.5 + 0.7 * hash(j, 3);
        i.f(oval(hash(j, 1) * 160, -4 + 5.4 * hash(j, 2), z * 1.2, z), [0xC9BEAC, 0x857A6C, 0x5F564B, 0xDDD3C2][j % 4], 0.9);
    }
    for (let j = 0; j < 20; j++) {
        const x = 2 + j * 8;
        i.v(rect(x, -5.2, 4, 2, 0.3), [0xB9B1A4, 0x7D746A]);
        i.f(rect(x + 1.2, -6, 1.6, 0.9), 0x5A3A2A);
    }
    i.v(rect(0, -7, 160, 1.2), [0xF2F5F7, 0x7C6A5E]);
}

function palm(i, H, lean) {
    i.v(ribbon([[0, 1, 1.3], [lean * 0.25, -H * 0.45, 0.9], [lean, -H, 0.75]]), [0x9A7A55, 0x5F452D]);
    for (let j = 0; j < 9; j++) {
        const u = (j + 1) / 10, x = lean * u * u;
        i.l(x - 0.9, -H * u, x + 0.9, -H * u - 0.3, 0x3F2C1B, 0.35, 0.7);
    }
    const T = [lean, -H];
    [2.95, 2.5, 2, 1.45, 0.95, 0.5, 0.1, 3.35, -0.25].forEach((a, j) => {
        const L = 9.5 + 2 * hash(j, 4), [dx, dy] = dir(a), m = add(T, [dx * L * 0.55, dy * L * 0.55 - 1.6]), e = add(T, [dx * L, dy * L + 3.4 + 2 * Math.abs(Math.cos(a))]);
        i.s([['M', ...T], quad(T, m, e)], 0x3E7A34, 0.7);
        for (let n = 1; n <= 9; n++) {
            const u = n / 9, p = mix(mix(T, m, u), mix(m, e, u), u), w = 3.2 * Math.sin(u * 2.6 + 0.3);
            i.l(...p, p[0] + dx * 1.4, p[1] - w * 0.45, 0x7CBB55, 0.55);
            i.l(...p, p[0] + dx * 1.4, p[1] + w, 0x4F9440, 0.55);
        }
    });
    for (const d of [-1.2, 0.2, 1.5]) {
        i.f(oval(T[0] + d, T[1] + 1.1, 1.05, 1.2), 0xC7A33C);
        i.f(oval(T[0] + d - 0.3, T[1] + 0.8, 0.35, 0.4), 0xF0D883);
    }
}

function tree(i, H, s) {
    i.v(ribbon([[0, 1, H * 0.07], [0.6, -H * 0.5, H * 0.045], [0, -H * 0.8, H * 0.025]]), [0x7A5A3C, 0x4A3322]);
    i.l(0.4, -H * 0.42, H * 0.2, -H * 0.62, 0x5A4029, H * 0.035);
    i.l(0.2, -H * 0.36, -H * 0.2, -H * 0.56, 0x5A4029, H * 0.035);
    bush(i, -H * 0.2, -H * 0.42, H * 0.24, s);
    bush(i, H * 0.22, -H * 0.46, H * 0.24, s + 20);
    bush(i, 0, -H * 0.52, H * 0.34, s + 40);
}

function bamboo(i, x, H, s) {
    for (let j = 0; j < 7; j++) {
        const b = (j - 3) * 1.3, a = [x + b * 0.6, 1], e = [x + b * 3 + 3 * hash(j, s), -H * (0.75 + 0.25 * hash(j, s + 1))], m = [x + b * 1.3, e[1] * 0.6];
        i.s([['M', ...a], quad(a, m, e)], j % 2 ? 0x8DB54C : 0x6E9A3C, 0.75);
        for (let n = 0; n < 9; n++) {
            const u = 0.35 + 0.65 * n / 9, p = mix(mix(a, m, u), mix(m, e, u), u), q = hash(n, j + s) * 2 - 0.5, c = Math.cos(q), d = Math.sin(q);
            i.f(ribbon([[...p, 0.15], [p[0] + c * 1.8, p[1] + d * 1.4 + 0.6, 0.55], [p[0] + c * 3.6, p[1] + d * 2.6 + 1.8, 0.1]]), n % 2 ? 0x9CC65A : 0x5C8F38);
        }
    }
}

/** Đồi thấp có rặng cây, hai đầu thoải về mặt đất. */
function hill(i, s) {
    const ridge = (amp, o, W) => {
        const p = [[-W, 1]];
        for (let x = -W; x <= W; x += 2)
            p.push([x, 1 - amp * Math.cos(x / W * Math.PI / 2) ** 0.9 * (0.72 + 0.2 * Math.sin(x * 0.045 + o) + 0.12 * Math.sin(x * 0.11 + o * 2))]);
        return poly(p);
    };
    const far = ridge(42, s * 2.1, 168), mid = ridge(26, s * 1.3 + 2, 150);
    i.v(far, [0x7FA7B8, 0xA9C9C4]);
    i.clip(far, () => {
        for (let j = 0; j < 30; j++) {
            const a = [-160 + 320 * hash(j, s), -4 - 34 * hash(j, s + 1)];
            i.s([['M', ...a], quad(a, add(a, [3, 6]), add(a, [9, 9]))], 0x5C8798, 0.7, 0.35);
        }
    });
    i.v(mid, [0x5E9A72, 0x86B77C]);
    i.clip(mid, () => {
        for (let j = 0; j < 160; j++)
            i.f(oval(-150 + 300 * hash(j, s + 3), -24 * hash(j, s + 4), 1.8, 1.4), hash(j, s + 5) < 0.5 ? 0x4C8662 : 0x7DB47A, 0.8);
    });
    for (let j = 0; j < 11; j++)
        bush(i, -118 + 236 * (j + hash(j, s + 8) * 0.8) / 11, 1, 4 + 4 * hash(j, s + 9), s * 31 + j);
}

/** Nhà ba gian mái ngói, có cây cau, khóm tre và chum nước. */
function farm(i) {
    i.at(34, 0, 1, () => palm(i, 32, 2));
    i.at(41, 0, 1, () => palm(i, 24, -2));
    bamboo(i, -36, 30, 3);
    i.f(rect(-24, -13, 48, 14), 0xF0DDB0);
    i.v(rect(-24, -13, 48, 3), [0x8A6A3E, 0xF0DDB0]);
    i.f(rect(-24, -1.4, 48, 2.4), 0xB86B4A);
    for (let j = 0; j < 4; j++)
        i.v(rect(-22.6 + j * 14.4, -13, 1.6, 12), [0x8A5530, 0x5F371C]);
    for (let j = 0; j < 3; j++) {
        const x = -20 + j * 14.4;
        i.f(rect(x, -10.6, 11, 9.4), 0x3A2415);
        for (let n = 0; n < 4; n++) {
            i.v(rect(x + 0.3 + n * 2.7, -10.4, 2.3, 9), [0xA2683C, 0x7A4826]);
            i.s(rect(x + 0.7 + n * 2.7, -9.4, 1.5, 3.4), 0x4A2A15, 0.3);
        }
    }
    i.f(rect(-5.6, -10.4, 3, 9), 0x20130A);
    const roof = 'M-29 -12 C-26 -14 -21 -20 -19 -24 L19 -24 C21 -20 26 -14 29 -12 Z';
    i.v(roof, [0xC4633C, 0x8E3F26]);
    i.clip(roof, () => {
        for (let r = 0; r < 7; r++) {
            for (let n = 0; n < 34; n++) {
                const x = -30 + n * 1.8 + (r % 2 ? 0.9 : 0), y = -23 + r * 1.7;
                i.s([['M', x - 0.9, y], ['C', x - 0.9, y + 1.2, x + 0.9, y + 1.2, x + 0.9, y]], hash(n, r) < 0.3 ? 0x6E2D1A : 0xE08A5E, 0.35, 0.75);
            }
        }
    });
    i.f(rect(-20, -25.2, 40, 1.8, 0.8), 0xD98A62);
    i.f('M-20 -25 L-23 -27 L-19 -26.4 Z', 0xD98A62);
    i.f('M20 -25 L23 -27 L19 -26.4 Z', 0xD98A62);
    i.v('M26 1 C24 -2 24.4 -6 27 -6.6 L31 -6.6 C33.6 -6 34 -2 32 1 Z', [0xA8623A, 0x6B371C]);
    i.f(oval(29, -6.6, 2.6, 0.7), 0x7FB7CC);
}

function station(i) {
    i.v(rect(-44, -3, 88, 4, 0.6), [0xD9CDB8, 0x9C8E78]);
    for (let j = 0; j < 22; j++)
        i.f(rect(-43.4 + j * 4, -3, 2, 0.8), j % 2 ? 0x2B2B2B : 0xF2C230);
    i.v(rect(-27, -19, 54, 16), [0xF6D98A, 0xE4B95C]);
    i.f(rect(-27, -5.4, 54, 2.4), 0x8E5A34);
    for (let j = 0; j < 5; j++) {
        const x = -23.4 + j * 10, p = [['M', x, -3], ['L', x, -12], ['C', x, -16, x + 6.8, -16, x + 6.8, -12], ['L', x + 6.8, -3], ['Z']];
        i.v(p, j === 2 ? [0x4A2D1A, 0x2A180C] : [0xBFE2EA, 0x4E8494]);
        i.s(p, 0x7A4C28, 0.8);
        if (j !== 2) {
            i.l(x + 3.4, -15, x + 3.4, -3, 0x7A4C28, 0.6);
            i.l(x, -9, x + 6.8, -9, 0x7A4C28, 0.6);
        }
    }
    const roof = 'M-32 -18 L-26 -26 L26 -26 L32 -18 Z';
    i.v(roof, [0xC25A3A, 0x8A3823]);
    i.clip(roof, () => {
        for (let j = 0; j < 40; j++)
            i.l(-32 + j * 1.7, -18, -30 + j * 1.55, -26, 0x6E2A18, 0.35, 0.7);
    });
    i.v('M-9 -20 L-9 -29 L0 -34 L9 -29 L9 -20 Z', [0xF9E3A4, 0xE4B95C]);
    i.s('M-10.6 -28.4 L0 -34.4 L10.6 -28.4', 0x9A4029, 1.4);
    i.f(oval(0, -27.6, 2.7, 2.7), 0xFFFFFF);
    i.s(oval(0, -27.6, 2.7, 2.7), 0x5A3418, 0.6);
    i.l(0, -27.6, 0, -29.4, 0x222222, 0.45);
    i.l(0, -27.6, 1.3, -27, 0x222222, 0.45);
    i.f(rect(-8, -23.8, 16, 4.4, 0.6), 0x1F4E8C);
    i.text('GA BẾN', 0, -21.6, 3.3, 0xFFFFFF);
    for (const [x, shirt, pants] of [[-36, 0xD8474A, 0x2F3E63], [-32, 0x2F8F83, 0x4A3A2C], [36, 0xF1F1EC, 0x33456B]])
        i.at(x, -3, 0.62, () => person(i, shirt, pants, {cap: x === -32}));
    i.f(rect(-39.4, -5.4, 2.2, 2.4, 0.4), 0x8A4B2A);
}

/** Người cấy lúa đang cúi. */
function planter(i, shirt) {
    i.f(ribbon([[-3, -9, 2], [-2.4, -4.6, 1.3], [-2.6, 0, 0.8]]), 0x2C2A33);
    i.f(ribbon([[-3, -9, 2], [-0.4, -4.8, 1.3], [-0.4, 0, 0.8]]), 0x3A3843);
    i.f(ribbon([[-3.4, -9.6, 2.4], [0.6, -11.4, 2.4], [4.2, -10, 1.9]]), shirt);
    i.f(ribbon([[3.6, -9.6, 1], [4.6, -5.8, 0.8], [5.4, -2, 0.6]]), shirt);
    i.f(oval(5.5, -1.6, 0.8, 0.8), 0xD9A07A);
    for (const d of [-0.8, 0, 0.8])
        i.l(5.6, -1.6, 5.8 + d, -5.4, 0x8CC63E, 0.5);
    i.f(oval(6.2, -9.8, 1.8, 1.9), 0xD9A07A);
    i.at(6.6, -10.8, 0.95, () => hat(i, 0, 0, 1), {rot: 0.5});
}

/** Trâu và bé chăn trâu thổi sáo; `ph` là pha bước chân. */
function buffalo(i, ph) {
    const D = 0x4B454F, M = 0x645C68;
    const leg = (x, o, far) => {
        const s = 2.6 * Math.sin(ph + o), up = Math.max(0, Math.cos(ph + o)) * 1.6;
        i.f(ribbon([[x, -11, 2.7], [x + s * 0.4 + 0.4, -6, 1.7], [x + s, -1.4 - up, 1.35]]), far ? 0x38333C : D);
        i.f(poly([[x + s - 1.5, -1.6 - up], [x + s + 1.7, -1.6 - up], [x + s + 1.9, -up], [x + s - 1.6, -up]]), 0x1E1A20);
    };
    leg(-10, 2, true);
    leg(9, 5.2, true);
    i.s('M-16 -17 C-19 -14 -18.6 -9 -18 -6.6', D, 1);
    i.f(oval(-18, -5.6, 1, 2), 0x231F26);
    const body = 'M-16 -16 C-17 -20.6 -11 -22.4 -5 -21.6 C1 -21 6 -23 11 -21.8 C15 -20.6 16.4 -16 14.6 -12 C12 -8 3 -7.4 -4 -7.8 C-11 -8 -15.4 -10.6 -16 -16 Z';
    i.v(body, [0x857C88, M, D]);
    i.clip(body, () => {
        for (let j = 0; j < 50; j++) {
            const x = -16 + 31 * hash(j, 1), y = -22 + 14 * hash(j, 2);
            i.l(x, y, x - 1.4, y + 0.9, j % 3 ? 0x332E37 : 0xA79EAA, 0.3, 0.5);
        }
        i.s('M5 -20 C3 -16 4 -12 7 -9 M-9 -20.6 C-7 -17 -8 -12 -11 -9.4', 0x332E37, 0.6, 0.5);
        for (let j = 0; j < 4; j++) {
            const a = [-3 + j * 2, -18];
            i.s([['M', ...a], quad(a, [-4 + j * 2, -14], [-2.6 + j * 2, -10.6])], 0x332E37, 0.4, 0.35);
        }
    });
    leg(-12, 0, false);
    leg(11, 3.2, false);
    i.f(ribbon([[12, -18, 4.6], [16.6, -19, 3.6], [19, -18.4, 3]]), M);
    i.f('M17 -21.6 C14 -24 9.4 -24.4 7 -22.4 C10 -28 17 -27.4 20 -22.4 Z', 0xD9CBA4);
    i.s('M16.6 -22 C14 -24 10.6 -24.6 8 -23.4', 0x8E7F58, 0.4);
    i.v('M16 -21.6 C19 -23.6 22.4 -22.4 23.4 -19.4 L25.8 -14.4 C26.6 -12.4 25 -10.8 22.8 -11.4 C19.4 -12.4 16.4 -15.4 16 -21.6 Z', [M, 0x3D3841]);
    i.f('M22.6 -14.6 C24 -15.4 25.8 -14.8 26 -13.2 C26 -11.6 24.6 -10.9 23.2 -11.3 C21.8 -11.8 21.6 -13.8 22.6 -14.6 Z', 0x8E8490);
    i.f(oval(25.2, -13.4, 0.4, 0.5), 0x1A161C);
    i.f(oval(20.6, -19, 0.75, 0.85), 0x120E13);
    i.f(oval(20.8, -19.3, 0.25, 0.25), 0xFFFFFF);
    i.f('M16.6 -20.4 C14 -20.6 12 -18.8 11.6 -17.4 C13.6 -16.8 16 -17.4 17.2 -18.8 Z', D);
    i.s('M22.8 -14 C18 -12.6 10 -14 5 -20', 0xB59A5C, 0.4);
    i.at(-1, -20.4, 0.86, () => {
        i.f(ribbon([[0, -2, 1.9], [3.6, 0, 1.6], [4.4, 5.4, 1.1]]), 0x5A3B2A);
        i.f(oval(5, 6.2, 1.4, 0.8), 0xD9A07A);
        i.f('M-2.6 0 C-3 -5 -2.4 -8.4 0 -8.6 C2.6 -8.6 3 -5 2.6 0 Z', 0xF2EDE0);
        i.f(oval(0.6, -11, 2.2, 2.5), 0xD9A07A);
        i.f(oval(1.9, -11, 0.3, 0.4), 0x231711);
        i.l(2.6, -9.8, 9.4, -8.6, 0xB98A3C, 0.8);
        i.f(ribbon([[0.2, -7.4, 1.1], [3, -6.4, 0.9], [5, -9, 0.7]]), 0xF2EDE0);
        i.f(oval(5.3, -9.2, 0.8, 0.8), 0xD9A07A);
        hat(i, 0.4, -12.6, 1.05);
    });
}

function pole(i) {
    i.v(rect(-0.9, -48, 1.8, 48), [0x8A6A4C, 0x4F3A28]);
    i.v(rect(-7, -45.4, 14, 1.4), [0x8A6A4C, 0x4F3A28]);
    i.l(-5, -44, 0, -39, 0x4F3A28, 0.7);
    i.l(5, -44, 0, -39, 0x4F3A28, 0.7);
    for (const x of [-5, 0, 5])
        i.f(rect(x - 0.7, -47.4, 1.4, 2, 0.5), 0xDDE6EA);
}

/** Ruộng nhìn từ trên cao: từng thửa xiên, có luống và bờ. */
function fields(i, w, h, k) {
    const cs = [0x86B95A, 0x5C9A48, 0xB9C45A, 0x3F8143, 0x9CCB6A], d = 26 * k;
    for (let x = -80, n = 0; x < w + d; n++) {
        const b = (70 + hash(n, 21) * 90) * k, q = poly([[x, 0], [x + b, 0], [x + b - d, h], [x - d, h]]);
        i.f(q, cs[n % 5], 0.75);
        i.clip(q, () => {
            for (let y = x - 30 * k; y < x + b; y += 6 * k)
                i.l(y + d, 0, y, h, 0x1F4D2A, 1.2 * k, 0.25);
        });
        i.l(x + b, 0, x + b - d, h, 0xD9C48A, 2.2 * k);
        x += b;
    }
    i.v(rect(0, h * 0.7, w, h * 0.3), [0x123A20, 0x123A20], {alpha: [0, 0.7]});
}

const LOOP = 46, RUN = 20, COACHES = 8, PITCH = 73.4, STEPS = 12, PUFFS = 9, PUFF_SPEED = 0.7, PUFF_FRAMES = 8;

/** Đoàn tàu quay đầu sang phải, mũi tàu ở x = 0, kèm quầng đèn pha. */
function train(i) {
    i.glow(-2, -11.5, 27, 0xFFF3B0, 0.75);
    i.v(poly([[84, -21], [84, 0], [-5, -10.4], [-5, -11.5]]), [0xFFF3B0, 0xFFF3B0], {across: true, alpha: [0.45, 0]});
    for (let n = COACHES - 1; n >= 0; n--)
        i.at(-78 - (n + 1) * PITCH, 0, 1, () => coach(i, n % 4));
    i.at(-78, 0, 1, () => loco(i));
}

/** Tàu Thống Nhất chạy qua đồng quê; mở nhiều app thì tàu dài thêm. */
export class Tau {
    constructor(layer, {w, h, top, k, cars}) {
        this.moves = true;
        const small = w < 480 * k, r = 18 * k, a = r * 0.8, base = top - 3 * k;
        Object.assign(this, {w, top, k, a, small, cars});
        const hold = (x, half) => half * 2 > w ? w / 2 : clamp(x, half, w - half);
        layer.add_child(canvas(w, top + h, i => {
            const put = (x, y, z, fn, flip = false) => i.at(x * w, y, flip ? -z * k : z * k, fn, {zy: z * k});
            backdrop(i, w, h, top, r, [0x6FA354, 0x2F6B39], 0x1B4226, 0);
            i.clip(rect(0, top, w, h, r), () => i.at(0, top, 1, () => fields(i, w, h, k)));
            i.s(rect(0.5, top + 0.5, w - 1, h - 1, r - 0.5), 0x1B4226, 1, 0.7);
            for (const [x, z, s] of small ? [[0.62, 0.8, 1]] : [[0.13, 1, 1], [0.34, 0.8, 2], [0.56, 1.05, 3], [0.86, 0.95, 4]])
                i.at(hold(x * w, 168 * z * k), base, z * k, () => hill(i, s));
            if (!small) {
                put(0.24, base, 0.92, () => farm(i));
                put(0.93, base, 0.8, () => farm(i), true);
                put(0.685, base, 1, () => station(i));
                for (const [x, H, lean] of [[0.05, 34, 3], [0.062, 26, -2], [0.43, 36, -3], [0.442, 28, 3], [0.78, 33, 2]])
                    put(x, base, 0.95, () => palm(i, H, lean));
                put(0.615, base, 0.9, () => tree(i, 32, 5));
                put(0.33, base, 0.75, () => tree(i, 32, 9));
                [0.4, 0.408, 0.835].forEach((x, n) => put(x, base + 1, 0.8, () => planter(i, [0x7A4E9C, 0x3E6E9C, 0xC2474E][n]), n === 1));
            }
            const n = Math.max(1, Math.floor((w - a * 2) / (230 * k))), gap = (w - a * 2) / n, y = top - 47 * k;
            for (let j = 0; j < n; j++) {
                for (const d of [-5, 0, 5]) {
                    const p = [a + j * gap + d * k, y], q = [p[0] + gap, y];
                    i.s([['M', ...p], quad(p, [(p[0] + q[0]) / 2, top - 36 * k], q)], 0x2B2A2E, 0.6, 0.5);
                }
            }
            for (let j = 0; j <= n; j++)
                i.at(a + j * gap, top - 2 * k, k, () => pole(i));
        }));
        if (!small)
            this._buffalo = new Sprite(layer, [-24, -40, 54, 42], 0.72 * k, (i, n) => buffalo(i, n / STEPS * 2 * Math.PI), STEPS);
        const bed = canvas(w - a * 2 + 12 * k, 10 * k, i => i.clip(rect(0, 0, w - a * 2 + 12 * k, 10 * k, 2 * k), () => {
            for (let x = -2 * k; x < w - a * 2 + 12 * k; x += 160 * k)
                i.at(x, 8 * k, k, () => ballast(i));
        }));
        bed.set_position(a - 6 * k, top - 8 * k);
        layer.add_child(bed);

        // Khung cắt để tàu chui ra chui vào ở hai đầu đường ray.
        const track = new St.Widget({width: w - a * 2 + 10 * k, height: top + 12 * k, clip_to_allocation: true});
        track.set_position(a - 5 * k, 0);
        layer.add_child(track);
        const z = this._z = 0.96 * k;
        this._smoke = new Sprite(track, [-74, -34, 78, 34], k, (i, f) => {
            for (let j = 0; j < PUFFS; j++) {
                const v = (j + f / PUFF_FRAMES) / PUFFS, q = 2 + 7 * v;
                i.f(oval(-v * 60, -13 * v - 10, q * 1.3, q), 0x55585E, 0.32 * (1 - v));
            }
        }, PUFF_FRAMES);
        this._full = 82 + COACHES * PITCH;
        this._train = new St.Widget({height: Math.ceil(56 * z), clip_to_allocation: true, opacity: 0});
        this._train.y = top - 7 * k - 40 * z;
        this._sheet = canvas((this._full + 86) * z, 56 * z, i => i.at(this._full * z, 40 * z, z, () => train(i)));
        this._train.add_child(this._sheet);
        track.add_child(this._train);
    }

    /** Bớt toa bằng cách cắt đuôi tấm ảnh, chỉ đổi giữa hai chuyến. */
    _couple(m) {
        const cut = Math.round((COACHES - m) * PITCH * this._z);
        this._m = m;
        this._cut = cut;
        this._sheet.x = -cut;
        this._train.width = this._sheet.width - cut;
    }

    tick(t) {
        const {w, top, k, a} = this, n = this._n = (this._n ?? -1) + 1, u = t % LOOP / RUN;
        if (this._buffalo && n % 3 === 0)
            this._buffalo.set(w * 0.485 + 30 * k * Math.sin(t * 0.05), top - 3 * k + 1, {flip: Math.cos(t * 0.05) < 0, frame: Math.floor(frac(t * 0.35) * STEPS)});
        this.busy = u < 1;
        if (!this.busy) {
            if (this._trip !== undefined) {
                this._trip = undefined;
                this._train.opacity = 0;
                this._smoke.hide();
            }
            return;
        }
        const trip = Math.floor(t / LOOP);
        if (trip !== this._trip) {
            this._trip = trip;
            this._couple(clamp(this.cars?.() ?? 5, 2, COACHES));
            this._train.opacity = 255;
        }
        const head = -10 * k + u * (w + this._m * PITCH * this._z + 120 * k) - (a - 5 * k);
        this._train.translation_x = head - this._full * this._z + this._cut;
        this._smoke.set(head - 44 * k, top - 27 * k, {frame: Math.floor(frac(t * PUFF_SPEED * PUFFS) * PUFF_FRAMES)});
    }
}
