import {backdrop, edgeFade} from './common.js';
import {Sprite, canvas, frac, hash, oval, rect, ribbon} from './ink.js';

export const look = {ink: '#ffe9a8', sub: '#ffcf86', tile: 'rgb(194,35,30)', line: 'rgba(242,193,78,0.8)', accent: '#ffe9a8', lift: 0, flap: 0xF2C14E};

const PETAL = 'M0 0 C-5 -2.6 -6.2 -8 -3 -10.4 C-1.8 -11.2 -0.8 -10.8 0 -9.8 C0.8 -10.8 1.8 -11.2 3 -10.4 C6.2 -8 5 -2.6 0 0 Z';
const LOOSE = 'M0 6 C-5 3.4 -6.2 -2 -3 -4.4 C-1.8 -5.2 -0.8 -4.8 0 -3.8 C0.8 -4.8 1.8 -5.2 3 -4.4 C6.2 -2 5 3.4 0 6 Z';

function bloom(i, x, y, z, rot, q) {
    i.at(x, y, z / 10, () => {
        for (let j = 0; j < 5; j++) {
            i.at(0, 0, 1, () => {
                i.v(PETAL, q % 3 ? [0xFFCDDA, 0xEE6E95] : [0xFFE6EC, 0xF58FAE]);
                i.clip(PETAL, () => {
                    for (let n = -2; n <= 2; n++)
                        i.l(0, 0, n * 1.7, -9.4, 0xD94A78, 0.28, 0.5);
                });
                i.s(PETAL, 0xDB5A84, 0.35, 0.6);
            }, {rot: j * 2 * Math.PI / 5});
        }
        i.f(oval(0, 0, 1.7, 1.7), 0xC2274E);
        for (let j = 0; j < 9; j++) {
            const a = j / 9 * 2 * Math.PI, r = 3.4 + hash(j, q), px = Math.cos(a) * r, py = Math.sin(a) * r;
            i.l(0, 0, px, py, 0xFFF0D0, 0.35);
            i.f(oval(px, py, 0.65, 0.65), 0xF7C23C);
        }
    }, {rot});
}

// Mỗi điểm là [x, y, nửa bề rộng].
const LIMB = [[-8, 30, 5.4], [6, 6, 4.6], [34, -9, 3.8], [74, -6, 3.1], [118, -8, 2.5], [164, -5, 2], [210, -11, 1.5], [262, -9, 0.8]];
const TWIGS = [
    [[26, -8, 2.2], [40, -22, 1.6], [48, -40, 0.7]], [[66, -7, 2], [82, -24, 1.4], [104, -34, 0.6]],
    [[108, -8, 1.7], [124, -26, 1.2], [138, -46, 0.5]], [[150, -6, 1.5], [172, -20, 1], [192, -38, 0.5]],
    [[205, -11, 1.2], [222, -24, 0.8], [240, -30, 0.4]], [[40, -20, 1], [58, -28, 0.8], [70, -42, 0.4]],
    [[124, -24, 0.9], [150, -34, 0.6], [162, -46, 0.3]],
];
const LEAVES = [[48, -40, -1], [105, -34, -0.3], [138, -46, -1.3], [192, -38, -0.8], [240, -30, -0.4], [262, -9, -0.2], [70, -42, -1], [162, -46, -0.6], [90, -7, 0.6], [180, -8, 0.7]];
const BLOOMS = [[12, 0, 9], [30, -16, 8], [47, -31, 7.4], [56, -12, 7], [70, -36, 7.6], [82, -22, 8.6], [99, -31, 7], [96, -5, 7.4], [118, -18, 7.6], [133, -38, 8.4],
    [126, -4, 6], [150, -31, 7], [164, -16, 8], [187, -34, 8.2], [158, -43, 5.6], [184, -8, 7], [206, -16, 6.4], [224, -24, 7.6], [236, -9, 7.4], [256, -10, 6], [38, 0, 6]];
const BUDS = [[40, -44], [58, -26], [110, -37], [142, -50], [172, -26], [198, -42], [244, -33], [268, -10], [214, -30], [88, -14], [146, -9], [18, -14]];

function wood(i, q) {
    const p = ribbon(q);
    i.v(p, [0x8A5A44, 0x43271E]);
    i.clip(p, () => {
        for (let j = 0; j < q.length - 1; j++) {
            for (let n = 0; n < 7; n++) {
                const u = n / 7, x = q[j][0] + (q[j + 1][0] - q[j][0]) * u, y = q[j][1] + (q[j + 1][1] - q[j][1]) * u, w = q[j][2];
                i.l(x, y - w, x + 1, y + w * 0.4, 0x2A1610, 0.4, 0.6);
                i.l(x + 2, y - w * 0.7, x + 6, y - w * 0.8, 0xC79A84, 0.4, 0.5);
            }
        }
    });
}

