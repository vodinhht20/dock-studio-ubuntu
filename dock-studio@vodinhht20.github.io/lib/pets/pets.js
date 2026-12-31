import Clutter from 'gi://Clutter';
import St from 'gi://St';

import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {Scope} from '../safety.js';
import {Sprite, Strip, canvas, clamp} from '../scene/ink.js';
import {button, meter, row, text} from '../widgets/tile.js';
import {bubble, food, heart, purge, zed} from './art.js';
import {BREEDS, KINDS, readPets} from './breeds.js';
import {CYCLE, UNIT, critter, ease, pose, settled} from './critter.js';

const FRAME = [-40, -66, 80, 72];
const SAVE_S = 300;
const rand = (a, b) => a + Math.random() * (b - a);
const now = () => Date.now() / 1000;
const approach = (dt, rate) => 1 - Math.exp(-dt * rate);

const STEADY = new Set(['stand', 'walk', 'run', 'sit', 'lie', 'sleep']), STEPS = 16, BEATS = 18;
const LOOKS = [-0.1, 0, 0.1];

/** Các dải ảnh vẽ sẵn của một con thú, mỗi tư thế một dải, chỉ vẽ khi dùng tới lần đầu. */
class Book {
    constructor(parent, w, h, paint) {
        this._live = canvas(w, h, i => this._state && paint(i, this._state));
        this._live.opacity = 0;
        parent.add_child(this._live);
        this._strips = new Map();
        for (const stance of STEADY) {
            const going = stance === 'walk' || stance === 'run', n = going ? STEPS : BEATS;
            (going || stance === 'sleep' ? [0] : LOOKS).forEach((look, q) => {
                const s = new Strip(parent, w, h, n, (i, f) => paint(i, {stance, look, t: f / n * CYCLE, phase: going ? f / n : 0, wag: 0.32}));
                s.actor.opacity = 0;
                this._strips.set(`${stance}${q}`, s);
            });
        }
    }

    _turn(actor) {
        if (this._now === actor)
            return;
        if (this._now)
            this._now.opacity = 0;
        actor.opacity = 255;
        this._now = actor;
    }

    show(stance, look, u) {
        const going = stance === 'walk' || stance === 'run', q = going || stance === 'sleep' ? 0 : look < -0.05 ? 0 : look > 0.05 ? 2 : 1;
        const s = this._strips.get(`${stance}${q}`);
        s.frame(Math.floor(u * (going ? STEPS : BEATS)));
        this._turn(s.actor);
    }

    live(state) {
        this._state = state;
        this._live.queue_repaint();
        this._turn(this._live);
    }
}

/** Chỉ số của thú: no bụng, vui, khoẻ và độ thân thiết. Thú không bao giờ chết. */
class Care {
    constructor(o = {}) {
        const n = (v, d) => Number.isFinite(v) ? clamp(v, 0, 100) : d;
        this.food = n(o.food, 70);
        this.joy = n(o.joy, 70);
        this.rest = n(o.rest, 80);
        this.bond = Number.isFinite(o.bond) ? Math.max(0, o.bond) : 0;
        this.born = Number.isFinite(o.born) ? o.born : now();
        // Lúc dock không chạy coi như thú ngủ một nửa thời gian, và không bao giờ kiệt sức.
        const away = clamp(now() - (Number.isFinite(o.seen) ? o.seen : now()), 0, 172800);
        if (away > 90) {
            this.pass(away / 2, false);
            this.pass(away / 2, true);
            this.food = Math.max(15, this.food);
        }
    }

    get growth() {
        return Math.min(1, this.bond / 60);
    }

    get stage() {
        return this.growth < 0.35 ? 'còn nhỏ' : this.growth < 1 ? 'đang lớn' : 'trưởng thành';
    }

    get days() {
        return Math.max(1, Math.floor((now() - this.born) / 86400) + 1);
    }

    pass(s, asleep) {
        this.food = clamp(this.food - s / 360, 5, 100);
        this.joy = clamp(this.joy - s / 480, 5, 100);
        this.rest = clamp(this.rest + (asleep ? s / 24 : -s / 420), 5, 100);
    }

