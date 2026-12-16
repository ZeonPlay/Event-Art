#!/usr/bin/env bash
# Pasang EventArt di laptop Linux: menyala sendiri saat laptop hidup, dan ada aplikasinya di menu.
#
# Pakai:    npm run pasang             (aman dijalankan lagi, mis. setelah folder dipindah)
#           npm run pasang -- copot    (lepas layanan dan aplikasinya; data situs tidak disentuh)

set -euo pipefail
FOLDER="$(cd "$(dirname "$0")/.." && pwd)"
UNIT="$HOME/.config/systemd/user"
APLIKASI="$HOME/.local/share/applications/eventart.desktop"
IKON="$HOME/.local/share/icons/hicolor/scalable/apps/eventart.svg"
LAYANAN=(eventart.service eventart-online.service)

if [ "${1:-}" = copot ]; then
  systemctl --user disable --now "${LAYANAN[@]}" || true
  rm -f "${LAYANAN[@]/#/$UNIT/}" "$APLIKASI" "$IKON"
  systemctl --user daemon-reload
  echo "Layanan dan aplikasi dilepas. Situs sekarang dijalankan manual: npm start, lalu npm run online."
  exit
fi

NODE="$(command -v node)"; CLOUDFLARED="$(command -v cloudflared)"
/usr/bin/python3 -c 'import PyQt6' 2>/dev/null || { echo "Aplikasinya butuh PyQt6: sudo pacman -S python-pyqt6"; exit 1; }
isi() { sed -e "s|@FOLDER@|$FOLDER|g" -e "s|@NODE@|$NODE|g" -e "s|@CLOUDFLARED@|$CLOUDFLARED|g" "$FOLDER/aplikasi/$1"; }

mkdir -p "$UNIT" "$(dirname "$APLIKASI")" "$(dirname "$IKON")"
for nama in "${LAYANAN[@]}"; do isi "$nama" > "$UNIT/$nama"; done
isi eventart.desktop > "$APLIKASI"
cp "$FOLDER/public/assets/logo.svg" "$IKON"
systemctl --user daemon-reload
systemctl --user enable "${LAYANAN[@]}"
# Tanpa ini, layanan baru menyala setelah login.
loginctl enable-linger || echo "Belum bisa menyala sebelum login. Jalankan: sudo loginctl enable-linger $USER"

# Server yang dinyalakan manual harus berhenti dulu, karena port-nya sama.
if curl -s -o /dev/null --max-time 3 http://127.0.0.1:3000/ && ! systemctl --user -q is-active eventart.service; then
  echo "EventArt masih dijalankan manual. Hentikan dengan Ctrl+C, lalu: systemctl --user start ${LAYANAN[*]}"
  exit
fi
systemctl --user restart "${LAYANAN[@]}"
echo "Selesai. Buka aplikasi EventArt dari menu."
