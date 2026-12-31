import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import System from 'system';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const UUID = 'dock-studio@vodinhht20.github.io';
const THEMES = ['caurong', 'hanoi', 'tet', 'tau'];
const sleep = ms => new Promise(r => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
    r();
    return GLib.SOURCE_REMOVE;
}));

export default class Harness extends Extension {
    enable() {
        if (this._ran)
            return;
        this._ran = true;
        const go = () => this._run().catch(e => this.say(`FAIL lỗi kịch bản: ${e}\n${e.stack}`)).finally(() => {
            this.say('HET');
            global.context.terminate();
        });
        if (Main.layoutManager._startingUp)
            Main.layoutManager.connect('startup-complete', go);
        else
            go();
    }

    disable() {}

    say(t) {
        printerr(`DS| ${t}`);
    }

    ok(cond, what) {
        this.say(`${cond ? 'OK  ' : 'FAIL'} ${what}`);
    }

    get ds() {
        return Main.extensionManager.lookup(UUID);
    }

    get ctl() {
        return this.ds.stateObj.controller;
    }

    get dock() {
        return this.ctl.docks.find(d => d.primary);
    }

    get ubuntuShown() {
        return Main.uiGroup.get_children().some(a => a.name === 'dashtodockContainer');
    }

    async until(f, ms = 4000) {
        for (let t = 0; t < ms; t += 50) {
            if (f())
                return true;
            await sleep(50);
        }
        return false;
    }

    async shot(name) {
        const path = GLib.build_filenamev([GLib.getenv('DS_OUT'), `${name}.png`]);
        const s = Gio.File.new_for_path(path).replace(null, false, Gio.FileCreateFlags.NONE, null);
        await new Promise((res, rej) => new Shell.Screenshot().screenshot(false, s, (o, r) => {
            try {
                o.screenshot_finish(r);
                res();
            } catch (e) {
                rej(e);
            }
        }));
        s.close(null);
    }

    rss() {
        const [, d] = GLib.file_get_contents('/proc/self/statm');
        return Number(new TextDecoder().decode(d).split(' ')[1]) * 4 / 1024;
    }

    cpu() {
        const [, d] = GLib.file_get_contents('/proc/self/stat');
        const f = new TextDecoder().decode(d).split(') ')[1].split(' ');
        return (Number(f[11]) + Number(f[12])) / 100;
    }

    async load(s) {
        const a = this.cpu(), t = GLib.get_monotonic_time();
        await sleep(s * 1000);
        return (this.cpu() - a) / ((GLib.get_monotonic_time() - t) / 1e6) * 100;
    }

    pointer() {
        this._ptr ||= Clutter.get_default_backend().get_default_seat().create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
        return this._ptr;
    }

    async move(x, y) {
        this.pointer().notify_absolute_motion(GLib.get_monotonic_time(), x, y);
        await sleep(60);
    }

    async click(x, y, button = Clutter.BUTTON_PRIMARY) {
        await this.move(x, y);
        this.pointer().notify_button(GLib.get_monotonic_time(), button, Clutter.ButtonState.PRESSED);
        await sleep(60);
        this.pointer().notify_button(GLib.get_monotonic_time(), button, Clutter.ButtonState.RELEASED);
        await sleep(120);
    }

    centre(actor) {
        const [x, y] = actor.get_transformed_position(), [w, h] = actor.get_transformed_size();
        return [x + w / 2, y + h / 2];
    }

    async window(...args) {
        const l = new Gio.SubprocessLauncher({flags: Gio.SubprocessFlags.STDERR_SILENCE});
        l.setenv('WAYLAND_DISPLAY', 'ds-test', true);
        l.setenv('GSK_RENDERER', 'cairo', true);
        const before = global.get_window_actors().length;
        const p = l.spawnv(['gjs', GLib.build_filenamev([this.path, 'window.js']), ...args]);
        this.ok(await this.until(() => global.get_window_actors().length > before, 8000), `cửa sổ thử mở được (${args.join(' ') || 'thường'})`);
        await sleep(500);
        return p;
    }

    async _run() {
        await sleep(Number(GLib.getenv('DS_WAIT') ?? 1200));
        if (Main.overview.visible) {
            Main.overview.hide();
            await sleep(700);
        }
        for (const t of GLib.getenv('DS_TEST').split(',')) {
            this.say(`== ${t}`);
            await this[`t_${t}`]();
        }
    }

    async t_basic() {
        this.ok(this.ds?.state === 1, `extension bật (state ${this.ds?.state}, ${this.ds?.error ?? ''})`);
        this.ok(this.ctl?.docks.length === Main.layoutManager.monitors.length, 'mỗi màn hình một dock');
        this.ok(!this.ubuntuShown, 'Ubuntu Dock đã nhường chỗ');
        this.ok(global.settings.get_strv('disabled-extensions').length === 0, 'không ghi vào disabled-extensions');
        const d = this.dock;
        this.ok(d.shown && d.items.length > 3, `dock hiện, ${d.items.length} ô, rộng ${d.barW}`);
        await this.shot('basic');
    }