    add({food: f = 0, joy = 0, bond = 0}) {
        this.food = Math.min(100, this.food + f);
        this.joy = Math.min(100, this.joy + joy);
        this.bond += bond;
    }
}

class Pet {
    constructor(data, care) {
        Object.assign(this, data);
        this.care = care;
        Object.assign(this, {x: NaN, y: 0, vy: 0, v: 0, goal: 0, face: 1, turn: 1, turned: 0, act: 'idle', left: 2, manner: 0});
        Object.assign(this, {t: rand(0, 60), phase: 0, look: 0, blink: 3, wag: 0.3, sq: 0, sqv: 0, roll: 0, eaten: 0, hearts: 9, stance: 'stand'});
        this.pose = {...pose('stand', data.kind)};
    }

    get breed() {
        return BREEDS[this.kind];
    }

    set(act, left) {
        this.act = act;
        this.left = left;
    }

    aim(d, wait) {
        if (d !== this.turn && this.t - this.turned > wait) {
            this.turn = d;
            this.turned = this.t;
        }
    }

    /** Đang chạy, nhảy hay ăn, cần nhịp vẽ dày hơn. */
    get lively() {
        return ['run', 'happy', 'eat'].includes(this.act) || this.y > 0;
    }

    get mood() {
        const c = this.care;
        return {sleep: 'Đang ngủ', eat: 'Đang ăn', happy: 'Thích lắm'}[this.act] ??
            (c.food < 28 ? 'Đói bụng' : c.rest < 22 ? 'Buồn ngủ' : c.joy < 28 ? 'Muốn được chơi' : c.joy > 72 ? 'Vui vẻ' : 'Bình thường');
    }
}

/** Đàn thú trên dock của màn hình chính. */
export class Herd {
    constructor(ctx, onTrip) {
        this.ctx = ctx;
        this.scope = new Scope('pets', onTrip, 4);
        this.pets = [];
        this._acc = 0;
        this.sync();
        const s = ctx.settings;
        this.scope.connect(s, 'changed::pets', () => this.sync());
        for (const k of ['pet-size', 'pets-hidden'])
            this.scope.connect(s, `changed::${k}`, () => this._stage());
        this.scope.everySeconds(SAVE_S, () => this.save());
    }

    get hidden() {
        return this.ctx.settings.get_boolean('pets-hidden');
    }

    get active() {
        return !this.hidden && this.pets.length > 0 && !!this.dock;
    }

    get lively() {
        return this.active && this.pets.some(p => p.lively);
    }

    _saved() {
        try {
            const o = JSON.parse(this.ctx.settings.get_string('pet-state'));
            return o && typeof o === 'object' ? o : {};
        } catch {
            return {};
        }
    }

    sync() {
        const saved = this._saved();
        this.pets = readPets(this.ctx.settings).map(d => {
            const p = this.pets.find(q => q.id === d.id && q.kind === d.kind);
            if (p) {
                p.name = d.name;
                return p;
            }
            return new Pet(d, new Care(saved[d.id]));
        });
        this._stage();
    }

    save() {
        const o = {};
        for (const {id, care: c} of this.pets)
            o[id] = {food: Math.round(c.food), joy: Math.round(c.joy), rest: Math.round(c.rest), bond: c.bond, born: Math.round(c.born), seen: Math.round(now())};
        this.ctx.settings.set_string('pet-state', JSON.stringify(o));
    }

    attach(dock) {
        this.dock = dock;
        this._stage();
    }

    detach(dock) {
        if (this.dock === dock) {
            this.dock = null;
            this._menu = null;
            this.pets.forEach(p => {
                p.view = null;
            });
        }
    }

    scale(p) {
        return p.breed.size * 0.95 * this.dock.k * this.ctx.settings.get_double('pet-size') * (0.7 + 0.3 * p.care.growth);
    }

