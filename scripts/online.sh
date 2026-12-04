#!/usr/bin/env bash
# Online-kan EventArt dari laptop lewat Cloudflare quick tunnel (gratis).
#
# Alamat trycloudflare berganti setiap kali tunnel dinyalakan, jadi teman-teman
# cukup memegang satu link tetap: https://zeonplay.github.io/Event-Art/
# Halaman itu (branch gh-pages) otomatis diarahkan ke alamat tunnel yang sedang aktif.
#
# Pakai:   npm run online        (server EventArt harus sudah jalan: npm start)
# Berhenti: Ctrl+C  -> halaman pengalih berganti menjadi "EventArt sedang offline".

set -euo pipefail

AKAR="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-3000}"
LINK_TETAP="https://zeonplay.github.io/Event-Art/"
POHON="$AKAR/.gh-pages"          # salinan kerja branch gh-pages (diabaikan git)
LOG="$(mktemp -t eventart-tunnel.XXXXXX)"
TUNNEL_PID=""

cd "$AKAR"

# ---------- Halaman di branch gh-pages ----------

siapkan_pohon() {
  if [ -d "$POHON/.git" ] || [ -f "$POHON/.git" ]; then
    git -C "$POHON" pull --quiet --ff-only origin gh-pages || true
    return
  fi
  git fetch --quiet origin gh-pages 2>/dev/null || true
  if git show-ref --quiet refs/remotes/origin/gh-pages; then
    git worktree add --quiet "$POHON" -B gh-pages origin/gh-pages
  else
    # Pertama kali: branch kosong tanpa riwayat kode EventArt
    git worktree add --quiet --detach "$POHON"
    git -C "$POHON" checkout --quiet --orphan gh-pages
    git -C "$POHON" rm -rf --quiet . 2>/dev/null || true
  fi
}

tulis_halaman() {   # $1 = alamat tunnel, atau kosong untuk halaman offline
  local tujuan="$1"
  cp "$AKAR/public/assets/logo.svg" "$POHON/logo.svg"
  cp "$AKAR/public/assets/og.png" "$POHON/og.png"
  touch "$POHON/.nojekyll"
  local kepala='<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<link rel="icon" href="logo.svg" type="image/svg+xml">
<meta property="og:type" content="website"><meta property="og:site_name" content="EventArt">
<meta property="og:title" content="EventArt — Acara kreatif, lomba, dan tiket QR">
<meta property="og:description" content="Temukan acara kreatif di Indonesia, daftar lomba atau stan, bayar lewat QRIS, dan dapatkan tiket QR.">
<meta property="og:image" content="'"$LINK_TETAP"'og.png"><meta name="twitter:card" content="summary_large_image">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c0e13;color:#eef0f5;font:16px/1.5 system-ui,sans-serif;text-align:center;padding:24px}
img{width:64px;height:64px}h1{font-size:20px;margin:16px 0 4px}p{margin:0;color:#a3a9b8}a{color:#5c9bff}</style>'
  if [ -n "$tujuan" ]; then
    cat > "$POHON/index.html" <<HTML
<!doctype html><html lang="id"><head>$kepala
<title>EventArt</title>
<meta http-equiv="refresh" content="0; url=$tujuan/">
<script>location.replace("$tujuan/" + location.hash)</script>
</head><body><main><img src="logo.svg" alt=""><h1>Membuka EventArt…</h1>
<p>Kalau tidak terbuka otomatis, <a href="$tujuan/">klik di sini</a>.</p></main></body></html>
HTML
  else
    cat > "$POHON/index.html" <<HTML
<!doctype html><html lang="id"><head>$kepala
<title>EventArt sedang offline</title>
</head><body><main><img src="logo.svg" alt=""><h1>EventArt sedang offline</h1>
<p>Server sedang dimatikan. Coba buka link ini lagi nanti.</p></main></body></html>
HTML
  fi
  cp "$POHON/index.html" "$POHON/404.html"
}

terbitkan() {   # $1 = pesan commit
  git -C "$POHON" add -A
  if git -C "$POHON" diff --cached --quiet; then return; fi
  git -C "$POHON" commit --quiet -m "$1"
  git -C "$POHON" push --quiet origin gh-pages
}

# ---------- Berhenti ----------

berhenti() {
  trap - INT TERM EXIT
  echo
  [ -n "$TUNNEL_PID" ] && kill "$TUNNEL_PID" 2>/dev/null || true
  echo "Tunnel dimatikan. Mengganti halaman pengalih menjadi 'sedang offline'..."
  tulis_halaman "" && terbitkan "EventArt offline" || echo "Gagal memperbarui GitHub Pages (cek koneksi)."
  rm -f "$LOG"
  echo "Selesai."
}

# ---------- Mulai ----------

if ! curl -s -o /dev/null --max-time 3 "http://localhost:$PORT/"; then
  echo "Server EventArt belum jalan di port $PORT. Jalankan dulu di terminal lain: npm start"
  exit 1
fi

siapkan_pohon
trap berhenti INT TERM EXIT

echo "Menyalakan Cloudflare Tunnel..."
cloudflared tunnel --no-autoupdate --url "http://localhost:$PORT" >"$LOG" 2>&1 &
TUNNEL_PID=$!

ALAMAT=""
for _ in $(seq 1 60); do
  ALAMAT="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG" | head -1 || true)"
  [ -n "$ALAMAT" ] && break
  kill -0 "$TUNNEL_PID" 2>/dev/null || { echo "cloudflared berhenti:"; cat "$LOG"; exit 1; }
  sleep 1
done
[ -n "$ALAMAT" ] || { echo "Alamat tunnel tidak muncul dalam 60 detik:"; cat "$LOG"; exit 1; }

tulis_halaman "$ALAMAT"
terbitkan "Arahkan ke $ALAMAT"

echo
echo "EventArt online."
echo "  Link untuk dibagikan : $LINK_TETAP"
echo "  Alamat tunnel        : $ALAMAT"
echo "  (GitHub Pages butuh sekitar 1 menit untuk memakai alamat baru)"
echo
echo "Biarkan terminal ini terbuka. Tekan Ctrl+C untuk mematikan."
wait "$TUNNEL_PID"
