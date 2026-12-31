#!/bin/bash
# Chạy thử Dock Studio trong một GNOME Shell riêng, không đụng phiên đang dùng.
#   smoke.sh THU_MUC_KET_QUA kịch_bản[,kịch_bản…] [WxH …]
# DS_SET="khoá=giá_trị;…" đặt sẵn thiết lập, DS_LIMIT giới hạn số giây, DS_SOAK số giây chạy bền.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$(mkdir -p "$1" && cd "$1" && pwd)"; TESTS="$2"; shift 2
MON=(); for m in "${@:-1920x1080}"; do MON+=(--virtual-monitor "$m"); done
H="$(mktemp -d "${TMPDIR:-/tmp}/ds-box.XXXXXX")"
trap 'fusermount -uz "$H/run/gvfs" 2>/dev/null || true; fusermount -uz "$H/run/doc" 2>/dev/null || true; rm -rf "$H"' EXIT
mkdir -p "$H"/{run,Desktop,.config,.cache,.local/share/gnome-shell/extensions}; chmod 700 "$H/run"
export DS_OUT="$OUT"
BOX=(env -i PATH=/usr/bin:/bin HOME="$H" USER="$USER" LANG=vi_VN.UTF-8 XDG_RUNTIME_DIR="$H/run" XDG_CONFIG_HOME="$H/.config"
  XDG_DATA_HOME="$H/.local/share" XDG_CACHE_HOME="$H/.cache" XDG_STATE_HOME="$H/.local/state" XDG_DATA_DIRS=/usr/share/ubuntu:/usr/local/share:/usr/share
  XDG_CURRENT_DESKTOP=ubuntu:GNOME XDG_SESSION_TYPE=wayland GNOME_SHELL_SESSION_MODE=ubuntu NO_AT_BRIDGE=1 GIO_USE_VFS=local GIO_USE_VOLUME_MONITOR=unix
  DS_OUT="$OUT" DS_TEST="$TESTS" DS_SET="${DS_SET:-}" DS_WAIT="${DS_WAIT:-1200}" DS_SOAK="${DS_SOAK:-60}" DS_PETS="${DS_PETS:-1}" DS_OFFLINE="${DS_OFFLINE:-}")
[[ -n "${DS_OFFLINE:-}" ]] && BOX+=(DS_WEATHER_URL=http://127.0.0.1:9/khong-co)
"${BOX[@]}" "$HERE/../install.sh" >/dev/null
cp -r "$HERE/harness" "$H/.local/share/gnome-shell/extensions/ds-harness@test"
cat > "$H/go.sh" <<'G'
S=(--schemadir "$HOME/.local/share/gnome-shell/extensions/dock-studio@vodinhht20.github.io/schemas" set org.gnome.shell.extensions.dock-studio)
gsettings set org.gnome.shell favorite-apps "['org.gnome.Nautilus.desktop','org.gnome.Terminal.desktop','org.gnome.TextEditor.desktop','google-chrome.desktop','code.desktop','org.gnome.Settings.desktop','libreoffice-calc.desktop','org.gnome.Calculator.desktop']"
gsettings set org.gnome.shell welcome-dialog-last-shown-version 999
gsettings set org.gnome.shell enabled-extensions "['dock-studio@vodinhht20.github.io','ds-harness@test']"
gsettings set org.gnome.desktop.session idle-delay 0
gsettings set org.gnome.desktop.background picture-uri ''
gsettings set org.gnome.desktop.background primary-color '#5b7a8c'
IFS=';' read -ra KV <<< "$DS_SET"
for kv in "${KV[@]}"; do [[ -n "$kv" ]] && gsettings "${S[@]}" "${kv%%=*}" "${kv#*=}"; done
[[ "$DS_TEST" == *widgets* && -z "$DS_OFFLINE" ]] && gjs "$HOME/.local/share/gnome-shell/extensions/ds-harness@test/player.js" &
[[ "$DS_TEST" == hung ]] && gjs "$HOME/.local/share/gnome-shell/extensions/ds-harness@test/player.js" hang &
[[ "$DS_TEST" == prefs ]] && dbus-update-activation-environment WAYLAND_DISPLAY=ds-test
if [[ "$DS_TEST" == light ]]; then
  # Giết shell giữa chừng như khi sập thật, rồi mở lại với cùng thư mục nhà.
  DS_TEST=wait gnome-shell --headless --no-x11 --mode=ubuntu --wayland-display=ds-test "$@" & sleep 7
  kill -9 $!; wait $! 2>/dev/null
  ls "$HOME/.local/state/dock-studio"
fi
exec gnome-shell --headless --no-x11 --mode=ubuntu --wayland-display=ds-test "$@"
G
set +e
timeout -k 5 "${DS_LIMIT:-70}" "${BOX[@]}" dbus-run-session -- bash "$H/go.sh" "${MON[@]}" > "$OUT/log.txt" 2>&1
set -e
grep '^DS| ' "$OUT/log.txt" | cut -c5- || true
echo "--- lỗi trong log"
grep -A8 -E 'JS ERROR|Dock Studio \[|CRITICAL|WARNING|Segmentation' "$OUT/log.txt" | grep -E 'dock-studio@|Dock Studio \[|Segmentation' | grep -v 'lỗi cố ý' | sed -E 's/[0-9]+:[0-9:.]+:?//; s#file:///tmp/[^ ]*extensions/##' | sort | uniq -c | sort -rn | head -12 || true
grep -q '^DS| HET' "$OUT/log.txt" || { echo "FAIL kịch bản không chạy tới cuối"; exit 1; }
! grep -q '^DS| FAIL' "$OUT/log.txt"
