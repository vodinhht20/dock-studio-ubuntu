#!/bin/bash
# Cài Dock Studio cho người dùng hiện tại. Không cần sudo.
#   ./install.sh            chép vào ~/.local/share/gnome-shell/extensions
#   ./install.sh --enable   chép rồi bật luôn (có hiệu lực từ lần đăng nhập sau nếu là bản mới)
set -euo pipefail
cd "$(dirname "$0")"
UUID='dock-studio@vodinhht20.github.io'
DEST="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$UUID"
VER="$(gnome-shell --version | grep -oE '[0-9]+' | head -1)"
if [[ "$VER" != 46 ]]; then
  echo "Dock Studio mới hỗ trợ GNOME 46, máy này đang dùng GNOME $VER." >&2
  exit 1
fi
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cp -r "$UUID" "$TMP/ext"
glib-compile-schemas --strict "$TMP/ext/schemas"
mkdir -p "$(dirname "$DEST")"
rm -rf "$DEST"
mv "$TMP/ext" "$DEST"
echo "Đã chép vào $DEST"
if [[ "${1:-}" == --enable ]]; then
  # Từng gỡ hoặc tắt thì GNOME ghi tên vào disabled-extensions, danh sách này thắng danh sách bật.
  edit() {
    python3 -c 'import ast, sys
cur, uuid, op = sys.argv[1:]
l = [x for x in ast.literal_eval(cur.replace("@as ", "")) if x != uuid]
print(l + [uuid] if op == "add" else l)' "$(gsettings get org.gnome.shell "$1")" "$UUID" "$2"
  }
  gsettings set org.gnome.shell disabled-extensions "$(edit disabled-extensions drop)"
  gsettings set org.gnome.shell enabled-extensions "$(edit enabled-extensions add)"
  if [[ "$(gsettings get org.gnome.shell disable-user-extensions)" == true ]]; then
    echo "GNOME đang tắt mọi extension người dùng. Bật lại: gsettings set org.gnome.shell disable-user-extensions false" >&2
  fi
  echo "Đã bật. Trên Wayland, đăng xuất rồi đăng nhập lại để dock hiện ra."
fi
