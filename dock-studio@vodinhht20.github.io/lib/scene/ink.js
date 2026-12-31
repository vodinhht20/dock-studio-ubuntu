import Cairo from 'cairo';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import PangoCairo from 'gi://PangoCairo';
import St from 'gi://St';

const TAU = Math.PI * 2;

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const frac = x => x - Math.floor(x);
export const dir = a => [Math.cos(a), -Math.sin(a)];

/** Số giả ngẫu nhiên cố định theo hai chỉ số, để hình vẽ ra lần nào cũng như nhau. */
export function hash(i, s = 0) {
    let z = Math.imul(i | 0, 0x9E3779B1) ^ Math.imul(s | 0, 0x85EBCA77) ^ 0x2545F491;
    z = Math.imul(z ^ (z >>> 15), 0x2C1B3C6D);
    z = Math.imul(z ^ (z >>> 12), 0x297A2D39);
    return ((z ^ (z >>> 15)) >>> 0) / 4294967296;
}

/** Đường nét là danh sách lệnh: ['M',x,y] ['L',x,y] ['C',…] ['E',cx,cy,rx,ry] ['R',x,y,w,h,r] ['Z']. */
const svgCache = new Map();
export function svg(s) {
    let out = svgCache.get(s);
    if (out)
        return out;
    out = [];
    let cur = [0, 0];
    for (const m of s.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
        const n = (m[2].match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []).map(Number);
        const step = {M: 2, L: 2, Q: 4, C: 6, Z: 0}[m[1]];
        if (!step) {
            out.push(['Z']);
            continue;
        }
        for (let i = 0; i + step <= n.length; i += step) {
            const a = n.slice(i, i + step);
            if (m[1] === 'Q')
                out.push(quad(cur, [a[0], a[1]], [a[2], a[3]]));
            else
                out.push([m[1] === 'M' && i > 0 ? 'L' : m[1], ...a]);
            cur = a.slice(-2);
        }
    }
    if (svgCache.size > 600)
        svgCache.clear();
    svgCache.set(s, out);
    return out;
}

export function quad(a, c, b) {
    return ['C', a[0] + (c[0] - a[0]) * 2 / 3, a[1] + (c[1] - a[1]) * 2 / 3,
        b[0] + (c[0] - b[0]) * 2 / 3, b[1] + (c[1] - b[1]) * 2 / 3, b[0], b[1]];
}
export const oval = (cx, cy, rx, ry) => [['E', cx, cy, rx, ry]];
export const rect = (x, y, w, h, r = 0) => [['R', x, y, w, h, r]];
export const poly = (pts, close = true) => {
    const p = pts.map((q, i) => [i ? 'L' : 'M', q[0], q[1]]);
    if (close)
        p.push(['Z']);
    return p;
};
export function smooth(q, closed = true) {
    const n = q.length;
    const at = i => closed ? q[(i + n) % n] : q[clamp(i, 0, n - 1)];
    const p = [['M', ...q[0]]];
    for (let i = 0; i < (closed ? n : n - 1); i++) {
        const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
        p.push(['C', b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6,
            c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]]);
    }
    if (closed)
        p.push(['Z']);
    return p;
}
/** Dải thuôn, mỗi điểm là [x, y, nửa bề rộng]. */
export function ribbon(q, cap = 0.85) {
    const n = q.length, l = [], r = [];
    for (let i = 0; i < n; i++) {
        const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)];
        const tx = b[0] - a[0], ty = b[1] - a[1], m = Math.max(0.001, Math.hypot(tx, ty));
        l.push([q[i][0] - ty / m * q[i][2], q[i][1] + tx / m * q[i][2]]);
        r.push([q[i][0] + ty / m * q[i][2], q[i][1] - tx / m * q[i][2]]);
    }
    const tip = (e, o) => {
        const dx = e[0] - o[0], dy = e[1] - o[1], u = cap * e[2] / Math.max(0.001, Math.hypot(dx, dy));
        return [e[0] + dx * u, e[1] + dy * u];
    };
    return smooth([tip(q[0], q[1]), ...l, tip(q[n - 1], q[n - 2]), ...r.reverse()]);
}
export function star(x, y, r) {
    return poly(Array.from({length: 10}, (_, j) => {
        const a = j * Math.PI / 5 - Math.PI / 2, d = j % 2 ? r * 0.4 : r;
        return [x + Math.cos(a) * d, y + Math.sin(a) * d];
    }));
}

