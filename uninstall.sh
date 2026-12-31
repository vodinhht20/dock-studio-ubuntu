#!/bin/bash
# Tắt và gỡ Dock Studio. Ubuntu Dock tự hiện lại. Thêm --purge để xoá cả thiết lập và thú nuôi.
set -euo pipefail
UUID='dock-studio@vodinhht20.github.io'
gnome-extensions disable "$UUID" 2>/dev/null || true
sleep 1
rm -rf "${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$UUID"
if [[ "${1:-}" == --purge ]]; then
  dconf reset -f /org/gnome/shell/extensions/dock-studio/
  rm -rf "${XDG_STATE_HOME:-$HOME/.local/state}/dock-studio"
fi
echo "Đã gỡ Dock Studio."
