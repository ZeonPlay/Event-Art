/* Maskot EventArt: ikon situs yang melayang dengan dua tangan bulat. Tanpa wajah: emosinya lewat gerak
   badan, tangan, dan simbol ala anime. Semua gerak memakai pegas, jadi pindah emosi selalu mulus. */

const BIRU = '#8ec5ff', KUNING = '#ffd24d', MERAH = '#ff5a4f', PINK = '#ff8fc0', ORANYE = '#ff9a5c', TEPI = '#0a1633';

/* ---------- Simbol emosi ---------- */
const isi = (d, warna) => `<path d="${d}" fill="${warna}" stroke="${TEPI}" stroke-width="6" stroke-linejoin="round" paint-order="stroke"/>`;
const garis = (d, warna, tebal = 6) => [[TEPI, tebal + 6], [warna, tebal]]
  .map(([w, t]) => `<path d="${d}" fill="none" stroke="${w}" stroke-width="${t}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
/** Letakkan simbol di (x, y) dengan gerak `gerak` (kelas mk-* di maskot.css). */
const taruh = (x, y, gerak, gambar, { skala = 1, putar = 0, tunda = 0 } = {}) =>
  `<g transform="translate(${x} ${y}) rotate(${putar}) scale(${skala})"><g class="mk-${gerak}" style="animation-delay:${tunda}s">${gambar}</g></g>`;

const HATI = 'M0 12C-19-2-15-15-7-15-3-15 0-12 0-9 0-12 3-15 7-15 15-15 19-2 0 12Z';
const KILAU = 'M0-15Q2-2 15 0 2 2 0 15-2 2-15 0-2-2 0-15Z';
const TETES = 'M0-13C6-4 9 0 9 5A9 9 0 0 1-9 5C-9 0-6-4 0-13Z';
const API = 'M1-22C5-12 15-6 15 6A15 15 0 0 1-15 6C-15-1-11-5-9-11-6-7-3-8 1-22Z';
const nada = garis('M-5 9V-11L9-14V6', BIRU, 4) + `<g fill="${BIRU}" stroke="${TEPI}" stroke-width="3" paint-order="stroke"><circle cx="-9" cy="9" r="5"/><circle cx="5" cy="6" r="5"/></g>`;
const seru = isi('M-8-34H8L4 5H-4Z', MERAH) + isi('M-6 18a6 6 0 1 0 12 0a6 6 0 1 0-12 0Z', MERAH);
const tanya = garis('M-11-15a11 11 0 1 1 17 9c-5 3-6 5-6 9', KUNING, 8) + isi('M-5 17a5 5 0 1 0 10 0a5 5 0 1 0-10 0Z', KUNING);
const urat = garis('M-6-19v8q0 5-5 5h-8M6-19v8q0 5 5 5h8M-19 6h8q5 0 5 5v8M19 6h-8q-5 0-5 5v8', MERAH, 6);
const asap = `<g fill="#fff" stroke="${TEPI}" stroke-width="5" paint-order="stroke"><path d="M-12 6a7 7 0 0 1 2-13 9 9 0 0 1 16-1 7 7 0 0 1 5 14Z"/></g>`;
const lampu = isi('M-7 12V8C-20-2-14-21 0-21S20-2 7 8v4Z', KUNING) + isi('M-6 15H6V21H-6Z', '#e9edf5');
const sinar = [-70, -35, 0, 35, 70].map(a => `<g transform="rotate(${a}) translate(0 -33)">${garis('M0 0V-8', KUNING, 4)}</g>`).join('');
const balon = `<path d="M-30-17h60a17 17 0 0 1 0 34H-12L-26 29-24 17h-6a17 17 0 0 1 0-34Z" fill="#fff" stroke="${TEPI}" stroke-width="4" stroke-linejoin="round"/>`
  + [-18, 0, 18].map((x, i) => `<g transform="translate(${x} 0)"><circle class="mk-titik" style="animation-delay:${i * .18}s" r="5" fill="${TEPI}"/></g>`).join('');
const awan = `<path d="M-32 10a13 13 0 0 1 4-25 19 19 0 0 1 35-5 15 15 0 0 1 23 11 10 10 0 0 1-2 19Z" fill="#7d8aa8" stroke="${TEPI}" stroke-width="5" paint-order="stroke"/>`;
const huruf = garis('M-7-7H7L-7 7H7', BIRU, 5);

const pegang = { x: 0, y: 0, r: 0, sx: 1, sy: 1, lx: 40, ly: 126, rx: 160, ry: 126, p: 1 };
const { sin, cos, abs, max, PI } = Math;

/* ---------- Emosi: `pose(t)` memberi sasaran tiap bagian, `simbol` digambar sekali saat emosi dimulai ----------
   x/y/r/sx/sy = badan, lx/ly dan rx/ry = tangan kiri dan kanan, p = bukaan lipatan oranye. */
export const EMOSI = {
  tenang: { pose: t => ({ y: sin(t * 2) * 5, r: sin(t) * 2, ly: 126 + sin(t * 2 - .8) * 6, ry: 126 + sin(t * 2 - 1.1) * 6, p: 1 + sin(t * 2) * .04 }) },
  sapa: {
    pose: t => ({ y: sin(t * 3) * 4, r: 5 + sin(t * 4.5) * 4, rx: 164 + sin(t * 10) * 14, ry: 58 + abs(cos(t * 10)) * -5, p: 1.08 }),
    simbol: taruh(40, 52, 'kelip', isi(KILAU, KUNING)) + taruh(22, 78, 'kelip', isi(KILAU, '#fff'), { skala: .55, tunda: .5 })
  },
  senang: {
    pose: t => { const h = abs(sin(t * 5)); return { y: 5 - h * 28, sx: 1.1 - h * .15, sy: .88 + h * .2, r: sin(t * 5) * 6, lx: 40, rx: 160, ly: 88 - h * 22, ry: 88 - h * 22, p: .95 + h * .3 }; },
    simbol: taruh(28, 46, 'apung', nada) + taruh(172, 48, 'apung', nada, { tunda: .7 }) + taruh(150, 24, 'kelip', isi(KILAU, KUNING), { tunda: .3 }) + taruh(56, 20, 'kelip', isi(KILAU, PINK), { skala: .7, tunda: .8 })
  },
  kaget: {
    pose: t => t < .22 ? { y: -46, sx: .82, sy: 1.26, lx: 22, rx: 178, ly: 70, ry: 70, p: 1.5 }
      : { x: sin(t * 45) * max(0, 1.2 - t) * 3, y: -4 + sin(t * 2) * 2, sy: 1.05, sx: .97, lx: 28, rx: 172, ly: 92, ry: 92, p: 1.25 },
    simbol: taruh(100, 22, 'hentak', seru, { skala: 1.05 }) + [[-50, 52, 36], [50, 148, 36]].map(([a, x, y]) => taruh(x, y, 'kejut', garis('M0 0V-16', KUNING, 5), { putar: a, tunda: .08 })).join('')
  },
  marah: {
    pose: t => ({ x: sin(t * 38) * 2.2, y: 6 - max(0, sin(t * 7)) * 7, r: sin(t * 7) * 3, sx: 1.07, sy: .94, lx: 34, rx: 166, ly: 118 - max(0, sin(t * 14)) * 16, ry: 118 - max(0, -sin(t * 14)) * 16, p: 1.3 }),
    simbol: taruh(144, 56, 'denyut', urat, { skala: 1.05 }) + taruh(50, 46, 'sembur', asap, { putar: -25 }) + taruh(96, 34, 'sembur', asap, { tunda: .45, skala: .8 })
  },
  bingung: {
    pose: t => ({ y: sin(t * 2) * 3, r: 12 + sin(t * 1.6) * 4, lx: 48, ly: 138, rx: 150 + sin(t * 9) * 3, ry: 66 + cos(t * 9) * 3, p: .9 }),
    simbol: taruh(66, 34, 'goyang', tanya) + taruh(34, 60, 'goyang', tanya, { skala: .6, putar: -18, tunda: .35 })
  },
  mikir: {
    pose: t => ({ y: sin(t * 1.5) * 4, r: -7 + sin(t * .9) * 3, lx: 62, ly: 148, rx: 116 + sin(t * 3) * 3, ry: 152, p: .95 }),
    simbol: taruh(146, 34, 'muncul', balon)
  },
  ide: {
    pose: t => t < .25 ? { y: -30, sy: 1.16, sx: .9, rx: 160, ry: 46, p: 1.3 } : { y: sin(t * 3) * 4, r: 4, lx: 44, ly: 138, rx: 160, ry: 60 + sin(t * 6) * 4, p: 1.1 },
    simbol: taruh(100, 30, 'hentak', `<g class="mk-kelip">${sinar}</g>${lampu}`)
  },
  sayang: {
    pose: t => ({ y: sin(t * 3) * 5, r: sin(t * 3) * 7, sx: 1 + sin(t * 6) * .03, sy: 1 + sin(t * 6) * .03, lx: 80 + sin(t * 3) * 4, rx: 120 + sin(t * 3) * 4, ly: 146, ry: 146, p: 1.05 }),
    simbol: taruh(146, 42, 'apung', isi(HATI, PINK)) + taruh(54, 46, 'apung', isi(HATI, MERAH), { skala: .7, tunda: .6 }) + taruh(100, 28, 'apung', isi(HATI, PINK), { skala: .85, tunda: 1.1 })
  },
  panik: {
    pose: t => ({ x: sin(t * 8) * 16, y: -abs(sin(t * 16)) * 7, r: cos(t * 8) * 8, lx: 38 + sin(t * 8) * 10, rx: 162 + sin(t * 8) * 10, ly: 84 + sin(t * 26) * 18, ry: 84 - sin(t * 26) * 18, p: 1.2 }),
    simbol: taruh(44, 50, 'percik-kiri', isi(TETES, BIRU), { putar: -40 }) + taruh(156, 50, 'percik-kanan', isi(TETES, BIRU), { putar: 40, tunda: .2 }) + taruh(100, 34, 'percik', isi(TETES, BIRU), { skala: .8, tunda: .35 })
  },
  sedih: {
    pose: t => ({ y: 12 + sin(t * 1.3) * 2, r: -7 + sin(t * 1.3) * 2, sx: 1.06, sy: .88, lx: 52, rx: 148, ly: 158, ry: 158, p: .7 }),
    simbol: taruh(100, 40, 'awan', awan) + [72, 92, 112, 130].map((x, i) => taruh(x, 60, 'hujan', garis('M0 0v7', BIRU, 4), { tunda: i * .27 % .8 })).join('')
  },
  ngantuk: {
    pose: t => ({ y: 8 + sin(t * 1.2) * 6, r: 11 + sin(t * 1.2) * 4, sx: 1 - sin(t * 1.2) * .04, sy: .97 + sin(t * 1.2) * .05, lx: 56, rx: 146, ly: 152, ry: 152, p: .85 }),
    simbol: [0, .9, 1.8].map((tunda, i) => taruh(132 + i * 5, 52, 'zzz', huruf, { tunda, skala: 1.1 })).join('')
  },
  semangat: {
    pose: t => { const k = sin(t * 11); return { y: -abs(k) * 6, r: k * 6, sx: 1.04, sy: 1.03, lx: 44 + max(0, k) * 8, rx: 156 - max(0, -k) * 8, ly: 112 - max(0, k) * 52, ry: 112 - max(0, -k) * 52, p: 1.25 }; },
    simbol: taruh(62, 44, 'bara', isi(API, ORANYE), { skala: .8 }) + taruh(138, 44, 'bara', isi(API, ORANYE), { skala: .8, tunda: .15 }) + taruh(100, 34, 'bara', isi(API, MERAH) + `<path d="M0-5C3 1 7 3 7 9A7 7 0 0 1-7 9C-7 4-2 2 0-5Z" fill="${KUNING}"/>`, { skala: 1.15, tunda: .3 })
  },
  /* Menekan sesuatu di arah `arah`: tangannya ditarik dulu, lalu menjulur dan menahan. */
  tekan: {
    pose: (t, arah = 0) => {
      const j = t < .28 ? 52 : 108, dorong = t < .28 ? -8 : 14, tx = 100 + cos(arah) * j, ty = 112 + sin(arah) * j;
      const badan = { x: cos(arah) * dorong, y: sin(arah) * dorong, r: cos(arah) * dorong, p: 1.2 };
      return cos(arah) < 0 ? { ...badan, lx: tx, ly: ty, rx: 154, ry: 136 } : { ...badan, rx: tx, ry: ty, lx: 46, ly: 136 };
    }
  },
  /* `arah` dalam radian: 0 = kanan, PI/2 = bawah. Tangan terdekat menjulur dan mengetuk-ngetuk ke sana. */
  tunjuk: {
    pose: (t, arah = 0) => {
      const j = 78 + max(0, sin(t * 7)) * 14, tx = 100 + cos(arah) * j, ty = 112 + sin(arah) * j;
      const badan = { x: cos(arah) * 5, y: sin(arah) * 5 + sin(t * 2) * 2, r: cos(arah) * 9, p: 1.1 };
      return cos(arah) < 0 ? { ...badan, lx: tx, ly: ty, rx: 154, ry: 136 } : { ...badan, rx: tx, ry: ty, lx: 46, ly: 136 };
    },
    simbol: (arah = 0) => `<g transform="translate(${100 + cos(arah) * 112} ${112 + sin(arah) * 112}) rotate(${arah * 180 / PI + 90})">${[-38, 0, 38].map(a => `<g transform="rotate(${a})"><g class="mk-ketuk">${garis('M0-6V-15', KUNING, 5)}</g></g>`).join('')}</g>`
  }
};

let nomor = 0;

/** Buat maskot di dalam `wadah`. Posisi (x, y) adalah titik tengahnya, dalam piksel dari pojok kiri atas wadah. */
export function buatMaskot(wadah) {
  const id = `mkLipat${++nomor}`;
  const el = document.createElement('div');
  el.className = 'maskot';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="0 0 200 200">
    <defs>
      <linearGradient id="${id}" x1="46" y1="46" x2="36" y2="36" gradientUnits="userSpaceOnUse"><stop stop-color="#e2502b"/><stop offset="1" stop-color="#ffa27c"/></linearGradient>
      <radialGradient id="${id}t" cx=".38" cy=".32" r=".75"><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#a9c8ff"/></radialGradient>
    </defs>
    <ellipse data-b="bayang" cx="100" cy="188" rx="34" ry="5" fill="#000" opacity=".35"/>
    <g data-b="badan"><g transform="translate(58 70) scale(1.3125)">
      <path d="M16 0h32a16 16 0 0 1 16 16v12L28 64H16A16 16 0 0 1 0 48V16A16 16 0 0 1 16 0z" fill="#1f5fd6"/>
      <path d="M14.5 29h28A14.5 14.5 0 1 0 39 39" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      <g data-b="lipat"><path d="M61.5 25.5C48 29 39.5 32.5 35 35.5c-3 4.5-6.5 13-10 26z" fill="#0a2a6e" opacity=".45"/><path d="M64 28C50.5 31.5 42 35 37.5 38c-3 4.5-6.5 13-9.5 26z" fill="url(#${id})"/></g>
    </g></g>
    <g data-b="simbol"></g>
    ${['kiri', 'kanan'].map(b => `<circle data-b="${b}" r="14" fill="url(#${id}t)" stroke="${TEPI}" stroke-width="2.5"/>`).join('')}
  </svg>`;
  wadah.append(el);
  const b = Object.fromEntries([...el.querySelectorAll('[data-b]')].map(n => [n.dataset.b, n]));

  const kurangGerak = matchMedia('(prefers-reduced-motion: reduce)');
  const nilai = { ...pegang }, laju = Object.fromEntries(Object.keys(pegang).map(k => [k, 0]));
  const tempat = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
  let nama = 'tenang', arah = 0, mulai = performance.now(), lalu = mulai, bingkai = 0;

  function gambar() {
    const n = nilai, miring = max(-24, Math.min(24, tempat.vx * .022));
    const tarik = { x: max(-26, Math.min(26, tempat.vx * .03)), y: max(-26, Math.min(26, tempat.vy * .03)) };
    el.style.transform = `translate3d(${tempat.x}px, ${tempat.y}px, 0) translate(-50%, -50%)`;
    b.badan.setAttribute('transform', `translate(${100 + n.x} ${154 + n.y}) rotate(${n.r + miring}) scale(${n.sx} ${n.sy}) translate(-100 -154)`);
    // Lipatan membuka tegak lurus garis lipatnya, jadi tepinya tetap menempel di badan.
    b.lipat.setAttribute('transform', `translate(46 46) rotate(-45) scale(1 ${n.p}) rotate(45) translate(-46 -46)`);
    b.kiri.setAttribute('transform', `translate(${n.lx - tarik.x} ${n.ly - tarik.y})`);
    b.kanan.setAttribute('transform', `translate(${n.rx - tarik.x} ${n.ry - tarik.y})`);
    const jauh = Math.min(1, max(0, -n.y) / 60);
    b.bayang.setAttribute('transform', `translate(${100 + n.x} 188) scale(${1 - jauh * .5}) translate(-100 -188)`);
  }

  const sasaran = sekarang => ({ ...pegang, ...EMOSI[nama].pose((sekarang - mulai) / 1000, arah) });

  function langkah(sekarang) {
    const dt = Math.min(.034, max(0, (sekarang - lalu) / 1000)) / 4;
    lalu = sekarang;
    const s = sasaran(sekarang);
    for (let i = 0; i < 4; i++) {
      for (const k in nilai) {
        const tangan = k[1] === 'x' || k[1] === 'y' ? k[0] === 'l' || k[0] === 'r' : false;
        const kaku = tangan ? 260 : 420, redam = tangan ? 19 : 24;
        laju[k] += ((s[k] - nilai[k]) * kaku - laju[k] * redam) * dt;
        nilai[k] += laju[k] * dt;
      }
      for (const [p, v, t] of [['x', 'vx', 'tx'], ['y', 'vy', 'ty']]) {
        tempat[v] += ((tempat[t] - tempat[p]) * 70 - tempat[v] * 13) * dt;
        tempat[p] += tempat[v] * dt;
      }
    }
    gambar();
    bingkai = requestAnimationFrame(langkah);
  }

  /** Gerak dikurangi di perangkat: langsung ke pose akhir, tanpa animasi. */
  function diam() {
    Object.assign(nilai, { ...pegang, ...EMOSI[nama].pose(1, arah) });
    Object.assign(tempat, { x: tempat.tx, y: tempat.ty, vx: 0, vy: 0 });
    gambar();
  }
  function jalan() {
    cancelAnimationFrame(bingkai);
    lalu = performance.now();
    if (kurangGerak.matches) diam(); else bingkai = requestAnimationFrame(langkah);
  }
  kurangGerak.addEventListener('change', jalan);

  const maskot = {
    el,
    emosi(baru, opsi = {}) {
      if (!EMOSI[baru]) baru = 'tenang';
      nama = baru;
      arah = opsi.arah ?? 0;
      mulai = performance.now();
      const { simbol = '' } = EMOSI[nama];
      b.simbol.innerHTML = typeof simbol === 'function' ? simbol(arah) : simbol;
      if (kurangGerak.matches) diam();
      return maskot;
    },
    /** Terbang ke (x, y). `langsung` = tanpa terbang, misalnya saat layar diputar. */
    ke(x, y, langsung = false) {
      tempat.tx = x; tempat.ty = y;
      if (langsung) Object.assign(tempat, { x, y, vx: 0, vy: 0 });
      if (kurangGerak.matches) diam();
      return maskot;
    },
    hapus() {
      cancelAnimationFrame(bingkai);
      kurangGerak.removeEventListener('change', jalan);
      el.remove();
    }
  };
  jalan();
  return maskot;
}