    async t_cycle() {
        const {live} = await import(`file://${this.ds.path}/lib/safety.js`);
        const st = this.ds.stateObj, count = () => [live.scopes, live.sources, live.signals, Main.layoutManager._trackedActors.length, Main.uiGroup.get_n_children()].join(' ');
        st.disable();
        await sleep(300);
        this.ok(live.scopes === 0 && live.sources === 0 && live.signals === 0, `tắt là sạch (${count()})`);
        this.ok(this.ubuntuShown, 'tắt thì Ubuntu Dock có lại');
        // Dash gốc của GNOME tự nạp ở khoảng giây 20 và thêm nhãn của riêng nó.
        await sleep(22000);
        const base = count();
        st.enable();
        await sleep(300);
        const on = count(), mem = [];
        for (let i = 0; i < 100; i++) {
            st.disable();
            st.enable();
            await sleep(i % 5 ? 5 : 120);
            if (i % 25 === 0) {
                System.gc();
                mem.push(Math.round(this.rss()));
            }
        }
        await sleep(400);
        this.ok(count() === on, `100 lần bật tắt không sót gì (${on} → ${count()})`);
        st.disable();
        await sleep(300);
        const docks = Main.uiGroup.get_children().filter(a => a.name === 'dashtodockContainer').length;
        if (count() !== base)
            this.say(`     còn ${docks} Ubuntu Dock: ${Main.uiGroup.get_children().map(a => a.name || a.constructor.name).join(' ')}`);
        this.ok(count() === base && this.ubuntuShown, `tắt lần cuối sạch (${base} → ${count()})`);
        st.enable();
        this.say(`     bộ nhớ MB: ${mem.join(' ')}`);
    }

    async t_manager() {
        const m = Main.extensionManager;
        m.disableExtension(UUID);
        this.ok(await this.until(() => this.ds.state === 2 && this.ubuntuShown), 'gnome-extensions disable trả Ubuntu Dock');
        m.enableExtension(UUID);
        this.ok(await this.until(() => this.ds.state === 1 && !this.ubuntuShown), 'gnome-extensions enable thay lại');
        const u = m.lookup('ubuntu-dock@ubuntu.com');
        m.disableExtension('ubuntu-dock@ubuntu.com');
        this.ok(await this.until(() => u.state === 2) && !this.ubuntuShown && this.ds.state === 1, 'người dùng tắt Ubuntu Dock lúc Dock Studio đang chạy');
        m.enableExtension('ubuntu-dock@ubuntu.com');
        await this.until(() => u.state === 1);
        this.ok(await this.until(() => !this.ubuntuShown), 'bật lại Ubuntu Dock thì vẫn nhường');
        m.disableExtension('ubuntu-dock@ubuntu.com');
        await this.until(() => u.state === 2);
        this.ok(u.state === 2 && !u.error, `Ubuntu Dock tắt không lỗi (${u.error ?? ''})`);
        global.settings.set_strv('disabled-extensions', []);
        await this.until(() => u.state === 1);
        await sleep(300);
    }

    async t_lock() {
        Main.sessionMode.pushMode('unlock-dialog');
        this.ok(await this.until(() => this.ds.state === 2), 'khoá màn hình thì dock tắt');
        await sleep(300);
        Main.sessionMode.popMode('unlock-dialog');
        this.ok(await this.until(() => this.ds.state === 1 && !this.ubuntuShown), 'mở khoá thì dock có lại');
    }

    async t_fault() {
        const kids = Main.uiGroup.get_n_children(), bad = () => {
            throw new Error('lỗi cố ý');
        };
        this.dock.scene.tick = bad;
        this.ok(await this.until(() => this.ctl.theme === 'muc' && !this.dock.scene.moves) && this.dock.shown, 'cảnh lỗi thì lùi về Mực, dock vẫn chạy');
        const {Dock} = await import(`file://${this.ds.path}/lib/dock.js`), {rebuild} = Dock.prototype;
        this.ds.stateObj.disable();
        await sleep(200);
        const clean = Main.uiGroup.get_n_children();
        Dock.prototype.rebuild = bad;
        let threw = false;
        try {
            this.ds.stateObj.enable();
        } catch {
            threw = true;
        }
        await sleep(200);
        this.ok(threw && Main.uiGroup.get_n_children() === clean && this.ubuntuShown, 'dựng dock lỗi thì không sót hình, Ubuntu Dock vẫn còn');
        Dock.prototype.rebuild = rebuild;
        this.ds.stateObj.enable();
        await sleep(300);
        this.ok(this.ctl.theme === 'caurong' && Main.uiGroup.get_n_children() === kids, 'bật lại thì về giao diện cũ');
        const c = this.ctl;
        for (let i = 0; i < 8; i++)
            c.scope.fail(new Error('lỗi cố ý'));
        this.ok(await this.until(() => c._stopped && this.ubuntuShown), 'khung dock lỗi thì tự tắt và trả Ubuntu Dock');
        this.ds.stateObj.disable();
        this.ds.stateObj.enable();
        await sleep(300);
        this.ok(this.dock?.shown, 'bật lại được sau lỗi');
    }