const rgb = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];

export class Ink {
    constructor(cr) {
        this.c = cr;
        cr.setLineCap(Cairo.LineCap.ROUND);
        cr.setLineJoin(Cairo.LineJoin.ROUND);
    }

    trace(p) {
        const c = this.c;
        c.newPath();
        for (const q of typeof p === 'string' ? svg(p) : p) {
            switch (q[0]) {
            case 'M': c.moveTo(q[1], q[2]); break;
            case 'L': c.lineTo(q[1], q[2]); break;
            case 'C': c.curveTo(q[1], q[2], q[3], q[4], q[5], q[6]); break;
            case 'Z': c.closePath(); break;
            case 'E':
                if (q[3] <= 0 || q[4] <= 0)
                    break;
                c.save();
                c.translate(q[1], q[2]);
                c.scale(q[3], q[4]);
                c.newSubPath();
                c.arc(0, 0, 1, 0, TAU);
                c.restore();
                break;
            case 'R': {
                const [, x, y, w, h] = q, r = Math.min(q[5], w / 2, h / 2);
                if (r <= 0) {
                    c.rectangle(x, y, w, h);
                } else {
                    c.newSubPath();
                    c.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
                    c.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
                    c.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
                    c.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
                    c.closePath();
                }
                break;
            }
            }
        }
    }

    f(p, h, a = 1) {
        this.trace(p);
        this.c.setSourceRGBA(...rgb(h), a);
        this.c.fill();
    }

    s(p, h, w, a = 1) {
        this.trace(p);
        this.c.setSourceRGBA(...rgb(h), a);
        this.c.setLineWidth(w);
        this.c.stroke();
    }

    l(x, y, x2, y2, h, w, a = 1) {
        this.s([['M', x, y], ['L', x2, y2]], h, w, a);
    }

    clip(p, fn) {
        this.c.save();
        this.trace(p);
        this.c.clip();
        fn();
        this.c.restore();
    }

    at(x, y, z, fn, {zy = z, rot = 0} = {}) {
        this.c.save();
        this.c.translate(x, y);
        if (rot)
            this.c.rotate(rot);
        this.c.scale(z, zy);
        fn();
        this.c.restore();
    }

    /** Chuyển màu dọc (hoặc ngang) theo khung của hình. */
    v(p, cs, {alpha = null, across = false} = {}) {
        this.trace(p);
        const [x1, y1, x2, y2] = this.c.pathExtents();
        const g = across ? new Cairo.LinearGradient(x1, 0, x2, 0) : new Cairo.LinearGradient(0, y1, 0, y2);
        cs.forEach((h, i) => g.addColorStopRGBA(cs.length > 1 ? i / (cs.length - 1) : 0, ...rgb(h), alpha?.[i] ?? 1));
        this.c.setSource(g);
        this.c.fill();
    }

    glow(x, y, r, h, a) {
        const g = new Cairo.RadialGradient(x, y, 0, x, y, r);
        g.addColorStopRGBA(0, ...rgb(h), a);
        g.addColorStopRGBA(1, ...rgb(h), 0);
        this.trace(oval(x, y, r, r));
        this.c.setSource(g);
        this.c.fill();
    }