    /** Dựng lại hình của cả đàn: đổi cỡ, đổi giao diện, thêm bớt thú. */
    _stage() {
        const d = this.dock;
        if (!d)
            return;
        this._menu?.destroy();
        this._menu = null;
        d.petLayer.destroy_all_children();
        this.pets.forEach(p => {
            p.view = null;
        });
        if (this.hidden) {
            this.ctx.wake();
            return;
        }
        const k = d.k;
        this.lo = 34 * k;
        this.hi = Math.max(this.lo + 10, d.barW - 34 * k);
        this.floor = d.head - d.look.lift * k + 1;
        const art = `${this.ctx.extension.path}/assets/pets`;
        for (const p of this.pets) {
            const z = this.scale(p), small = z * 0.9, [fx, fy, fw, fh] = FRAME;
            const v = p.view = {z, growth: p.care.growth};
            const res = Math.max(1.5, z * UNIT * 1.5);
            v.body = new St.Widget({width: Math.ceil(fw * z), height: Math.ceil(fh * z), x: fx * z, y: fy * z});
            v.body.set_pivot_point(-fx / fw, -fy / fh);
            v.book = new Book(v.body, fw * z, fh * z, (i, o) => {
                i.c.scale(z, z);
                i.c.translate(-fx, -fy);
                critter(i, {kind: p.kind, dir: art, res, young: 1 - v.growth, ...o, pose: o.pose ?? pose(o.stance, p.kind)});
            });
            d.petLayer.add_child(v.body);
            v.food = new Sprite(d.petLayer, [-16, -16, 34, 20], z, (i, n) => food(i, p.kind, 1 - n / 8), 8);
            v.hearts = [0, 1, 2, 3].map(() => new Sprite(d.petLayer, [-10, -10, 20, 18], small, heart));
            v.zeds = [0, 1, 2].map(() => new Sprite(d.petLayer, [-6, -7, 12, 14], small, zed));
            v.bubble = new Sprite(d.petLayer, [-17, -13, 34, 30], z * 0.72, i => bubble(i, p.kind));
            for (const s of [v.food, ...v.hearts, ...v.zeds, v.bubble])
                s.hide();
            v.hit = new St.Button({width: Math.round(50 * z), height: Math.round(46 * z), button_mask: St.ButtonMask.ONE, track_hover: true, accessible_name: p.name});
            v.hit.set_position(-25 * z, -46 * z);
            const g = f => this.scope.guard(f);
            v.hit.connect('clicked', g(() => this.stroke(p)));
            v.hit.connect('notify::hover', g(() => d.hold('pet', v.hit.hover)));
            v.hit.connect('button-press-event', (_a, e) => {
                if (e.get_button() !== Clutter.BUTTON_SECONDARY)
                    return Clutter.EVENT_PROPAGATE;
                g(() => this.panel(p))();
                return Clutter.EVENT_STOP;
            });
            d.petLayer.add_child(v.hit);
            if (!Number.isFinite(p.x))
                p.x = this._spot(p);
            p.x = clamp(p.x, this.lo, this.hi);
            this._show(p);
            this._draw(p);
        }
        this.ctx.wake();
    }

    // Chăm sóc

    stroke(p) {
        p.care.add({joy: 9, bond: 1});
        p.hearts = 0;
        if (p.act !== 'eat') {
            p.manner = (p.manner + 1) % 3;
            if (p.manner === 2 && p.kind !== 'capy' && p.kind !== 'duck' && this.ctx.moving)
                p.roll = 0.001;
            p.set('happy', 2);
        }
        this._freshen(p);
        this.ctx.wake();
    }

    feed(p) {
        if (p.act === 'eat')
            return;
        const r = 40 * p.view.z;
        if (p.x + p.turn * r > this.hi || p.x + p.turn * r < this.lo)
            p.turn = -p.turn;
        p.eaten = 0;
        p.care.add({food: 45, bond: 2});
        p.set('eat', 5);
        this._freshen(p);
    }

    nap(p) {
        p.set(...p.act === 'sleep' ? ['sit', 3] : ['sleep', 900]);
    }

    /** Thú lớn thêm thấy rõ thì vẽ lại theo cỡ mới. */
    _freshen(p) {
        if (p.view && p.care.growth - p.view.growth > 0.12)
            this.scope.idle(() => this._stage());
    }

