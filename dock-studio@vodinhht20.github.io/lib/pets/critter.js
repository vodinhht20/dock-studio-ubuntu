import Cairo from 'cairo';

import {clamp, frac, oval} from '../scene/ink.js';
import {part} from './art.js';
import {BREEDS, isDog} from './breeds.js';

/** Một đơn vị SVG trong hệ toạ độ thú. */
export const UNIT = 1.62;

// Tư thế là một dãy số để chuyển mượt giữa hai tư thế bất kỳ.
const KEYS = ['drop', 'tilt', 'head', 'hx', 'hy', 'foldH', 'foldF', 'gait', 'tail', 'eye'];
const blank = () => Object.fromEntries(KEYS.map(k => [k, k === 'eye' ? 1 : 0]));
function build(k, kind) {
    const b = BREEDS[kind], p = blank(), rab = kind === 'rabbit', duck = kind === 'duck', capy = kind === 'capy', down = b.ground - b.belly + 0.1;
    if (k === 'walk') {
        p.gait = 1;
    } else if (k === 'run') {
        Object.assign(p, {gait: 1.6, head: 0.05, tail: 0.22});
    } else if (k === 'sit') {
        if (duck)
            p.drop = 3.2;
        else if (rab)
            Object.assign(p, {tilt: 0.12, head: 0.06});
        else
            Object.assign(p, {tilt: capy ? 0.3 : kind === 'corgi' ? 0.4 : 0.5, drop: down * (capy ? 0.8 : 0.86), foldH: 1, hx: capy ? 0.6 : 1.2, hy: 0.4, tail: 0.3});
    } else if (k === 'lie' || k === 'sleep') {
        const nap = k === 'sleep';
        if (duck)
            Object.assign(p, {drop: 3.2}, nap ? {eye: 0, hy: 5.6, hx: 2} : {});
        else
            Object.assign(p, {drop: rab ? 3.6 : down, foldH: 1, foldF: 1, tail: 0.34, hy: rab ? -0.6 : 0},
                nap ? {eye: 0, hy: rab ? 2.6 : capy ? 2.2 : Math.max(1, b.ground - (b.neck[1] + 3.2) - down), hx: rab ? 0 : 0.4, head: -0.05} : {});
    } else if (k === 'eat') {
        Object.assign(p, duck ? {tilt: -0.42, head: -0.5, hy: 2, eye: 0.7}
            : {tilt: rab ? -0.08 : capy ? -0.1 : -0.24, head: rab ? -0.3 : -0.42, hy: rab ? 3.4 : capy ? 3 : 3.6, hx: -0.6, eye: 0.7});
    } else if (k === 'happy') {
        Object.assign(p, {eye: -1, head: 0.14, tilt: rab || duck ? 0.06 : 0.05});
    }
    return p;
}
const poses = new Map();
export function pose(k, kind) {
    const key = `${k} ${kind}`;
    if (!poses.has(key))
        poses.set(key, build(k, kind));
    return poses.get(key);
}
export function ease(p, target, f) {
    for (const k of KEYS)
        p[k] += (target[k] - p[k]) * f;
}

/** Đã gần tới tư thế đích tới mức mắt không phân biệt được. */
export const settled = (p, target) => KEYS.every(k => Math.abs(p[k] - target[k]) < 0.03);

/** Chu kỳ thở và vẫy đuôi, giây. Mọi nhịp đều là bội của nó để vẽ sẵn thành vòng lặp kín. */
export const CYCLE = 3.3;
const W = 2 * Math.PI / CYCLE;

