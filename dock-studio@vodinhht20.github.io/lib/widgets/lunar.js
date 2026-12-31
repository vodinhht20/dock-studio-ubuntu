// Âm lịch Việt Nam (GMT+7) theo thuật toán của Hồ Ngọc Đức, chuyển từ Lunar.swift.
const sinD = d => Math.sin(d * Math.PI / 180), int = Math.floor;

function newMoon(k) {
    const T = k / 1236.85, T2 = T * T, T3 = T2 * T;
    const jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3 + 0.00033 * sinD(166.56 + 132.87 * T - 0.009173 * T2);
    const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
    const Q = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
    const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
    let c = (0.1734 - 0.000393 * T) * sinD(M) + 0.0021 * sinD(2 * M) - 0.4068 * sinD(Q) + 0.0161 * sinD(2 * Q) - 0.0004 * sinD(3 * Q);
    c += 0.0104 * sinD(2 * F) - 0.0051 * sinD(M + Q) - 0.0074 * sinD(M - Q) + 0.0004 * sinD(2 * F + M) - 0.0004 * sinD(2 * F - M);
    c += -0.0006 * sinD(2 * F + Q) + 0.0010 * sinD(2 * F - Q) + 0.0005 * sinD(2 * Q + M);
    const dt = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2;
    return int(jd1 + c - dt + 0.5 + 7 / 24);
}

/** Cung hoàng đạo 0…11 của mặt trời lúc nửa đêm đầu ngày. */
function sun(day) {
    const T = (day - 2451545.5 - 7 / 24) / 36525, T2 = T * T;
    const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2, L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
    const d = (1.9146 - 0.004817 * T - 0.000014 * T2) * sinD(M) + (0.019993 - 0.000101 * T) * sinD(2 * M) + 0.00029 * sinD(3 * M), L = L0 + d;
    return int((L - 360 * int(L / 360)) / 30) % 12;
}

function jd(d, m, y) {
    const a = int((14 - m) / 12), Y = y + 4800 - a, M = m + 12 * a - 3;
    return d + int((153 * M + 2) / 5) + 365 * Y + int(Y / 4) - int(Y / 100) + int(Y / 400) - 32045;
}

function month11(y) {
    const k = int((jd(31, 12, y) - 2415021) / 29.530588853), n = newMoon(k);
    return sun(n) >= 9 ? newMoon(k - 1) : n;
}

function leapOffset(a) {
    const k = int((a - 2415021.076998695) / 29.530588853 + 0.5);
    let i = 1, last, arc = sun(newMoon(k + i));
    do {
        last = arc;
        i++;
        arc = sun(newMoon(k + i));
    } while (arc !== last && i < 14);
    return i - 1;
}

/** Đổi ngày dương sang âm. */
export function lunar(d, m, y) {
    const n = jd(d, m, y), k = int((n - 2415021.076998695) / 29.530588853);
    let start = newMoon(k + 1);
    if (start > n)
        start = newMoon(k);
    if (start > n)
        start = newMoon(k - 1);
    let a = month11(y), b = a;
    if (a >= start)
        a = month11(y - 1);
    else
        b = month11(y + 1);
    const diff = int((start - a) / 29);
    let month = diff + 11, leap = false;
    if (b - a > 365) {
        const o = leapOffset(a);
        if (diff >= o) {
            month = diff + 10;
            leap = diff === o;
        }
    }
    if (month > 12)
        month -= 12;
    return {day: n - start + 1, month, leap};
}