    panel(p) {
        this._menu?.destroy();
        const menu = this._menu = new PopupMenu.PopupMenu(p.view.hit, 0.5, St.Side.BOTTOM), c = p.care, close = f => this.scope.guard(() => {
            menu.close();
            f();
        });
        const box = new St.BoxLayout({vertical: true, style_class: 'ds-panel-box'});
        box.add_child(row({style: 'spacing:12px;'}, text('font-size:13pt;font-weight:700;', p.name, {x_expand: true}), text('opacity:0.8;', p.mood)));
        box.add_child(text('opacity:0.8;', `${KINDS[p.kind].title}, ${c.stage}, ngày thứ ${c.days}`));
        for (const [name, v, col] of [['No bụng', c.food, '#e08a3c'], ['Vui vẻ', c.joy, '#e4577a'], ['Khoẻ khoắn', c.rest, '#4c9bd6']]) {
            const m = meter(170, 8, col, 'rgba(128,128,128,0.3)');
            m.set(v / 100);
            box.add_child(row({style: 'spacing:10px;padding-top:8px;'}, text('width:88px;', name), m));
        }
        const chips = [['Cho ăn', () => this.feed(p)], ['Vuốt ve', () => this.stroke(p)], [p.act === 'sleep' ? 'Gọi dậy' : 'Cho ngủ', () => this.nap(p)]];
        box.add_child(row({style: 'spacing:6px;padding-top:10px;'}, ...chips.map(([l, f]) => button(l, close(f)))));
        menu.box.add_child(box);
        this.dock.adoptMenu(menu);
        if (p.act !== 'sleep' && p.act !== 'eat')
            p.set('sit', 900);
        menu.connect('open-state-changed', this.scope.guard((_m, open) => {
            if (!open && p.act === 'sit')
                p.left = 1;
        }));
        menu.open(true);
    }

    // Mỗi khung hình

    _spot(p) {
        const others = this.pets.filter(q => q !== p && Number.isFinite(q.x)).map(q => q.act === 'walk' || q.act === 'run' ? q.goal : q.x);
        const score = x => Math.min(160, ...others.map(o => Math.abs(o - x))) + Math.min(120, Math.abs(x - (Number.isFinite(p.x) ? p.x : x))) * 0.5;
        return Array.from({length: 8}, () => rand(this.lo + 4, Math.max(this.lo + 5, this.hi - 4))).reduce((a, b) => score(b) > score(a) ? b : a);
    }

    tick(dt) {
        if (!this.active)
            return;
        this._acc += dt;
        if (this._acc > 30) {
            for (const p of this.pets)
                p.care.pass(this._acc, p.act === 'sleep');
            this._acc = 0;
        }
        const total = Math.min(dt, 0.1), mouse = this.dock.pointer;
        this._still = !this.ctx.moving;
        for (const p of this.pets) {
            // Cú nhảy và độ nhún cần bước tính nhỏ, đi đứng thì không.
            const n = p.y > 0 || p.vy > 0 || p.act === 'happy' || Math.abs(p.sq) > 0.002 || Math.abs(p.sqv) > 0.02 ? Math.max(1, Math.ceil(total / 0.02)) : 1;
            for (let j = 0; j < n; j++)
                this._step(p, total / n, mouse);
            this._show(p);
            this._draw(p);
        }
    }

    /** Tư thế đã ổn định thì lật ảnh vẽ sẵn; đang chuyển tư thế, chớp mắt, ăn hay mừng thì vẽ trực tiếp. */
    _draw(p) {
        const {book} = p.view, going = p.stance === 'walk' || p.stance === 'run', blink = p.blink < 0;
        const steady = STEADY.has(p.stance) && p.y === 0 && p.roll === 0 && settled(p.pose, pose(p.stance, p.kind));
        if (steady && !blink) {
            book.show(p.stance, p.look, going ? p.phase - Math.floor(p.phase) : p.t / CYCLE % 1);
        } else {
            book.live({
                pose: blink && p.pose.eye > 0.3 ? {...p.pose, eye: 0.05} : p.pose, t: p.t, phase: p.phase, look: p.look, wag: p.wag, twitch: blink ? 1 : 0,
                mouth: p.act === 'happy' || p.act === 'eat' && Math.sin(p.t * 11) > 0 ? 1 : 0, shadow: p.y < 2 && p.roll === 0,
            });
        }
    }