    text(t, x, y, size, h, weight = Pango.Weight.BOLD) {
        const lay = PangoCairo.create_layout(this.c), d = new Pango.FontDescription();
        d.set_family('Ubuntu Sans, Cantarell, sans-serif');
        d.set_weight(weight);
        d.set_absolute_size(size * Pango.SCALE);
        lay.set_font_description(d);
        lay.set_text(t, -1);
        const [w, hh] = lay.get_size();
        this.c.setSourceRGBA(...rgb(h), 1);
        this.c.moveTo(x - w / Pango.SCALE / 2, y - hh / Pango.SCALE / 2);
        PangoCairo.show_layout(this.c, lay);
    }
}

/** Vùng vẽ giữ lại kết quả thành ảnh; chỉ vẽ lại khi gọi queue_repaint(). */
export function canvas(w, h, paint) {
    const a = new St.DrawingArea({width: Math.ceil(w), height: Math.ceil(h), reactive: false});
    let failed = false;
    a.connect('repaint', () => {
        const cr = a.get_context();
        try {
            if (!failed)
                paint(new Ink(cr), a);
        } catch (e) {
            failed = true;
            logError(e, 'Dock Studio [canvas]');
        } finally {
            // GJS không tự trả ngữ cảnh Cairo, bỏ dòng này là rò bộ nhớ mỗi lần vẽ.
            cr.$dispose();
        }
    });
    return a;
}

/**
 * Dải khung hình vẽ sẵn trên một tấm ảnh; đổi khung là trượt tấm ảnh sau ô cắt.
 * Mỗi khung một actor thì GNOME phải duyệt hết ở mọi lượt vẽ, còn hide/show thì bắt nó sắp lại bố cục.
 */
export class Strip {
    constructor(parent, w, h, frames, paint) {
        const W = Math.ceil(w), H = Math.ceil(h);
        this._w = W;
        this._at = 0;
        this.sheet = canvas(W * frames, H, i => {
            for (let n = 0; n < frames; n++) {
                i.c.save();
                i.c.rectangle(n * W, 0, W, H);
                i.c.clip();
                i.c.translate(n * W, 0);
                paint(i, n);
                i.c.restore();
            }
        });
        this.actor = this.sheet;
        if (frames > 1) {
            this.actor = new St.Widget({width: W, height: H, clip_to_allocation: true});
            this.actor.add_child(this.sheet);
        }
        parent.add_child(this.actor);
    }

    frame(n) {
        if (n !== this._at) {
            this._at = n;
            this.sheet.translation_x = -n * this._w;
        }
    }
}

/** Mảnh hình vẽ một lần rồi chỉ dời, lật, xoay. Gốc (0, 0) của `frame` là điểm neo. */
export class Sprite {
    constructor(parent, frame, z, paint, frames = 1) {
        const [x, y, w, h] = frame;
        this._strip = new Strip(parent, w * z, h * z, frames, (i, n) => {
            i.c.scale(z, z);
            i.c.translate(-x, -y);
            paint(i, n);
        });
        const a = this.actor = this._strip.actor;
        a.set_position(x * z, y * z);
        a.set_pivot_point(-x / w, -y / h);
        this._sx = this._sy = 1;
        this._rot = 0;
        this._alpha = 255;
    }

    set(x, y, {flip = false, alpha = 1, rot = 0, sx = 1, sy = 1, frame = 0} = {}) {
        const a = this.actor, o = clamp(Math.round(alpha * 255), 0, 255), fx = flip ? -sx : sx;
        if (o !== this._alpha) {
            this._alpha = o;
            a.opacity = o;
        }
        if (o === 0)
            return;
        a.set_translation(x, y, 0);
        if (fx !== this._sx || sy !== this._sy) {
            this._sx = fx;
            this._sy = sy;
            a.set_scale(fx, sy);
        }
        if (rot !== this._rot) {
            this._rot = rot;
            a.rotation_angle_z = rot * 180 / Math.PI;
        }
        this._strip.frame(frame);
    }

    get shown() {
        return this._alpha > 0;
    }

    hide() {
        if (this._alpha) {
            this._alpha = 0;
            this.actor.opacity = 0;
        }
    }
}

export const monotonic = () => GLib.get_monotonic_time() / 1e6;