    /** Dừng nhịp vẽ và đặt cảnh ở một thời điểm cố định để chụp. */
    async freeze(t, luck = 7) {
        const c = this.ctl;
        c.scope.cancel(c._timer);
        c._timer = 1;
        this.dock.scene.luck = luck;
        this.dock.scene._n = -1;
        this.dock.scene.tick(t, 0);
        await sleep(250);
    }

    async t_scene() {
        const theme = this.ctl.theme;
        this.ok(this.dock.scene.moves, `cảnh ${theme} dựng trong ${this.dock.buildMs.toFixed(1)} ms`);
        const c = theme === 'caurong' ? await import(`file://${this.ds.path}/lib/scene/caurong.js`) : null;
        let fire = 0, water = 0;
        for (let t = 60; c && t < 600 && !(fire && water); t += 0.5) {
            const b = c.breathAt(t, 7);
            if (b && b.f > 2 && b.f < 4)
                b.fire ? fire ||= t : water ||= t;
        }
        for (const [n, t] of c ? [['fire', fire], ['water', water], ['led', 31.4 + 125.6]] : theme === 'tau' ? [['a', 51], ['b', 56], ['c', 80]] : [['a', 65], ['b', 140]]) {
            await this.freeze(t);
            await this.shot(`${theme}-${n}`);
        }
        for (const [apps, cars] of theme === 'tau' ? [[0, 2], [30, 8]] : []) {
            const {scene} = this.dock;
            scene.cars = () => apps;
            await this.freeze(80);
            await this.freeze(57);
            await this.shot(`tau-${cars}-toa`);
            this.ok(scene._m === cars, `${apps} app đang mở thì tàu có ${cars} toa`);
        }
    }

    /** Đếm số khung hình shell thật sự vẽ trong lúc đo. */
    async measure(s) {
        let n = 0;
        const id = global.stage.connect('after-paint', () => n++);
        const cpu = await this.load(s);
        global.stage.disconnect(id);
        return {cpu, fps: n / s};
    }

    async t_perf() {
        const c = this.ctl, s = c.settings, out = {};
        const m = c.theme === 'caurong' ? await import(`file://${this.ds.path}/lib/scene/caurong.js`) : null;
        const all = f => Array.from({length: 7}, (_, i) => f(i + 0.5)).every(Boolean);
        s.set_string('pets', JSON.stringify([{id: 'a', kind: 'tabby', name: 'A'}, {id: 'b', kind: 'corgi', name: 'B'}, {id: 'c', kind: 'fox', name: 'C'}].slice(0, Number(GLib.getenv('DS_PETS') ?? 1))));
        const luck = want => [...Array(4000).keys()].find(n => all(d => {
            const x = m.breathAt(c._t + d, n);
            return want === 'calm' ? !x : x && x.fire === (want === 'fire');
        }));
        const note = async what => {
            out[what] = await this.measure(6);
            out[what].js = c._cost * 1000;
        };
        await sleep(6000);
        const tau = c.theme === 'tau';
        if (tau)
            this.dock.scene.cars = () => 8;
        for (const what of m ? ['calm', 'fire', 'water'] : tau ? ['calm', 'train'] : ['calm']) {
            if (m)
                this.dock.scene.luck = luck(what);
            if (tau)
                c._t = what === 'train' ? 50 : 70;
            this.say(`     ${what} bắt đầu, luck ${this.dock.scene.luck}`);
            await note(what);
        }
        for (const mode of ['still', 'hidden']) {
            s.set_boolean('animate', false);
            s.set_string('hide-mode', mode === 'hidden' ? 'auto' : 'always');
            // GNOME còn vài nhịp bận riêng trong nửa phút đầu, đợi qua rồi mới đo lúc ẩn.
            await sleep(mode === 'hidden' ? 10000 : 1500);
            await note(mode);
        }
        this.ds.stateObj.disable();
        await sleep(2000);
        out.ubuntu = await this.measure(6);
        this.ds.stateObj.enable();
        const base = out.ubuntu.cpu;
        for (const [k, v] of Object.entries(out))
            this.say(`     ${k.padEnd(7)} CPU ${v.cpu.toFixed(1)}% · ${v.fps.toFixed(0)} khung/s${v.js ? ` · JS ${v.js.toFixed(2)} ms/nhịp` : ''}`);
        const live = m ? out.calm.cpu * 0.65 + (out.fire.cpu + out.water.cpu) / 2 * 0.35 : tau ? (out.calm.cpu * 26 + out.train.cpu * 20) / 46 : out.calm.cpu;
        this.ok(live - base < 10, `dock hiện thêm ${(live - base).toFixed(1)}% trung bình (mức cho phép 10%)`);
        this.ok(out.hidden.cpu - base < 1, `dock ẩn thêm ${(out.hidden.cpu - base).toFixed(1)}% (mức cho phép 1%)`);
    }