    _step(p, dt, mouse) {
        const b = p.breed, {z} = p.view, still = this._still;
        p.t += dt;
        p.left -= dt;
        p.hearts += dt;
        let kind = 'stand', want = 0, look = 0.03 * Math.sin(p.t * 0.9) + 0.05 * Math.sin(p.t * 0.37 + 1);
        p.wag += ((p.act === 'happy' ? 1.3 : 0.32) - p.wag) * approach(dt, 5);
        if (['sit', 'lie', 'sleep', 'eat', 'happy'].includes(p.act))
            kind = p.act;
        if (p.act === 'sleep') {
            look = 0;
        } else if (p.act === 'eat') {
            p.eaten = Math.min(1, p.eaten + dt / 4.4);
            look = 0.09 * Math.sin(p.t * 11);
        } else if (p.act === 'happy') {
            if (p.manner === 1)
                look += 0.2 * Math.sin(p.t * 7);
            else if (p.roll === 0 && p.left > 0.5 && !still && p.y === 0 && p.vy === 0)
                Object.assign(p, {vy: 95 * Math.sqrt(z), sqv: 2.6});
        } else if (p.act === 'walk' || p.act === 'run') {
            const r = p.act === 'run', gap = p.goal - p.x;
            kind = p.act;
            if (Math.abs(gap) < 4) {
                p.set('idle', 0.4);
                kind = 'stand';
            } else {
                p.aim(gap > 0 ? 1 : -1, 0);
                want = Math.sign(gap) * (r ? 2.5 : 1) * Math.min(1, Math.abs(gap) / (r ? 60 : 22) + 0.3);
            }
        }
        if (mouse !== null && Math.abs(mouse - p.x) < 170 && ['idle', 'sit', 'lie'].includes(p.act)) {
            if (Math.abs(mouse - p.x) > 46)
                p.aim(mouse > p.x ? 1 : -1, 1.2);
            look += 0.12;
        }

        p.face += (p.turn - p.face) * approach(dt, 13);
        if (Math.abs(p.turn - p.face) < 0.01)
            p.face = p.turn;
        const air = p.y > 0, vt = Math.abs(p.face - p.turn) < 0.7 || air ? want * b.speed * z : 0;
        if (!air)
            p.v += (vt - p.v) * approach(dt, vt === 0 ? 14 : 8);
        if (Math.abs(p.v) < 0.4 && vt === 0)
            p.v = 0;
        const sp = Math.abs(p.v), fast = kind === 'run';
        if (sp > 0 && !air) {
            if (p.kind === 'rabbit') {
                const u = p.phase - Math.floor(p.phase), f = fast ? 2.7 : 1.7;
                p.phase += dt * f;
                if (u > 0.42)
                    p.x += Math.sign(p.v) * Math.min(sp * 1.72, (fast ? 1.45 : 1) * b.step * 2.2 * f / 0.58 * z) * dt;
            } else {
                p.phase += sp / z * dt / (fast ? b.step * 1.45 / 0.48 : b.step / 0.62);
                p.x += p.v * dt;
            }
        }
        p.x = clamp(p.x, this.lo, this.hi);
        if (p.y > 0 || p.vy > 0) {
            p.vy -= 560 * dt;
            p.y += p.vy * dt;
            if (p.y <= 0)
                Object.assign(p, {sqv: Math.max(-4.5, p.vy / 60), y: 0, vy: 0});
        }
        p.sqv += (-p.sq * 420 - p.sqv * 22) * dt;
        p.sq = clamp(p.sq + p.sqv * dt, -0.26, 0.2);
        if (p.roll > 0) {
            p.roll += dt / 0.85;
            if (p.roll >= 1)
                p.roll = 0;
        }
        p.blink -= dt;
        if (p.blink < -0.13)
            p.blink = rand(1.8, 5.5);
        p.stance = kind;
        ease(p.pose, pose(kind, p.kind), approach(dt, 9));
        p.look += (look - p.look) * approach(dt, 8);
        if (p.left <= 0 && p.y === 0)
            this._next(p, mouse);
    }

