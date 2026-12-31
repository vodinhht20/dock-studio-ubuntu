# Dock Studio cho Ubuntu

Thay dock của Ubuntu bằng một dock có phong cảnh động, tiện ích và thú nuôi. Miễn phí.

> **Bản cộng đồng cho Ubuntu**, chuyển thể từ [Dock Studio](https://github.com/kiichingo/dock-studio) cho macOS của [kiichingo](https://github.com/kiichingo), với sự đồng ý của tác giả. Đây không phải bản chính thức: lỗi của bản Ubuntu xin báo ở repo này.

![Giao diện Cầu Rồng](docs/cau-rong.png)

![Giao diện Hồ Gươm](docs/ho-guom.png)

![Giao diện Tết](docs/tet.png)

![Giao diện Tàu Thống Nhất](docs/tau-thong-nhat.png)

Chạy trên Ubuntu 24.04 với GNOME Shell 46, dưới dạng extension.

## Cài

```bash
git clone https://github.com/vodinhht20/dock-studio-ubuntu.git
cd dock-studio-ubuntu
./install.sh --enable
```

Không cần `sudo`. Trên Wayland, đăng xuất rồi đăng nhập lại để dock hiện ra. Chỉnh giao diện, tiện ích và thú trong phần cài đặt của extension:

```bash
gnome-extensions prefs dock-studio@vodinhht20.github.io
```

## Có gì

- **Dock:** dùng chung danh sách app ghim với GNOME, hiện app đang chạy, kéo để đổi chỗ, phóng to khi rê chuột, thùng rác, nút mọi ứng dụng. Bấm giữa hoặc Ctrl + bấm để mở cửa sổ mới.
- **Ẩn hiện:** né cửa sổ, luôn hiện, tự ẩn.
- **Giao diện:** Cầu Rồng, Hồ Gươm, Tết, Tàu Thống Nhất, Mực. Mở càng nhiều app, tàu càng dài, từ hai tới tám toa.
- **Tiện ích:** đồng hồ kèm âm lịch, nhạc, thời tiết, tình trạng máy, hẹn giờ tập trung.
- **Thú nuôi:** tám loài, nuôi tối đa ba con. Bấm để vuốt ve, chuột phải để cho ăn và cho ngủ.

Chưa có so với bản macOS: các giao diện khác, trò chơi của thú, bảng nhớ tạm, hạn mức AI, không gian làm việc, số thông báo, chụp màn hình và tự cập nhật.

## Ubuntu Dock

Dock Studio chỉ tạm dừng Ubuntu Dock trong bộ nhớ, không sửa thiết lập của nó. Tắt hoặc gỡ Dock Studio, hay khi dock gặp lỗi, Ubuntu Dock tự hiện lại. Nếu lần trước dock không chạy êm được một phút, lần sau nó mở ở chế độ nhẹ: giao diện Mực, không thú.

## Gỡ

```bash
./uninstall.sh
```

Thêm `--purge` để xoá cả thiết lập và thú nuôi. Nếu không vào được màn hình làm việc, mở `Ctrl+Alt+F3`, đăng nhập rồi xoá thư mục `~/.local/share/gnome-shell/extensions/dock-studio@vodinhht20.github.io`.

## Dữ liệu gửi ra ngoài

Chỉ có tiện ích thời tiết gọi mạng: gửi toạ độ thành phố đã chọn tới Open-Meteo 30 phút một lần, và tên thành phố khi tìm trong Cài đặt. Tắt tiện ích thời tiết thì không còn yêu cầu nào.

## Phát triển

`tools/smoke.sh` chạy extension trong một GNOME Shell riêng, không đụng phiên đang dùng:

```bash
tools/smoke.sh /tmp/ds hide,click 1920x1080
```

Tham số lần lượt là thư mục kết quả, các kịch bản, rồi kích thước từng màn hình ảo. Kịch bản nằm trong `tools/harness/extension.js`: `basic`, `cycle`, `manager`, `lock`, `fault`, `light`, `hide`, `click`, `monitors`, `widgets`, `pets`, `prefs`, `scene`, `sheet`, `hung`, `perf`, `prof`, `soak`; `control` và `idle` là bài đối chứng.

| Thư mục | Nội dung |
| --- | --- |
| `lib/safety.js` | Gom timer và tín hiệu, tự tắt phần bị lỗi, trả Ubuntu Dock |
| `lib/dock.js`, `lib/items.js` | Khung dock, ẩn hiện, biểu tượng, kéo thả |
| `lib/scene/` | Bộ vẽ Cairo và các cảnh |
| `lib/pets/`, `lib/widgets/` | Thú nuôi, tiện ích |

GNOME phải duyệt mọi actor ở mỗi lượt vẽ, nên phần tĩnh gộp vào một tấm ảnh, vật nhiều khung hình dùng `Strip` để trượt một dải ảnh có sẵn. Tránh `show`/`hide` hay thêm actor trong lúc cảnh đang chạy.

## Nguồn và giấy phép

- **Cảnh và thú** chuyển thể từ [kiichingo/dock-studio](https://github.com/kiichingo/dock-studio). Tác giả [đồng ý cho dùng lại](https://github.com/kiichingo/dock-studio/pull/1) với điều kiện: phát hành miễn phí, ghi nguồn kèm link về repo gốc, và ghi rõ đây là bản cộng đồng cho Ubuntu. Ai dùng lại phần này cần xin phép tác giả gốc.
- **Hình thú và rùa** lấy từ [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) của Microsoft, giấy phép MIT ([bản gốc](dock-studio@vodinhht20.github.io/assets/LICENSE-fluent-emoji.txt)).

Dự án cá nhân, không liên quan tới Canonical, GNOME hay các thương hiệu có biểu tượng xuất hiện trong ảnh.