/** Vẽ một con thú, gốc toạ độ ở mặt đất giữa thân, mặt hướng sang phải. */
export function critter(i, o) {
    const {kind, dir, res, pose: p, t, phase, look = 0, mouth = 0, wag = 0.3, young = 0, shadow = true, twitch = 0} = o;
    const c = i.c, b = BREEDS[kind], rab = kind === 'rabbit', duck = kind === 'duck', capy = kind === 'capy', dog = isDog(kind);
    const asleep = p.eye < 0.14 && p.eye > -0.4, on = Math.min(1, p.gait), {sin, cos, PI, abs} = Math;

    const put = name => {
        const q = part(dir, kind, name, res);
        if (!q)
            return;
        c.save();
        c.translate(q.x, q.y);
        c.scale(1 / q.res, 1 / q.res);
        c.setSourceSurface(q.s, 0, 0);
        c.getSource().setFilter?.(Cairo.Filter.BILINEAR);
        c.paint();
        c.restore();
    };
    const within = f => {
        c.save();
        try {
            f();
        } finally {
            c.restore();
        }
    };
    const turn = ([x, y], a, f) => within(() => {
        c.translate(x, y);
        c.rotate(a);
        c.translate(-x, -y);
        f();
    });

    if (shadow) {
        const r = b.L * 0.5 + 9;
        i.at(1, 0.2, 1, () => {
            const g = new Cairo.RadialGradient(0, 0, r * 0.25, 0, 0, r);
            g.addColorStopRGBA(0, 0, 0, 0, 0.3);
            g.addColorStopRGBA(1, 0, 0, 0, 0);
            c.setSource(g);
            c.arc(0, 0, r, 0, 2 * PI);
            c.fill();
        }, {zy: 2.4 / r});
    }
    c.save();
    c.rectangle(-200, -200, 400, 200.6);
    c.clip();
    c.scale(-UNIT, UNIT);
    c.translate(-16.4, -b.ground);

    const breath = (asleep ? 0.028 : 0.012) * sin(t * W);
    let bob = -0.42 * abs(sin(phase * 2 * PI)) * on, rock = 0.018 * sin(phase * 4 * PI) * on;
    if (rab) {
        const u = frac(phase), a = u > 0.42 ? (u - 0.42) / 0.58 : 0;
        bob = (a > 0 ? -5.4 * sin(a * PI) : 0.5 * sin(u / 0.42 * PI)) * on;
        rock = a > 0 ? 0.2 * cos(a * PI) * on : 0;
    }
    if (duck) {
        rock = 0.09 * sin(phase * 2 * PI) * on;
        bob = -0.3 * abs(cos(phase * 2 * PI)) * on;
    }
    const hip = rab ? [20, 26] : b.hind, y = p.drop + bob + (duck ? -3.4 : 0), a = p.tilt + rock, ca = cos(a), sa = sin(a);
    const B = ([px, py]) => {
        const dx = px - hip[0], dy = py - hip[1];
        return [hip[0] + dx * ca - dy * sa, hip[1] + dx * sa + dy * ca + y];
    };
    const torso = f => within(() => {
        c.translate(hip[0], hip[1] + y);
        c.rotate(a);
        c.translate(-hip[0], -hip[1]);
        f();
    });

    const leg = (n, top, name, show = true) => {
        if (!show)
            return;
        const front = n % 2 === 0, run = clamp((p.gait - 1) / 0.6, 0, 1);
        let fx = (front ? b.front[0] : b.hind[0]) + (n < 2 ? front ? b.far : -b.far : 0), fy = b.ground - (n < 2 ? 0.45 : 0);
        if (front)
            fx += (top[0] - fx) * Math.min(1, abs(p.tilt) * 2.4);
        if (on > 0.01) {
            const walk = [0.5, 0.75, 0, 0.25][n], trot = [0.5, 0, 0, 0.5][n], u = frac(phase + walk + (trot - walk) * run), st = 0.62 - 0.14 * run, A = b.step / UNIT * (1 + 0.45 * run);
            if (u < st) {
                fx -= A * (0.5 - u / st) * on;
            } else {
                const q = (u - st) / (1 - st), e = q * q * (3 - 2 * q);
                fx -= A * (e - 0.5) * on;
                fy -= (b.leg * 0.2 + 1.1 * run) * sin(q * PI) * on;
            }
        }
        const dx = fx - top[0], dy = fy - top[1], l = Math.max(1, Math.hypot(dx, dy));
        within(() => {
            c.translate(...top);
            c.rotate(Math.atan2(dy, dx) - PI / 2);
            c.scale(1, l / b.leg);
            c.translate(-16, -4);
            c.scale(1, b.leg / b.legLen);
            c.translate(0, 4 * (b.legLen / b.leg - 1));
            put(name);
        });
    };
    const feet = far => {
        const u = frac(phase + (far ? 0.5 : 0)), sw = u > 0.6 ? sin((u - 0.6) / 0.4 * PI) : 0, x = far ? 14 : 17.4, top = B([x, 27]), col = far ? 0xD9791E : 0xF79A2E;
        const fx = x - (u < 0.6 ? 2 - 4 * u / 0.6 : -2 + 4 * (u - 0.6) / 0.4) * on, fy = b.ground - (far ? 0.4 : 0) - 1.6 * sw * on;
        i.l(...top, fx, fy - 0.7, col, 1.3);
        i.at(fx, fy, 1, () => i.f('M0.8 0 L0.5 -1.1 C-1 -1.5 -3 -1 -3.6 -0.3 C-3.7 0 -3.4 0 -3 0 Z', col));
    };
    const face = () => {
        const n = B(b.neck), s = b.big * (1 + 0.1 * young), tw = q => twitch * (q ? 0.2 : 0.12);
        const ear = name => within(() => {
            const z = kind === 'phuquoc' ? 0.8 : 0.9;
            c.translate(11.4, 8.4);
            c.scale(z, z);
            c.translate(-11.4, -8.4);
            put(name);
        });
        within(() => {
            c.translate(n[0] + p.hx, n[1] + p.hy);
            c.rotate(p.head + look * 0.8 + (duck ? p.tilt : 0));
            c.scale(s, s);
            c.translate(-b.neck[0], -b.neck[1]);
            if (dog) {
                turn([9, 7], -0.5 - tw(1), () => {
                    c.translate(-2.4, 1);
                    ear('earshade');
                });
            } else if (capy) {
                turn([12, 8], -tw(1), () => {
                    c.translate(-4.6, 0.3);
                    put('ear');
                });
            } else if (rab) {
                turn([9, 9], tw(1) + 0.05 * sin(t * W) + (asleep ? 0.3 : 0), () => put('earfar'));
            } else if (!duck) {
                turn([6, 9], -tw(1), () => put('earfar'));
            }
            put('head');
            if (dog) {
                turn([11.4, 8], tw(0), () => ear('ear'));
            } else if (capy) {
                put('ear');
                put('orange');
            }
            const e = p.eye, [rx, ry] = b.er;
            i.at(...b.eye, 1, () => {
                if (e < 0.14) {
                    const up = e < -0.3, w = Math.max(0.95, rx * 1.25), y0 = up ? 0.45 : -0.1;
                    i.s(`M${-w} ${y0} Q0 ${up ? -1.5 : 1.2} ${w} ${y0}`, 0x2E1E2B, 0.55);
                } else {
                    const h = ry * Math.min(1, e);
                    i.f(oval(0, 0, rx, h), 0x2E1E2B);
                    i.f(oval(-0.26, -h * 0.4, rx * 0.36, rx * 0.36 * Math.min(1, e)), 0xFFFFFF);
                    i.f(oval(0.26, h * 0.42, rx * 0.18, rx * 0.18), 0xFFFFFF, 0.7);
                }
            });
            if (duck)
                return;
            i.f(oval(...b.blush, 1.25, 0.72), 0xF4736E, capy || kind === 'phuquoc' ? 0.42 : 0.36);
            i.at(...b.mouth, 1, () => {
                if (mouth > 0.1) {
                    i.f('M-1 -0.2 C0 0.3 1.4 0.3 2.4 -0.4 C2.4 1.5 1.4 2.3 0.4 2.2 C-0.6 2.1 -1.1 1.1 -1 -0.2 Z', 0x7C2A3A);
                    i.f(oval(0.5, 1.5, 0.85, 0.55), 0xF58A98);
                } else {
                    i.s('M-1 0 C-0.4 0.9 0.8 1 1.9 0', 0x5A2E33, 0.42, 0.85);
                }
            });
        });
    };

    if (duck) {
        feet(true);
    } else if (!rab) {
        leg(0, B([b.front[0] + b.far, b.front[1]]), 'legfar', p.foldF < 0.5);
        leg(1, B([b.hind[0] - b.far, b.hind[1]]), 'legfar', p.foldH < 0.5);
    }
    const sway = wag * (dog ? 0.34 * sin(t * W * 6) : 0.26 * sin(t * W));
    const tail = () => torso(() => turn(b.tail, p.tail + sway, () => put('tail')));
    if (!rab && !duck && !capy)
        tail();
    if (duck)
        face();
    torso(() => {
        c.translate(0, b.belly);
        c.scale(1, 1 + breath);
        c.translate(0, -b.belly);
        put('body');
    });
    if (rab)
        tail();
    if (duck) {
        feet(false);
    } else {
        if (!rab) {
            const f = B(b.front), h = B(b.hind);
            if (p.foldF > 0.5) {
                within(() => {
                    c.translate(f[0] - 15.4, b.ground - 29.8);
                    put('paw');
                });
            } else {
                leg(2, f, 'leg');
            }
            if (p.foldH > 0.5) {
                const s = kind === 'corgi' ? 0.86 : 0.92;
                within(() => {
                    c.translate(h[0] - 0.4, b.ground);
                    c.scale(s, s * (1 + breath));
                    c.translate(-21.4, -29.8);
                    put('haunch');
                });
            } else {
                leg(3, h, 'leg');
            }
        }
        face();
    }
    c.restore();
}
