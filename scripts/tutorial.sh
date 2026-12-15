#!/usr/bin/env bash
# Buka tutorial maskot di browser, walaupun sudah pernah dilihat.
#
# Pakai:    npm run tutorial                     (tutorial umum)
#           npm run tutorial -- penyelenggara    (masuk dulu dengan akun penyelenggara)
#           npm run tutorial -- admin            (masuk dulu dengan akun admin)
#
# Server yang sudah jalan dipakai. Kalau belum, server dinyalakan di terminal ini (Ctrl+C untuk berhenti).

set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${PORT:-$(sed -n 's/^PORT=\([0-9]*\).*/\1/p' .env 2>/dev/null | tail -1)}"
PORT="${PORT:-3000}"
ALAMAT="http://localhost:$PORT/?tutorial${1:+=$1}"
if [ "${1:-}" = admin ]; then ALAMAT="http://localhost:$PORT/admin/?tutorial"; fi

hidup() { curl -s -o /dev/null --max-time 3 "http://127.0.0.1:$PORT/"; }
buka() { echo "Tutorial: $ALAMAT"; xdg-open "$ALAMAT" >/dev/null 2>&1 || echo "Buka alamat itu di browser."; }

if hidup; then buka; exit; fi

echo "Server belum jalan, dinyalakan dulu..."
( for _ in $(seq 40); do sleep 0.5; if hidup; then buka; exit; fi; done ) &
exec npm start