    /** Chia thời gian mỗi nhịp theo từng phần, đo ở nhịp thật chứ không chạy dồn. */
    async t_prof() {
        const c = this.ctl, us = () => GLib.get_monotonic_time(), sum = {};
        const wrap = (o, k, name) => {
            const f = o[k];
            o[k] = function (...a) {
                const t = us(), r = f.apply(this, a);
                (sum[name] ??= [0, 0])[0] += us() - t;
                sum[name][1]++;
                return r;
            };
        };
        c.settings.set_string('pets', JSON.stringify([{id: 'a', kind: 'tabby', name: 'A'}, {id: 'b', kind: 'corgi', name: 'B'}, {id: 'c', kind: 'fox', name: 'C'}]));
        await sleep(3000);
        wrap(c, '_tick', 'cả nhịp');
        wrap(this.dock.scene, 'tick', 'cảnh');
        wrap(c.herd, 'tick', 'đàn thú');
        for (const k of ['_step', '_show', '_draw'])
            wrap(c.herd, k, `thú ${k}`);
        for (const p of c.herd.pets) {
            wrap(p.view.book, 'live', 'vẽ trực tiếp');
            wrap(p.view.book, 'show', 'lật ảnh');
        }
        for (const part of ['đầu', 'sau']) {
            Object.keys(sum).forEach(k => delete sum[k]);
            const {cpu, fps} = await this.measure(10);
            this.say(`     10 giây ${part}: CPU ${cpu.toFixed(1)}%, ${fps.toFixed(0)} khung/s, ${c.herd.pets.map(p => p.act)}`);
            for (const [k, [t, n]] of Object.entries(sum))
                this.say(`       ${k.padEnd(14)} ${(t / n).toFixed(0).padStart(5)} µs × ${n}`);
            await sleep(4000);
        }
    }

    async t_widgets() {
        const d = this.dock, w = k => d.items.find(i => i.id === `ds:w:${k}`);
        this.ok(['clock', 'music', 'weather', 'system', 'focus'].every(w), 'đủ năm tiện ích');
        const {lunar} = await import(`file://${this.ds.path}/lib/widgets/lunar.js`);
        const known = [[29, 1, 2025, '1/1'], [17, 2, 2026, '1/1'], [25, 7, 2025, '1/6n'], [30, 12, 2026, '22/11'], [25, 9, 2026, '15/8'], [6, 2, 2027, '1/1'], [22, 3, 2023, '1/2n']];
        const bad = known.filter(([a, b, c, want]) => {
            const l = lunar(a, b, c);
            return `${l.day}/${l.month}${l.leap ? 'n' : ''}` !== want;
        });
        this.ok(!bad.length, `âm lịch đúng ${known.length - bad.length}/${known.length} mốc ${JSON.stringify(bad)}`);
        this.ok(await this.until(() => w('weather').source.data || w('weather').source.failed, 15000), `thời tiết: ${w('weather')._temp.text} ${w('weather')._name.text}`);
        const alone = !!GLib.getenv('DS_WEATHER_URL');
        this.ok(alone ? !w('music').source.current : await this.until(() => w('music').source.current, 6000), `nhạc: ${JSON.stringify(w('music').source.current?.title ?? null)}`);
        this.ok(w('system').source.mem > 0, `máy: CPU ${w('system')._cpu.n.text} RAM ${w('system')._mem.n.text}`);
        await this.shot('widgets');
        for (const k of ['clock', 'music', 'weather', 'system', 'focus']) {
            w(k).popup();
            await sleep(700);
            this.ok(w(k).menu.isOpen, `bảng ${k} mở`);
            await this.shot(`panel-${k}`);
            w(k).menu.close();
            await sleep(250);
        }
        const f = w('focus').source;
        f.start(25);
        await sleep(1300);
        this.ok(f.running && f.left < 1500, 'hẹn giờ chạy');
        this.ds.stateObj.disable();
        this.ds.stateObj.enable();
        await sleep(200);
        const g = this.dock.items.find(i => i.id === 'ds:w:focus').source;
        this.ok(g.running && g.left < 1500, 'khoá rồi mở màn hình, hẹn giờ vẫn chạy');
        g.reset();
        const src = this.dock.items.find(i => i.id === 'ds:w:system').source;
        for (let i = 0; i < 5; i++)
            src.scope.fail(new Error('lỗi cố ý'));
        this.ok(await this.until(() => !this.dock.items.some(i => i.id === 'ds:w:system')) && this.dock.shown, 'một tiện ích lỗi thì chỉ nó bị gỡ');
    }

    /** Bảng hình: mọi loài ở mọi tư thế, vẽ thẳng ra một lớp phủ để chụp. */
    async t_sheet() {
        const at = f => import(`file://${this.ds.path}/lib/${f}.js`);
        const {critter, pose} = await at('pets/critter'), {KINDS} = await at('pets/breeds'), {canvas} = await at('scene/ink'), art = await at('pets/art');
        const acts = ['stand', 'walk', 'run', 'sit', 'lie', 'sleep', 'eat', 'happy'], z = 1.5, dir = `${this.ds.path}/assets/pets`;
        const a = canvas(1500, 1060, i => {
            i.f([['R', 0, 0, 1500, 1060, 0]], 0xB9C7CC);
            Object.keys(KINDS).forEach((kind, r) => acts.forEach((act, n) => i.at(90 + n * 160, 118 + r * 130, z, () => {
                critter(i, {kind, dir, res: z * 1.62 * 1.5, pose: pose(act, kind), t: 1.3, phase: act === 'run' ? 0.66 : 0.3, mouth: act === 'happy' ? 1 : 0});
                if (n === 7)
                    i.at(66, 0, 1, () => art.food(i, kind, 1));
            })));
        });
        Main.uiGroup.add_child(a);
        await sleep(600);
        await this.shot('sheet');
        a.destroy();
    }

