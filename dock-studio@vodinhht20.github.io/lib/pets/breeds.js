// Thông số từng loài, chép từ Critter.swift. Không đụng tới thư viện của shell để cửa sổ Cài đặt dùng chung được.
export const KINDS = {
    tabby: {title: 'Mèo mướp', name: 'Mướp'}, calico: {title: 'Mèo tam thể', name: 'Vện'}, corgi: {title: 'Corgi', name: 'Bánh Mì'},
    phuquoc: {title: 'Chó Phú Quốc', name: 'Mực'}, fox: {title: 'Cáo đỏ', name: 'Lửa'}, rabbit: {title: 'Thỏ nâu', name: 'Cà Rốt'},
    capy: {title: 'Capybara', name: 'Bưởi'}, duck: {title: 'Vịt cổ xanh', name: 'Cạc'},
};
export const MAX = 3;

/** Đọc danh sách thú từ thiết lập; bỏ mục hỏng thay vì báo lỗi. */
export function readPets(settings) {
    let list = [];
    try {
        list = JSON.parse(settings.get_string('pets'));
    } catch {
        list = [];
    }
    const seen = new Set();
    return (Array.isArray(list) ? list : []).filter(p => p && KINDS[p.kind] && typeof p.id === 'string' && !seen.has(p.id) && seen.add(p.id))
        .slice(0, MAX).map(p => ({id: p.id, kind: p.kind, name: String(p.name || KINDS[p.kind].name).slice(0, 16)}));
}

const base = {
    L: 34, step: 10, speed: 22, size: 0.96, reach: 27, neck: [9.4, 15.4], big: 1.14, front: [11.4, 21.2], hind: [24.9, 21.2], leg: 8.4, far: 3.1, belly: 24.6,
    tail: [26.6, 13.8], eye: [6.5, 11.6], er: [0.86, 1.32], blush: [8.9, 14.1], mouth: [3.6, 14.4], legLen: 8.2,
};
const breed = o => {
    const b = {...base, ...o};
    b.ground = b.front[1] + b.leg;
    return b;
};
export const BREEDS = {
    tabby: breed({}), calico: breed({}), fox: breed({step: 11, speed: 28, tail: [23.4, 17.4]}),
    corgi: breed({step: 7, speed: 24, size: 1, reach: 28, neck: [9.6, 12.6], big: 1.2, front: [9.7, 20], hind: [24.7, 20.4], leg: 5.6, belly: 22.4, tail: [25.6, 14.6], eye: [7.4, 9.5], er: [0.8, 1.2], blush: [8.6, 11.9], mouth: [4.2, 12.6], legLen: 5.4}),
    phuquoc: breed({step: 12, speed: 32, size: 0.98, reach: 28, neck: [9.6, 12.6], big: 1.12, front: [9.7, 20], hind: [24.9, 20.4], leg: 9, belly: 22.6, tail: [25.8, 12.8], eye: [7.4, 9.5], er: [0.8, 1.2], blush: [8.8, 12], mouth: [4.2, 12.6], legLen: 8.6}),
    rabbit: breed({L: 24, step: 16, speed: 32, size: 0.84, neck: [11, 16], big: 1.04, front: [11, 21], leg: 8.7, tail: [27, 14], eye: [7.4, 12.7], er: [0.95, 1.2], blush: [8.6, 15.8], mouth: [4.4, 16.6]}),
    capy: breed({L: 36, step: 6, speed: 14, size: 1, reach: 30, neck: [12, 16], big: 1.1, front: [13.2, 24.4], hind: [25.8, 24.4], leg: 5.2, far: 2.6, belly: 26.2, eye: [9.7, 11.9], er: [0.8, 0.95], blush: [10.8, 14.6], mouth: [5.6, 16.9], legLen: 4.6}),
    duck: breed({L: 20, step: 7, speed: 14, size: 0.76, reach: 28, neck: [8.6, 15], big: 1, front: [15, 26.6], hind: [18, 26.6], leg: 6.4, belly: 29.8, eye: [10.3, 6.3], er: [0.8, 0.95], blush: [11.2, 8.4], mouth: [4, 8]}),
};
export const isDog = k => k === 'corgi' || k === 'phuquoc';
export const isCat = k => k === 'tabby' || k === 'calico';
