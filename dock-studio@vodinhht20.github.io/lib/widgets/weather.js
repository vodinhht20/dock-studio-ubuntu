import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';
import St from 'gi://St';

import {Source, Tile, button, col, row, text} from './tile.js';

const EVERY = 30 * 60, RETRY = 120;
const KINDS = [[[0, 0], 'Trời quang', 'weather-clear'], [[1, 2], 'Ít mây', 'weather-few-clouds'], [[3, 3], 'Nhiều mây', 'weather-overcast'],
    [[45, 48], 'Sương mù', 'weather-fog'], [[51, 57], 'Mưa phùn', 'weather-showers-scattered'], [[61, 67], 'Có mưa', 'weather-showers'],
    [[71, 77], 'Có tuyết', 'weather-snow'], [[80, 82], 'Có mưa', 'weather-showers'], [[85, 86], 'Có tuyết', 'weather-snow'], [[95, 99], 'Mưa dông', 'weather-storm']];
function sky(code, night = false) {
    const [, name, icon] = KINDS.find(([[a, b]]) => code >= a && code <= b) ?? [null, 'Có mây', 'weather-overcast'];
    return {name, icon: `${icon}${night && /clear|few/.test(icon) ? '-night' : ''}-symbolic`};
}
const deg = t => `${Math.round(t)}°`;

export class WeatherSource extends Source {
    constructor(ctx) {
        super(ctx, 'weather');
        this._http = new Soup.Session({timeout: 12, user_agent: 'dock-studio-linux'});
        const net = Gio.NetworkMonitor.get_default(), s = ctx.settings;
        this.scope.connect(net, 'network-changed', (_n, on) => on && this._stale() && this._soon(3000));
        for (const key of ['city-lat', 'city-lon'])
            this.scope.connect(s, `changed::${key}`, () => {
                this.data = null;
                this._soon(400);
                this.changed();
            });
        this.scope.everySeconds(60, () => this._stale() && this._fetch());
        this._soon(1500);
    }

    _stale() {
        return !this._at || GLib.get_monotonic_time() / 1e6 - this._at > (this.failed ? RETRY : EVERY);
    }

    _soon(ms) {
        this.scope.cancel(this._wait);
        this._wait = this.scope.later(ms, () => {
            this._wait = 0;
            this._fetch();
        });
    }

    refresh() {
        this._soon(10);
    }

    _fetch() {
        this._at = GLib.get_monotonic_time() / 1e6;
        const s = this.ctx.settings, lat = s.get_double('city-lat').toFixed(3), lon = s.get_double('city-lon').toFixed(3), key = `${lat},${lon}`;
        const msg = Soup.Message.new('GET', `${GLib.getenv('DS_WEATHER_URL') ?? 'https://api.open-meteo.com/v1/forecast'}?latitude=${lat}&longitude=${lon}` +
            '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day' +
            '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=6&timezone=auto');
        this._key = key;
        this._http.send_and_read_async(msg, GLib.PRIORITY_LOW, this.scope.cancellable, (http, res) => {
            let data = null;
            try {
                const bytes = http.send_and_read_finish(res);
                if (msg.status_code === 200)
                    data = this._parse(JSON.parse(new TextDecoder().decode(bytes.get_data())));
            } catch (e) {
                // Mất mạng là chuyện thường, không tính là lỗi của tiện ích.
                console.debug(`Dock Studio: chưa lấy được thời tiết: ${e.message}`);
            }
            if (this.scope.dead || this._key !== key)
                return;
            this.failed = !data;
            this.data = data ?? this.data;
            this.changed();
        });
    }

    _parse({current: c, daily: d}) {
        if (typeof c?.temperature_2m !== 'number' || !Array.isArray(d?.time))
            return null;
        return {
            temp: c.temperature_2m, feels: c.apparent_temperature ?? c.temperature_2m, humid: c.relative_humidity_2m ?? 0, wind: c.wind_speed_10m ?? 0,
            ...sky(c.weather_code ?? 3, c.is_day === 0),
            days: d.time.map((t, i) => ({
                label: i === 0 ? 'Hôm nay' : ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(`${t}T12:00:00`).getDay()],
                lo: d.temperature_2m_min[i], hi: d.temperature_2m_max[i], rain: d.precipitation_probability_max?.[i] ?? 0, ...sky(d.weather_code[i]),
            })),
        };
    }

    stop() {
        super.stop();
        this._http.abort();
    }
}

export class WeatherTile extends Tile {
    constructor(dock, source) {
        super(dock, source, 'weather', 96, null);
        this._icon = new St.Icon({icon_size: Math.round(19 * this.k), style: `color:${this.look.accent};`, y_align: Clutter.ActorAlign.CENTER});
        this._temp = text(this.css(18, {bold: true}));
        this._name = text(this.css(10.5, {sub: true}), '', {x_align: Clutter.ActorAlign.CENTER});
        this.face.child = col({}, row({style: `spacing:${Math.round(6 * this.k)}px;`, x_align: Clutter.ActorAlign.CENTER}, this._icon, this._temp), this._name);
        this.update();
    }

    update() {
        const {data: d, failed} = this.source;
        this._icon.icon_name = d?.icon ?? 'weather-overcast-symbolic';
        this._temp.text = d ? deg(d.temp) : '–';
        this._name.text = d ? d.name : failed ? 'Chưa có mạng' : 'Đang tải…';
        this.face.accessible_name = `Thời tiết ${this._temp.text}, ${this._name.text}`;
        if (this.panel)
            this._draw();
    }

    fill() {
        this._draw();
    }

    _draw() {
        const p = this.panel, d = this.source.data, city = this.dock.ctx.settings.get_string('city-name');
        p.destroy_all_children();
        p.add_child(text('font-size:13pt;font-weight:700;', d ? `${city} · ${deg(d.temp)}` : city));
        if (!d) {
            p.add_child(text('', this.source.failed ? 'Chưa lấy được thời tiết. Kiểm tra mạng rồi thử lại.' : 'Đang tải…'));
            p.add_child(row({style: 'padding-top:8px;'}, button('Thử lại', this.source.scope.guard(() => this.source.refresh()))));
            return;
        }
        p.add_child(text('', `${d.name}, cảm giác như ${deg(d.feels)} · Ẩm ${d.humid}% · Gió ${Math.round(d.wind)} km/h`));
        for (const x of d.days) {
            p.add_child(row({style: 'spacing:10px;padding-top:6px;'}, text('width:64px;', x.label), new St.Icon({icon_name: x.icon, icon_size: 16}),
                text('width:86px;', x.name), text('width:54px;color:#6ab0f3;', x.rain ? `${x.rain}%` : ''), text('font-weight:700;', `${deg(x.lo)} – ${deg(x.hi)}`)));
        }
        p.add_child(text('font-size:8pt;opacity:0.7;padding-top:8px;', 'Nguồn: Open-Meteo'));
    }
}