    async t_pets() {
        const c = this.ctl, s = c.settings, h = () => this.ctl.herd;
        this.ok(h().pets.length === 1 && h().active, 'có sẵn một con thú');
        s.set_string('pets', JSON.stringify([{id: 'a', kind: 'tabby', name: 'Mướp'}, {id: 'b', kind: 'corgi', name: 'Bánh Mì'}, {id: 'c', kind: 'duck', name: 'Cạc'}, {id: 'd', kind: 'fox', name: 'Dư'}, {kind: 'rồng'}, null]));
        await sleep(300);
        this.ok(h().pets.length === 3, 'tối đa ba con, bỏ mục hỏng');
        const [a, b, d] = h().pets;
        const x0 = a.x;
        a.goal = x0 > (h().lo + h().hi) / 2 ? h().lo + 20 : h().hi - 20;
        a.set('walk', 20);
        await sleep(2500);
        this.ok(Math.abs(a.x - x0) > 25, `đi được ${Math.abs(a.x - x0).toFixed(0)} điểm ảnh trong 2,5 giây`);
        d.set('sleep', 900);
        b.care.food = 20;
        b.set('sit', 900);
        await sleep(1200);
        await this.shot('pets-1');
        h().feed(b);
        const joy = a.care.joy;
        a.set('sit', 900);
        await sleep(200);
        this.ok(b.act === 'eat' && b.care.food > 60, 'cho ăn thì no lên');
        await this.click(...this.centre(a.view.hit));
        this.ok(a.act === 'happy' && a.care.joy > joy, 'bấm chuột vào thú là vuốt ve');
        await sleep(700);
        await this.shot('pets-2');
        await this.click(...this.centre(b.view.hit), Clutter.BUTTON_SECONDARY);
        await sleep(500);
        this.ok(h()._menu?.isOpen, 'bấm chuột phải mở bảng chăm sóc');
        await this.shot('pets-3');
        h()._menu?.close();
        const bond = a.care.bond;
        this.ds.stateObj.disable();
        this.ds.stateObj.enable();
        await sleep(300);
        this.ok(h().pets[0].care.bond === bond, 'khoá rồi mở màn hình, thú không mất chỉ số');
        for (let i = 0; i < 6; i++)
            h().scope.fail(new Error('lỗi cố ý'));
        this.ok(await this.until(() => !h()) && this.dock.shown, 'thú lỗi thì chỉ thú bị tắt');
        this.ctl.settings.set_string('pets', 'không phải JSON');
        this.ctl.settings.set_string('pet-state', '[');
        this.ds.stateObj.disable();
        this.ds.stateObj.enable();
        await sleep(300);
        this.ok(h() && !h().pets.length && this.dock.shown, 'thiết lập thú hỏng thì vẫn mở được dock');
    }

    item(id) {
        return this.dock.items.find(i => i.id === id);
    }

    get bottom() {
        const m = Main.layoutManager.primaryMonitor;
        return [m.x + m.width / 2, m.y + m.height];
    }