    _next(p, mouse) {
        const h = new Date().getHours(), night = h >= 23 || h < 5, {rest} = p.care, tired = rest < 22 || night && rest < 96;
        if (p.act === 'sleep' && !tired && (rest > 85 || p.left < -1)) {
            p.set('sit', 3);
            return;
        }
        if (p.act === 'walk' || p.act === 'run') {
            p.left = 6;
            return;
        }
        const go = (act, x) => {
            p.goal = x;
            p.set(act, 20);
        };
        const near = q => q !== p && Math.abs(q.x - p.x) < 40 * Math.max(p.view.z, q.view.z) && q.act !== 'walk' && q.act !== 'run';
        if (this.pets.some(near) && p.act !== 'sleep') {
            go('walk', this._spot(p));
            return;
        }
        if (tired) {
            p.set(...p.act === 'lie' || p.act === 'sleep' ? ['sleep', 120] : ['lie', 2.5]);
            return;
        }
        if (mouse !== null && Math.random() < 0.2 && Math.abs(mouse - p.x) > 120) {
            go('run', clamp(mouse + (p.x < mouse ? -60 : 60), this.lo, this.hi));
            return;
        }
        const r = Math.random();
        if (r < 0.34) {
            const q = clamp(p.x + rand(90, 360) * (Math.random() < 0.5 ? 1 : -1), this.lo + 4, this.hi - 4);
            go('walk', Math.abs(q - p.x) > 60 ? q : this._spot(p));
        } else if (r < 0.4) {
            go('run', this._spot(p));
        } else if (r < 0.68) {
            p.set('sit', rand(4, 10));
        } else if (r < 0.82) {
            p.set('lie', rand(6, 14));
        } else if (r < 0.86 && rest < 70) {
            p.set('sleep', 60);
        } else {
            p.set('idle', rand(1.5, 4));
        }
    }

    _show(p) {
        const {body, hit, food: dish, hearts, zeds, bubble: want, z} = p.view, foot = this.floor - p.y, f = Math.abs(p.face) < 0.14 ? 0.14 * Math.sign(p.face || 1) : p.face;
        const sx = f * (1 - p.sq * 0.55), sy = 1 + p.sq, turn = p.roll ? 360 * p.roll * p.roll * (3 - 2 * p.roll) * p.turn : 0, v = p.view;
        if (v.x !== p.x || v.foot !== foot) {
            v.x = p.x;
            v.foot = foot;
            body.set_translation(p.x, foot, 0);
            hit.set_translation(p.x, foot, 0);
        }
        if (v.sx !== sx || v.sy !== sy) {
            v.sx = sx;
            v.sy = sy;
            body.set_scale(sx, sy);
        }
        if (v.turn !== turn) {
            v.turn = turn;
            body.rotation_angle_z = turn;
        }
        const reach = p.breed.reach * z, hx = p.x + p.turn * (reach - 8 * z), nap = p.act === 'sleep';
        if (p.act === 'eat' && p.eaten < 1) {
            const pop = Math.min(1, p.eaten * 18);
            dish.set(p.x + p.turn * (reach + 6 * z), this.floor - 40 * z * (1 - pop) ** 2, {flip: p.turn < 0, frame: Math.min(7, Math.floor(p.eaten * 8))});
        } else {
            dish.hide();
        }
        hearts.forEach((s, i) => {
            const h = p.hearts - i * 0.24, q = h / 1.5;
            if (h > 0 && q < 1)
                s.set(hx + ([-13, 9, -3, 15][i] + 2 * Math.sin(h * 5)) * z, this.floor - (40 + 22 * q) * z, {alpha: Math.min(1, (1 - q) * 2.4), sx: 0.8, sy: 0.8});
            else
                s.hide();
        });
        zeds.forEach((s, i) => {
            const q = (p.t * 0.32 + i / 3) % 1;
            if (nap)
                s.set(hx + (4 + 10 * q) * z, this.floor - (24 + 26 * q) * z, {alpha: Math.sin(q * Math.PI), sx: 0.5 + 0.6 * q, sy: 0.5 + 0.6 * q});
            else
                s.hide();
        });
        if (p.care.food < 28 && p.act !== 'eat' && !nap)
            want.set(hx + p.turn * 14 * z, this.floor - 50 * z);
        else
            want.hide();
    }

    stop() {
        this.save();
        this.scope.dispose();
        this._menu?.destroy();
        this._menu = null;
        this.pets.forEach(p => {
            p.view = null;
        });
        this.dock?.petLayer.destroy_all_children();
        this.dock = null;
        purge();
    }
}
