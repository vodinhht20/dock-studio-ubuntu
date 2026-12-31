import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import Soup from 'gi://Soup?version=3.0';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {KINDS, MAX, readPets} from './lib/pets/breeds.js';

const BIND = Gio.SettingsBindFlags.DEFAULT;
const WIDGETS = [['clock', 'Đồng hồ', 'Giờ, ngày dương và ngày âm'], ['music', 'Nhạc', 'Bài đang phát, dừng và chuyển bài'],
    ['weather', 'Thời tiết', 'Lấy từ Open-Meteo, 30 phút một lần'], ['system', 'Tình trạng máy', 'CPU và RAM'], ['focus', 'Hẹn giờ tập trung', 'Bấm để đếm ngược']];

export default class DockStudioPrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const s = window._settings = this.getSettings();
        window.set_default_size(640, 720);
        window.add(this._dock(s));
        window.add(this._widgets(s, window));
        window.add(this._pets(s));
    }

    _page(title, icon, ...groups) {
        const p = new Adw.PreferencesPage({title, icon_name: icon});
        groups.forEach(g => p.add(g));
        return p;
    }

    _group(title, rows, description = '') {
        const g = new Adw.PreferencesGroup({title, description});
        rows.forEach(r => g.add(r));
        return g;
    }

    _combo(s, key, title, subtitle, options) {
        const r = new Adw.ComboRow({title, subtitle, model: Gtk.StringList.new(options.map(o => o[1]))});
        const read = () => {
            r.selected = Math.max(0, options.findIndex(o => o[0] === s.get_string(key)));
        };
        read();
        s.connect(`changed::${key}`, read);
        r.connect('notify::selected', () => {
            const v = options[r.selected]?.[0];
            if (v && v !== s.get_string(key))
                s.set_string(key, v);
        });
        return r;
    }

    _switch(s, key, title, subtitle = '') {
        const r = new Adw.SwitchRow({title, subtitle});
        s.bind(key, r, 'active', BIND);
        return r;
    }

    _spin(s, key, title, subtitle, lower, upper, step, digits = 0) {
        const r = new Adw.SpinRow({title, subtitle, digits, adjustment: new Gtk.Adjustment({lower, upper, step_increment: step, page_increment: step * 4})});
        s.bind(key, r, 'value', BIND);
        return r;
    }

    _dock(s) {
        return this._page('Dock', 'user-desktop-symbolic',
            this._group('Giao diện', [
                this._combo(s, 'theme', 'Cảnh', 'Cảnh động chỉ chạy ở màn hình chính', [['caurong', 'Cầu Rồng, Đà Nẵng'], ['hanoi', 'Hồ Gươm, Hà Nội'], ['tet', 'Tết, đào nở và bao lì xì'], ['tau', 'Tàu Thống Nhất, dài theo số app đang mở'], ['muc', 'Mực, tĩnh và nhẹ nhất']]),
                this._switch(s, 'animate', 'Cảnh và thú chuyển động', 'Tắt để tiết kiệm pin'),
                this._spin(s, 'icon-size', 'Cỡ biểu tượng', 'Tự thu nhỏ khi dock dài hơn màn hình', 28, 64, 2),
                this._switch(s, 'magnify', 'Phóng to khi rê chuột'),
                this._spin(s, 'magnify-scale', 'Mức phóng to', '', 1, 1.6, 0.05, 2),
            ]),
            this._group('Ẩn hiện', [
                this._combo(s, 'hide-mode', 'Chế độ', 'Khi dock ẩn, đưa chuột xuống sát mép dưới để gọi lên', [['dodge', 'Né cửa sổ'], ['always', 'Luôn hiện'], ['auto', 'Tự ẩn']]),
                this._switch(s, 'all-monitors', 'Hiện trên mọi màn hình'),
            ]),
            this._group('Biểu tượng', [
                this._switch(s, 'show-running', 'Hiện cả app đang chạy chưa ghim'),
                this._switch(s, 'show-trash', 'Hiện thùng rác'),
                this._switch(s, 'replace-ubuntu-dock', 'Thay Ubuntu Dock', 'Ubuntu Dock tự hiện lại khi tắt hoặc gỡ Dock Studio'),
            ]));
    }

    _widgets(s, window) {
        const rows = WIDGETS.map(([id, title, subtitle]) => {
            const r = new Adw.SwitchRow({title, subtitle, active: s.get_strv('widgets').includes(id)});
            r.connect('notify::active', () => {
                const on = new Set(s.get_strv('widgets'));
                if (on.has(id) === r.active)
                    return;
                if (r.active)
                    on.add(id);
                else
                    on.delete(id);
                s.set_strv('widgets', WIDGETS.map(w => w[0]).filter(w => on.has(w)));
            });
            return r;
        });
        return this._page('Tiện ích', 'view-grid-symbolic', this._group('Hiện trên dock', rows), this._city(s, window),
            this._group('Tập trung', [this._spin(s, 'focus-minutes', 'Số phút mỗi lần', '', 5, 120, 5)]));
    }

    _city(s, window) {
        const now = new Adw.ActionRow({title: 'Đang dùng'}), find = new Adw.EntryRow({title: 'Tìm thành phố khác, gõ rồi bấm Enter', show_apply_button: true});
        const show = () => {
            now.subtitle = s.get_string('city-name');
        };
        show();
        s.connect('changed::city-name', show);
        const g = this._group('Thành phố xem thời tiết', [now, find]), http = new Soup.Session({timeout: 10, user_agent: 'dock-studio-linux'}), stop = new Gio.Cancellable();
        let found = [];
        const fill = rows => {
            found.forEach(r => g.remove(r));
            found = rows;
            found.forEach(r => g.add(r));
        };
        find.connect('apply', () => {
            const q = find.text.trim();
            if (!q)
                return;
            const msg = Soup.Message.new('GET', `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=vi`);
            http.send_and_read_async(msg, GLib.PRIORITY_DEFAULT, stop, (h, res) => {
                try {
                    const list = JSON.parse(new TextDecoder().decode(h.send_and_read_finish(res).get_data())).results ?? [];
                    fill(list.length ? list.map(c => {
                        const r = new Adw.ActionRow({title: GLib.markup_escape_text(c.name, -1), subtitle: GLib.markup_escape_text([c.admin1, c.country].filter(Boolean).join(', '), -1), activatable: true});
                        r.add_suffix(new Gtk.Image({icon_name: 'object-select-symbolic'}));
                        r.connect('activated', () => {
                            s.set_string('city-name', c.name);
                            s.set_double('city-lat', c.latitude);
                            s.set_double('city-lon', c.longitude);
                            find.text = '';
                            fill([]);
                        });
                        return r;
                    }) : [new Adw.ActionRow({title: 'Không tìm thấy thành phố này'})]);
                } catch (e) {
                    if (!stop.is_cancelled())
                        fill([new Adw.ActionRow({title: 'Chưa tìm được, kiểm tra mạng rồi thử lại'})]);
                }
            });
        });
        window.connect('close-request', () => {
            stop.cancel();
            return false;
        });
        return g;
    }

    _pets(s) {
        const mine = new Adw.PreferencesGroup({title: 'Đang nuôi', description: `Tối đa ${MAX} con. Bấm vào thú trên dock để vuốt ve, bấm chuột phải để cho ăn.`});
        const save = list => s.set_string('pets', JSON.stringify(list));
        const kinds = Object.entries(KINDS), pick = new Adw.ComboRow({title: 'Loài', model: Gtk.StringList.new(kinds.map(([, k]) => k.title))});
        const add = new Gtk.Button({label: 'Nhận nuôi', valign: Gtk.Align.CENTER, css_classes: ['suggested-action']});
        pick.add_suffix(add);
        let rows = [];
        const draw = () => {
            rows.forEach(r => mine.remove(r));
            const list = readPets(s);
            rows = list.map(p => {
                const r = new Adw.EntryRow({title: KINDS[p.kind].title, text: p.name, show_apply_button: true});
                r.connect('apply', () => save(readPets(s).map(q => q.id === p.id ? {...q, name: r.text.trim().slice(0, 16) || KINDS[q.kind].name} : q)));
                const out = new Gtk.Button({icon_name: 'user-trash-symbolic', valign: Gtk.Align.CENTER, tooltip_text: `Trả ${p.name} về nhà`, css_classes: ['flat']});
                out.connect('clicked', () => save(readPets(s).filter(q => q.id !== p.id)));
                r.add_suffix(out);
                return r;
            });
            if (!rows.length)
                rows = [new Adw.ActionRow({title: 'Chưa nuôi con nào'})];
            rows.forEach(r => mine.add(r));
            add.sensitive = list.length < MAX;
        };
        draw();
        s.connect('changed::pets', draw);
        add.connect('clicked', () => {
            const [kind, k] = kinds[pick.selected];
            save([...readPets(s), {id: GLib.uuid_string_random(), kind, name: k.name}]);
        });
        const hide = new Adw.SwitchRow({title: 'Ẩn thú trên dock'});
        s.bind('pets-hidden', hide, 'active', BIND);
        return this._page('Thú nuôi', 'emoji-nature-symbolic', mine, this._group('Nhận nuôi thêm', [pick]),
            this._group('Hiển thị', [hide, this._spin(s, 'pet-size', 'Cỡ thú', '', 0.7, 1.4, 0.05, 2)]));
    }
}