    async t_hide() {
        const s = this.ctl.settings, [cx, by] = this.bottom, m = Main.layoutManager.primaryMonitor, wa = () => Main.layoutManager.getWorkAreaForMonitor(m.index);
        await this.move(m.x + 300, m.y + 300);
        s.set_string('hide-mode', 'dodge');
        await sleep(600);
        this.ok(this.dock.shown, 'né cửa sổ: màn hình trống thì hiện');
        const p = await this.window('max');
        const w = global.display.focus_window;
        this.ok(await this.until(() => !this.dock.shown && !this.dock.slider.visible), 'né cửa sổ: cửa sổ phóng to thì ẩn');
        this.ok(w.get_frame_rect().height === wa().height && wa().height > m.height - 50, 'cửa sổ phóng to dùng hết màn hình');
        await this.move(cx, by - 60);
        await sleep(500);
        this.ok(!this.dock.shown, 'chuột ở gần mép thì chưa hiện');
        await this.move(cx, by - 1);
        this.ok(await this.until(() => this.dock.shown, 1500), 'chạm mép dưới thì hiện');
        await this.move(cx, by - 40);
        await sleep(1500);
        this.ok(this.dock.shown, 'chuột còn trên dock thì giữ');
        await this.move(cx, by - 1);
        await sleep(900);
        this.ok(this.dock.shown, 'chuột nằm sát đáy màn hình vẫn giữ');
        await this.move(cx, 300);
        this.ok(await this.until(() => !this.dock.shown, 2000), 'chuột rời dock thì ẩn lại');
        w.minimize();
        this.ok(await this.until(() => this.dock.shown), 'thu nhỏ cửa sổ thì hiện');
        w.unminimize();
        await this.until(() => !this.dock.shown);
        s.set_string('hide-mode', 'always');
        this.ok(await this.until(() => this.dock.shown), 'luôn hiện: hiện cả khi có cửa sổ phóng to');
        this.ok(await this.until(() => w.get_frame_rect().y + w.get_frame_rect().height <= m.y + m.height - this.dock.barH), 'luôn hiện: cửa sổ chừa chỗ cho dock');
        await this.shot('always');
        w.make_fullscreen();
        this.ok(await this.until(() => !this.dock.root.visible), 'toàn màn hình thì dock biến mất');
        this.ok(!this.ctl._timer, 'toàn màn hình thì ngừng vẽ');
        w.unmake_fullscreen();
        this.ok(await this.until(() => this.dock.root.visible && this.ctl._timer), 'thoát toàn màn hình thì có lại');
        s.set_string('hide-mode', 'auto');
        w.unmaximize(Meta.MaximizeFlags.BOTH);
        this.ok(await this.until(() => !this.dock.shown), 'tự ẩn: ẩn khi không dùng');
        this.ok(!this.ctl._timer, 'dock ẩn thì ngừng vẽ');
        s.set_string('hide-mode', 'dodge');
        await sleep(500);
        w.move_resize_frame(true, m.x + 100, m.y + 100, 600, 300);
        this.ok(await this.until(() => this.dock.shown), 'né cửa sổ: cửa sổ nhỏ ở trên thì hiện');
        w.move_resize_frame(true, cx - 300, by - 400, 600, 390);
        this.ok(await this.until(() => !this.dock.shown), 'né cửa sổ: kéo cửa sổ đè lên thì ẩn');
        Main.overview.show();
        await sleep(900);
        this.ok(!this.dock.shown, 'màn hình tổng quan thì nhường chỗ');
        await this.shot('overview');
        Main.overview.hide();
        await sleep(900);
        p.force_exit();
        this.ok(await this.until(() => this.dock.shown), 'đóng cửa sổ thì hiện lại');
    }

    async t_click() {
        const s = this.ctl.settings, m = Main.layoutManager.primaryMonitor, id = 'org.gnome.Calculator.desktop';
        await sleep(500);
        const favs = () => global.settings.get_strv('favorite-apps'), start = favs();
        const it = this.item('org.gnome.TextEditor.desktop'), at = this.centre(it.actor);
        await this.move(at[0], at[1]);
        await sleep(350);
        this.ok(it.actor.scale_x > 1.25, `rê chuột phóng to ${it.actor.scale_x.toFixed(2)} lần`);
        this.ok(this.dock.tip.opacity === 255 && this.dock.tip.text === it.title, `nhãn "${this.dock.tip.text}"`);
        await this.shot('magnify');
        await this.move(at[0], m.y + 200);
        await sleep(400);
        this.ok(it.actor.scale_x === 1, 'rời chuột thì về cỡ cũ');

        await this.click(at[0], at[1], Clutter.BUTTON_SECONDARY);
        await sleep(400);
        this.ok(it.menu?.isOpen, 'chuột phải mở menu app');
        await this.shot('menu');
        it.menu.close();
        await sleep(300);
        this.ok(!this.dock._holds.has('menu'), 'đóng menu thì dock thôi giữ');

        const from = this.item(favs()[0]), to = this.dock.items[4], a = this.centre(from.actor), b = this.centre(to.actor), now = () => GLib.get_monotonic_time();
        await this.move(...a);
        this.pointer().notify_button(now(), Clutter.BUTTON_PRIMARY, Clutter.ButtonState.PRESSED);
        await sleep(300);
        for (let i = 1; i <= 12; i++)
            await this.move(a[0] + (b[0] + 24 - a[0]) * i / 12, a[1]);
        await this.shot('drag');
        this.pointer().notify_button(now(), Clutter.BUTTON_PRIMARY, Clutter.ButtonState.RELEASED);
        await sleep(700);
        const have = start.filter(x => Shell.AppSystem.get_default().lookup_app(x)), want = [...have.slice(1, 5), have[0], ...have.slice(5)];
        this.ok(JSON.stringify(favs()) === JSON.stringify(want), `kéo đổi chỗ đúng, đủ ${favs().length} app ghim (chế độ ${s.get_string('hide-mode')})`);
        this.ok(this.dock._drop === -1 && !this.dock._holds.has('drag'), 'thả xong không kẹt trạng thái kéo');

        const f = global.settings;
        f.set_strv('favorite-apps', start.filter(x => x !== id));
        this.ok(await this.until(() => !this.item(id)), 'bỏ ghim nơi khác thì dock đổi theo');
        f.set_strv('favorite-apps', [...start, 'khong-ton-tai.desktop']);
        this.ok(await this.until(() => !!this.item(id)) && !this.item('khong-ton-tai.desktop'), 'app ghim không còn trên máy thì bỏ qua');
        f.set_strv('favorite-apps', start);
        await sleep(300);

        await this.click(...this.centre(this.item('ds:apps').actor));
        this.ok(await this.until(() => Main.overview.visible), 'nút mọi app mở lưới ứng dụng');
        await sleep(600);
        Main.overview.hide();
        await sleep(900);
        this.ok(this.dock.shown, 'thoát lưới ứng dụng thì dock có lại');
        s.set_int('icon-size', 64);
        await sleep(400);
        this.ok(this.dock.barW <= m.width, `cỡ lớn nhất vẫn vừa màn hình (rộng ${this.dock.barW}, biểu tượng ${this.dock.icon})`);
        f.set_strv('favorite-apps', Shell.AppSystem.get_default().get_installed().filter(x => x.should_show()).map(x => x.get_id()).slice(0, 45));
        await sleep(700);
        this.ok(this.dock.icon < 64, `ghim ${favs().length} app: tự thu còn ${this.dock.icon}, rộng ${this.dock.barW}/${m.width}`);
        await this.shot('many');
        f.set_strv('favorite-apps', []);
        s.set_strv('widgets', []);
        await sleep(400);
        this.ok(this.dock.shown && this.dock.items.length >= 2, 'không ghim app nào vẫn chạy');
        await this.shot('empty');
    }

