#!/usr/bin/env bash
# Online-kan EventArt dari laptop di https://eventart.my.id lewat Cloudflare Tunnel (gratis).
#
# Pakai:    npm run online        (server EventArt harus sudah jalan: npm start)
# Berhenti: Ctrl+C
#
# Persiapan sekali per laptop:
#   cloudflared tunnel login
#   cloudflared tunnel create eventart
#   cloudflared tunnel route dns eventart eventart.my.id
#   cloudflared tunnel route dns eventart www.eventart.my.id
# Kredensialnya tersimpan di ~/.cloudflared/ dan tidak boleh masuk git.

set -euo pipefail

PORT="${PORT:-3000}"
TUNNEL="eventart"
ALAMAT="https://eventart.my.id"

if ! curl -s -o /dev/null --max-time 3 "http://127.0.0.1:$PORT/"; then
  echo "Server EventArt belum jalan di port $PORT. Jalankan dulu di terminal lain: npm start"
  exit 1
fi

echo "EventArt sedang disambungkan ke $ALAMAT"
echo "Biarkan terminal ini terbuka. Tekan Ctrl+C untuk mematikan."
echo
exec cloudflared tunnel --no-autoupdate --loglevel warn run --url "http://127.0.0.1:$PORT" "$TUNNEL"