function branch(i) {
    wood(i, LIMB);
    TWIGS.forEach(q => wood(i, q));
    for (const [x, y, a] of LEAVES) {
        for (const [rot, len] of [[a, 9], [a - 0.8, 6.6]]) {
            i.at(x, y, len / 8, () => {
                i.v('M0 0 C2 -2.6 6 -2.4 8 0 C6 1.6 2 1.6 0 0 Z', [0xA8D06A, 0x5E9A40]);
                i.l(0.4, 0, 7, -0.1, 0xE2F0B8, 0.3);
            }, {rot});
        }
    }
    BLOOMS.forEach(([x, y, z], j) => bloom(i, x, y, z, j * 0.9, j));
    for (const [x, y] of BUDS) {
        i.f(oval(x, y + 1.6, 1.3, 1.2), 0x7A2A36);
        i.v(oval(x, y, 1.9, 2.4), [0xF9A3BC, 0xDB3F70]);
    }
    for (const x of [76, 172]) {
        i.l(x, -4, x, 3, 0xC8241F, 0.5);
        i.at(x, 2.4, 1, () => {
            i.v(rect(-4, 0, 8, 11.6, 0.8), [0xE5382F, 0xA81A18]);
            i.f('M-4 0 L4 0 L0 4.4 Z', 0xC02620);
            i.s('M-4 0 L0 4.4 L4 0', 0xF2C94C, 0.4);
            i.f(oval(0, 5.6, 1.9, 1.9), 0xF7D25A);
            i.text('福', 0, 5.6, 2.6, 0xB01F1A);
            i.l(0, 11.6, 0, 15, 0xF2C94C, 0.8);
        });
    }
}

/** Tết: hai cành đào hai đầu dock, cánh hoa bay, tiện ích là bao lì xì. */
export class Tet {
    constructor(layer, {w, h, top, k}) {
        this.moves = true;
        const small = w < 480 * k, r = 22 * k;
        Object.assign(this, {w, h, top, k, r});
        layer.add_child(canvas(w, top + h, i => {
            backdrop(i, w, h, top, r, [0xFCEFE6, 0xF5D9CB], 0xC8241F, 0);
            i.clip(rect(0, top, w, h, r), () => {
                const q = 15 * k;
                for (let y = top, n = 0; y < top + h + q; y += q * 0.62, n++) {
                    for (let x = n % 2 ? q : 0; x < w + q; x += q * 2) {
                        for (let j = 1; j <= 3; j++) {
                            const z = q * j / 3, b = y + q * 0.6;
                            i.s([['M', x - z, b], ['C', x - z, b - z * 4 / 3, x + z, b - z * 4 / 3, x + z, b]], 0xD9A05A, 0.8, 0.3);
                        }
                    }
                }
            });
            i.s(rect(0.6, top + 0.6, w - 1.2, h - 1.2, r - 0.6), 0xC8241F, 1.2, 0.55);
        }));
        this._branches = (small ? [false] : [false, true]).map(() => new Sprite(layer, [-12, -56, 300, 90], (small ? 0.62 : 0.86) * k, branch));
        this._petals = Array.from({length: Math.floor(w / (50 * k))}, () => new Sprite(layer, [-7, -7, 14, 14], 0.55 * k, i => {
            i.v(LOOSE, [0xFFD3DE, 0xEE6E95]);
            i.s(LOOSE, 0xD94A78, 0.6, 0.5);
        }));
    }

    tick(t) {
        const {w, h, top, k, r} = this, n = this._n = (this._n ?? -1) + 1;
        if (n % 4 === 0)
            this._branches.forEach((b, side) => b.set(side ? w : 0, top, {flip: !!side, rot: (side ? -1 : 1) * 0.005 * Math.sin(t * 0.8)}));
        if (n % 2)
            return;
        this._petals.forEach((p, i) => {
            const u = frac(t * (0.055 + 0.04 * hash(i, 1)) + hash(i)), a = t * 1.1 + i;
            const x = (hash(i, 2) * w + u * 70 * k + 9 * k * Math.sin(t * 0.9 + i) + w) % w, y = 8 * k + u * (top + h - 12 * k);
            const seen = y < top || edgeFade(x, w, r, 40 * k) > 0.2;
            p.set(x, y, {alpha: seen ? Math.min(1, u * 6) * Math.min(1, (1 - u) * 6) : 0, rot: a, sy: 0.4 + 0.6 * Math.abs(Math.cos(a * 0.8))});
        });
    }
}