    async t_monitors() {
        const DC = 'org.gnome.Mutter.DisplayConfig', call = (m, v) => new Promise((ok, no) => Gio.DBus.session.call(DC, '/org/gnome/Mutter/DisplayConfig', DC, m, v, null, 0, 5000, null, (c, r) => {
            try {
                ok(c.call_finish(r));
            } catch (e) {
                no(e);
            }
        }));
        const apply = async list => {
            const [serial, mons] = (await call('GetCurrentState', null)).deepUnpack();
            const logical = list.map(([n, x, primary]) => {
                const [[conn], modes] = mons[n];
                return [x, 0, 1, 0, primary, [[conn, modes[0][0], {}]]];
            });
            await call('ApplyMonitorsConfig', new GLib.Variant('(uua(iiduba(ssa{sv}))a{sv})', [serial, 1, logical, {}]));
            await sleep(900);
        };
        const good = () => {
            const {monitors, primaryIndex} = Main.layoutManager;
            return this.ctl.docks.length === monitors.length && this.ctl.docks.every(d => {
                const m = monitors[d.monitor.index], [x, y] = d.root.get_transformed_position();
                return x === m.x && y + d.root.height === m.y + m.height && d.primary === (d.monitor.index === primaryIndex);
            });
        };
        this.ok(this.ctl.docks.length === 2 && good(), 'hai màn hình, hai dock đúng chỗ');
        this.ok(this.ctl.docks.filter(d => d.petLayer.get_n_children()).length === 1, 'thú chỉ ở màn hình chính');
        await apply([[0, 0, true]]);
        this.ok(this.ctl.docks.length === 1 && good(), 'tháo một màn hình, còn một dock');
        await apply([[0, 0, true], [1, 1920, false]]);
        this.ok(this.ctl.docks.length === 2 && good(), 'cắm lại, có đủ hai dock');
        await apply([[0, 0, false], [1, 1920, true]]);
        this.ok(good() && this.dock.monitor.x === 1920, 'đổi màn hình chính thì cảnh và thú chuyển theo');
        await this.shot('monitors');
        this.ctl.settings.set_boolean('all-monitors', false);
        await sleep(400);
        this.ok(this.ctl.docks.length === 1 && this.dock, 'chỉ hiện ở màn hình chính');
    }

    async t_prefs() {
        this.ctl.openPreferences();
        this.ok(await this.until(() => global.get_window_actors().some(a => a.meta_window.title?.includes('Dock Studio')), 12000), 'cửa sổ Cài đặt mở');
        await sleep(1500);
        const r = global.get_window_actors().find(a => a.meta_window.title?.includes('Dock Studio')).meta_window.get_frame_rect();
        for (const [n, dx] of [[1, -110], [2, 0], [3, 120]]) {
            await this.click(r.x + r.width / 2 + dx, r.y + 24);
            await sleep(700);
            await this.shot(`prefs-${n}`);
        }
    }

    async t_wait() {
        await sleep(60000);
    }

    async t_light() {
        this.ok(global.settings.get_strv('disabled-extensions').length === 0, 'shell bị giết: Ubuntu Dock không bị ghi là tắt');
        this.ok(this.ctl.light && this.ctl.theme === 'muc' && !this.ctl.herd, 'lần trước sập thì mở ở chế độ nhẹ');
        await this.shot('light');
    }

    /** Chạy bền: cảnh động, thú và thao tác lặp lại; ghi bộ nhớ theo thời gian. */
    /** Trình phát giữ tên trên D-Bus nhưng không bao giờ trả lời. */
    async t_hung() {
        const {live} = await import(`file://${this.ds.path}/lib/safety.js`), st = this.ds.stateObj, name = 'org.mpris.MediaPlayer2.dstest';
        const music = () => this.dock.items.find(i => i.id === 'ds:w:music');
        this.ok(await this.until(() => music().source.players.has(name), 6000), 'thấy trình phát trên D-Bus');
        await sleep(1000);
        st.disable();
        st.enable();
        let last = GLib.get_monotonic_time(), gap = 0;
        const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 10, () => {
            const now = GLib.get_monotonic_time();
            gap = Math.max(gap, now - last);
            last = now;
            return GLib.SOURCE_CONTINUE;
        });
        await sleep(300);
        const [cx, by] = this.bottom;
        for (let x = -300; x <= 300; x += 60)
            await this.move(cx + x, by - 40);
        const waiting = music().source.players.has(name) && !music().source.current;
        await sleep(4500);
        GLib.source_remove(id);
        const {scope} = music().source;
        this.ok(waiting && !music().source.current, 'trình phát treo thì ô nhạc báo trống');
        this.ok(gap < 250000, `GNOME không bị chặn (quãng nghẽn dài nhất ${Math.round(gap / 1000)} ms)`);
        this.ok(this.dock.shown && !scope.dead && !scope.tripped, 'dock và ô nhạc vẫn chạy');
        st.disable();
        st.enable();
        st.disable();
        await sleep(300);
        this.ok(live.scopes === 0 && live.sources === 0 && live.signals === 0, 'tắt giữa lúc đang chờ trả lời vẫn sạch');
        st.enable();
    }

    /** Đối chứng: chỉ bật tắt Ubuntu Dock, Dock Studio đứng ngoài. */
    async t_control() {
        this.ds.stateObj.disable();
        await sleep(300);
        const u = Main.extensionManager.lookup('ubuntu-dock@ubuntu.com').stateObj, count = () => `${Main.layoutManager._trackedActors.length} ${Main.uiGroup.get_n_children()}`, base = count();
        for (let i = 0; i < 100; i++) {
            u.disable();
            await sleep(i % 5 ? 5 : 120);
            u.enable();
        }
        await sleep(700);
        this.say(`     Ubuntu Dock tự bật tắt 100 lần: ${base} → ${count()}`);
        this.ds.stateObj.enable();
    }

    /** Đối chứng: không bật tắt gì, xem GNOME tự thêm gì theo thời gian. */
    async t_idle() {
        this.ds.stateObj.disable();
        for (let i = 0; i < 9; i++) {
            await sleep(4000);
            const labels = Main.uiGroup.get_children().filter(a => a.constructor.name === 'St_Label');
            this.say(`     giây ${(i + 1) * 4}: ${Main.layoutManager._trackedActors.length} ${Main.uiGroup.get_n_children()} · dash gốc đã nạp ${Main.overview.dash === undefined ? '?' : Main.overview._overview.controls.dash._box?.get_n_children()} · ${labels.length} nhãn`);
        }
        this.say(`     nhãn: ${Main.uiGroup.get_children().filter(a => a.constructor.name === 'St_Label').map(a => a.text).join(' | ')}`);
        this.ds.stateObj.enable();
    }

    async t_soak() {
        const {live} = await import(`file://${this.ds.path}/lib/safety.js`), end = GLib.get_monotonic_time() / 1e6 + Number(GLib.getenv('DS_SOAK'));
        const s = this.ctl.settings, st = this.ds.stateObj;
        s.set_string('pets', JSON.stringify([{id: 'a', kind: 'tabby', name: 'A'}, {id: 'b', kind: 'corgi', name: 'B'}, {id: 'c', kind: 'rabbit', name: 'C'}]));
        await sleep(1000);
        const count = () => `${live.scopes}/${live.sources}/${live.signals}`, base = count(), [cx, by] = this.bottom, mem = [];
        for (let n = 0; GLib.get_monotonic_time() / 1e6 < end; n++) {
            for (let x = -300; x <= 300; x += 60)
                await this.move(cx + x, by - 40);
            await this.move(cx, 300);
            for (const p of this.ctl.herd.pets) {
                if (n % 3 === 0)
                    this.ctl.herd.feed(p);
                else
                    this.ctl.herd.stroke(p);
            }
            const w = this.item(`ds:w:${['clock', 'weather', 'system', 'music', 'focus'][n % 5]}`);
            w.popup();
            await sleep(600);
            w.menu?.close();
            if (n % 10 === 9) {
                st.disable();
                await sleep(200);
                st.enable();
            }
            if (n % 4 === 3)
                s.set_string('theme', THEMES[(THEMES.indexOf(s.get_string('theme')) + 1) % THEMES.length]);
            await sleep(6000);
            if (n % 14 === 0) {
                System.gc();
                await sleep(300);
                mem.push(Math.round(this.rss()));
                this.say(`     ${Math.round(end - GLib.get_monotonic_time() / 1e6)} giây nữa · ${mem.at(-1)} MB · ${count()}`);
            }
        }
        const half = mem.slice(Math.floor(mem.length / 2)), grow = half.at(-1) - half[0];
        this.ok(!!this.ctl.herd && this.dock.shown && !this.ctl._stopped, 'chạy tới cuối, không phần nào bị tắt');
        this.ok(mem.length < 4 || grow < 25, `nửa sau bộ nhớ đổi ${grow} MB (${mem.join(' ')})`);
        this.say(`     bộ đếm ${base} → ${count()}`);
    }
}
