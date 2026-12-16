/** Obrolan, kartu postingan, detail postingan, komentar, suka, simpan, ikuti, blokir, laporan. */
import { api, kirim, hapus, sedangLatihan } from '../core/api.js';
import { sesi, adalahSaya, adalahAdmin } from '../core/store.js';
import { escapeHtml, icon, lencana, actionIcon, createElement, toast, askReason, confirmDialog, mediaStyle, avatarHtml, tutupDenganKembali, skalaLayar, semburkan, gulirAngka, simpanGulir, tambahRiwayat, tutupModalHalaman } from '../core/dom.js';
import { alamatPostingan, alamatProfil, idPostingan } from '../core/alamat.js';
import { relatif } from '../core/waktu.js';
import { kerangka, gagalMuat } from '../core/kerangka.js';
import { inlineEventCard, bahasHtml, bangunHalamanAcara, isiHalamanAcara, ringkasanAcara, sukaAcaraBerubah } from './events.js';
import { requireLogin } from './auth.js';
import { stopScan } from './organizer.js';

const TAB_API = { 'for-you': 'untukmu', latest: 'terbaru', following: 'mengikuti' };
// Tab terakhir disimpan per tab browser, supaya tetap sama setelah refresh.
let activeFeedTab = (() => { try { const t = sessionStorage.getItem('eventart-tab-beranda'); return TAB_API[t] ? t : 'for-you'; } catch { return 'for-you'; } })();
let feedQuery = '';
let feedAcara = null;   // { id, judul }: hanya tampilkan postingan yang membahas acara ini
let feedRequest = 0;

let detailId = null;
let detailAcara = null;   // acara milik postingan yang dibuka (minimal { id }); kalau ada, yang tampil halaman acara
let replyOpen = null;
let replyDraft = '';
let mainDraft = '';

/** Semua postingan yang sedang tampil, per id, supaya aksi bisa memperbarui kartunya. */
const postIndex = new Map();
/**
 * Simpan postingan ke indeks. Postingan yang sudah ada diperbarui di objek yang sama (bukan diganti),
 * karena tombol suka/simpan/ikuti di kartu yang sudah tampil memegang objek itu. Kalau diganti,
 * klik pertama setelah membuka detail lalu kembali mengubah objek lama dan tampilannya tidak berubah.
 */
export const rememberPosts = posts => posts.forEach(post => {
  const lama = postIndex.get(post.id);
  if (lama) Object.assign(lama, post);
  else postIndex.set(post.id, post);
});


/** Penulis, admin, dan super admin boleh menghapus. Postingan acara dihapus lewat Hapus acara. */
const bisaHapusPostingan = post => !post.acara && (adalahSaya(post.penulis.id) || adalahAdmin());

function moreMenu(post) {
  const jenis = post.acara ? 'acara' : 'postingan';
  const items = [];
  if (!adalahSaya(post.penulis.id)) {
    items.push(
      `<button type="button" role="menuitem" onclick="window.EventArt.reportPost(this)">${icon('report')}Laporkan ${jenis}</button>`,
      `<button type="button" role="menuitem" data-block>${icon('block')}Blokir akun</button>`
    );
  }
  if (bisaHapusPostingan(post)) items.push(`<button type="button" role="menuitem" class="is-danger" data-delete-post>${icon('delete')}Hapus postingan</button>`);
  if (!items.length) return '';
  return `<button class="more-btn" type="button" aria-label="Opsi ${jenis}" aria-haspopup="menu" aria-expanded="false" onclick="window.EventArt.toggleReport(this)">${icon('more', 'material-icon')}</button><div class="report-menu" role="menu">${items.join('')}</div>`;
}

export function postCard(post) {
  if (post.acara) return inlineEventCard(post, moreMenu(post));
  const author = post.penulis;
  const image = post.gambar
    ? `<div class="post-media" data-fallback="${escapeHtml(post.topik || 'Foto')}"${mediaStyle(post.gambar)}><img src="${escapeHtml(post.gambar)}" alt="Foto dari ${escapeHtml(author.nama)}" loading="lazy" onload="window.EventArt.fitMedia(this)" onerror="this.parentElement.classList.add('is-empty');this.remove()"></div>`
    : '';
  const verification = lencana(author.peran);
  // Pecah per hashtag dulu, baru escape tiap bagian.
  const paragraph = String(post.isi ?? '')
    .split(/(#\w+)/g)
    .map((part, index) => index % 2 ? `<span class="tag">${escapeHtml(part)}</span>` : escapeHtml(part))
    .join('');
  const foot = post.topik ? `<div class="post-foot"><span class="topic-dot"></span><span>${escapeHtml(post.topik)}</span></div>` : '';
  const singkat = !post.gambar && String(post.isi ?? '').length <= 140;
  return `<article class="post${singkat ? ' is-singkat' : ''}" data-post-id="${post.id}" data-author-id="${author.id}" data-search="${escapeHtml((post.isi + ' ' + author.nama + ' ' + author.username).toLowerCase())}">
    <div class="post-top">${avatarHtml(author, { href: alamatProfil(author.username) })}<div class="post-user"><strong><a href="/@${escapeHtml(author.username)}">${escapeHtml(author.nama)}</a> ${verification}</strong><small>@${escapeHtml(author.username)} · ${relatif(post.dibuat_pada, true)}</small></div>${moreMenu(post)}</div>
    <div class="post-copy"><p>${paragraph}</p></div>${image}${post.bahas ? bahasHtml(post.bahas) : ''}${foot}
  </article>`;
}

/* ---------- Aksi ---------- */

const TANDA_IKUTI = '<svg class="f-cek" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';

/** Ubah tombol Ikuti di tempat (tidak dibuat ulang) supaya perpindahannya bisa dianimasikan.
 *  Dipakai di postingan (.s-follow) dan di profil (.profile-action); keduanya berkelas .ikuti. */
export function setelTombolIkuti(tombol, ikut, animasi = false) {
  tombol.classList.toggle('is-on', ikut);
  tombol.setAttribute('aria-pressed', String(ikut));
  tombol.innerHTML = ikut ? `${TANDA_IKUTI}<span>Mengikuti</span>` : '<span>Ikuti</span>';
  if (animasi) {
    tombol.classList.remove('is-pop');
    void tombol.offsetWidth;   // mulai ulang animasi kalau diklik cepat berkali-kali
    tombol.classList.add('is-pop');
  }
}

const sedangIkuti = new Set();

/** Tombol langsung berubah (optimis), lalu dikirim ke server; kalau gagal, dikembalikan. */
async function toggleFollow(post, tombol) {
  if (!requireLogin('Masuk dulu untuk mengikuti akun.')) return;
  const author = post.penulis.id;
  if (sedangIkuti.has(author)) return;
  const following = post.mengikuti_penulis;
  const setel = (ikut, animasi) => {
    postIndex.forEach(item => { if (item.penulis.id === author) item.mengikuti_penulis = ikut; });
    document.querySelectorAll(`.post[data-author-id="${author}"] .s-follow`)
      .forEach(btn => setelTombolIkuti(btn, ikut, animasi && btn === tombol));
  };
  setel(!following, true);
  sedangIkuti.add(author);
  try {
    await (following ? hapus : kirim)(`/pengguna/${author}/ikuti`);
  } catch (error) {
    setel(following, false);
    toast(error.message);
  } finally {
    sedangIkuti.delete(author);
  }
}

/** Hapus permanen. Penulis cukup konfirmasi; admin wajib memberi alasan (masuk log moderasi). */
async function deletePost(post) {
  closeMenus();
  const own = adalahSaya(post.penulis.id);
  let body = {};
  if (own) {
    const ok = await confirmDialog({
      title: 'Hapus postingan',
      message: 'Postingan ini beserta foto, komentar, dan sukanya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.',
      confirmLabel: 'Hapus', danger: true
    });
    if (!ok) return;
  } else {
    const alasan = await askReason({ title: `Hapus postingan @${post.penulis.username}`, confirmLabel: 'Hapus permanen', placeholder: 'Alasan penghapusan (dicatat di log moderasi)', danger: true });
    if (!alasan) return;
    body = { alasan };
  }
  try {
    await hapus(`/postingan/${post.id}`, body);
  } catch (error) { return toast(error.message); }
  postIndex.delete(post.id);
  document.querySelectorAll(`[data-post-id="${post.id}"]`).forEach(element => element.remove());
  toast('Postingan dihapus');
  if (detailId === post.id) window.EventArt.navigate('obrolan');
  else window.EventArt.refresh();
}

async function blockAccount(post) {
  closeMenus();
  if (!requireLogin()) return;
  const ok = await confirmDialog({
    title: 'Blokir akun', message: `Blokir @${post.penulis.username}? Postingan dan komentarnya tidak akan tampil untukmu.`, confirmLabel: 'Blokir', danger: true
  });
  if (!ok) return;
  try {
    await kirim(`/pengguna/${post.penulis.id}/blokir`);
  } catch (error) { return toast(error.message); }
  toast('Akun diblokir. Buka lagi lewat Profil.');
  if (detailId) window.EventArt.navigate(detailAcara ? 'home' : 'obrolan');
  window.EventArt.refresh();   // Obrolan juga dimuat ulang, supaya postingan akun itu ikut hilang
}

const labelSuka = n => n ? n.toLocaleString('id-ID') : '';   // 0 suka = tanpa angka

const sedangDiproses = new Set();   // "idPostingan:kunci" yang permintaannya belum selesai

async function toggleFlag(post, key) {
  if (!requireLogin()) return;
  const kunci = `${post.id}:${key}`;
  if (sedangDiproses.has(kunci)) return;   // klik beruntun tidak mengirim permintaan bertabrakan
  const path = key === 'disukai' ? 'suka' : 'simpan';
  const on = post[key];
  const setel = nyala => {
    post[key] = nyala;
    if (key !== 'disukai') return redecorateAll();
    const dari = post.jumlah_suka;
    post.jumlah_suka += nyala ? 1 : -1;
    if (post.acara) sukaAcaraBerubah(post.acara.id, post.jumlah_suka);
    redecorateAll();
    document.querySelectorAll(`.post[data-post-id="${post.id}"] [data-act="heart"] span`)
      .forEach(angka => gulirAngka(angka, dari, post.jumlah_suka, labelSuka(post.jumlah_suka)));
  };
  // Langsung perbarui tampilan (dan animasinya), lalu kembalikan kalau server menolak.
  setel(!on);
  if (!on) document.querySelectorAll(`.post[data-post-id="${post.id}"] [data-act="${key === 'disukai' ? 'heart' : 'mark'}"]`).forEach(semburkan);
  sedangDiproses.add(kunci);
  try {
    await (on ? hapus : kirim)(`/postingan/${post.id}/${path}`);
  } catch (error) {
    setel(on);
    return toast(error.message);
  } finally {
    sedangDiproses.delete(kunci);
  }
  if (key === 'disimpan') toast(on ? 'Dihapus dari simpanan' : 'Disimpan');
}

/** Alamat lengkap postingan; bentuk pendek kalau isinya belum dimuat. */
const alamatPost = id => {
  if (postIndex.has(id)) return alamatPostingan(postIndex.get(id));
  return detailId === id && detailAcara?.penyelenggara ? alamatPostingan({ id, penulis: detailAcara.penyelenggara, acara: detailAcara }) : `/post/${id}`;
};

async function sharePost(id) {
  if (sedangLatihan()) return toast('Tautan contoh disalin');   // postingan latihan tidak punya alamat sungguhan
  const url = location.origin + alamatPost(id);
  try {
    if (navigator.share) await navigator.share({ url });
    else { await navigator.clipboard.writeText(url); toast('Tautan disalin'); }
  } catch {
    /* dibatalkan pengguna */
  }
}

export function decoratePost(postElement) {
  if (!postElement) return;
  const post = postIndex.get(Number(postElement.dataset.postId));
  if (!post) return;
  postElement.querySelectorAll('.s-add').forEach(element => element.remove());
  const more = postElement.querySelector('.more-btn');

  if (!adalahSaya(post.penulis.id) && more && !postElement.classList.contains('ac')) {
    const follow = createElement('button', 's-add s-follow ikuti');
    follow.type = 'button';
    setelTombolIkuti(follow, !!post.mengikuti_penulis);
    // stopPropagation: isi tombol diganti saat diklik, jadi klik jangan sampai dianggap klik postingan
    follow.addEventListener('click', event => { event.stopPropagation(); toggleFollow(post, follow); });
    more.before(follow);
  }
  const block = postElement.querySelector('[data-block]');
  if (block) block.onclick = () => blockAccount(post);
  const remove = postElement.querySelector('[data-delete-post]');
  if (remove) remove.onclick = () => deletePost(post);
  const halamanAcara = postElement.classList.contains('ac');

  const bar = createElement('div', 's-add s-bar');
  const addAction = (name, label, accessibleName, active, callback) => {
    const button = createElement('button', active ? `on ${name}` : name, `${actionIcon(name)}<span>${label}</span>`);
    button.type = 'button';
    button.setAttribute('aria-label', accessibleName);
    button.dataset.act = name;
    // Suka dan simpan memutar animasinya sendiri setelah tombol digambar ulang.
    button.addEventListener('click', () => { if (name === 'chat' || name === 'share') semburkan(button); callback(); });
    bar.append(button);
  };
  // Halaman acara: suka, simpan, dan bagikan di bawah judulnya. Komentarnya ada di halaman yang sama.
  if (halamanAcara) {
    addAction('heart', labelSuka(post.jumlah_suka) || 'Suka', 'Suka', post.disukai, () => toggleFlag(post, 'disukai'));
    addAction('mark', post.disimpan ? 'Tersimpan' : 'Simpan', 'Simpan', post.disimpan, () => toggleFlag(post, 'disimpan'));
    addAction('share', 'Bagikan', 'Bagikan', false, () => sharePost(post.id));
    postElement.querySelector('.ac-aksi').prepend(bar);
    return;
  }
  addAction('heart', labelSuka(post.jumlah_suka), 'Suka', post.disukai, () => toggleFlag(post, 'disukai'));
  addAction('chat', post.jumlah_komentar || '', 'Komentar', false, () => openPost(post.id));
  addAction('share', '', 'Bagikan', false, () => sharePost(post.id));
  addAction('mark', '', 'Simpan', post.disimpan, () => toggleFlag(post, 'disimpan'));
  postElement.append(bar);

  postElement.onclick = event => {
    if (!postElement.closest('.d-post') && !event.target.closest('button,a,input,.report-menu,.post-media,.ev-card')) openPost(post.id);
  };
  const media = postElement.querySelector('.post-media');
  if (media && !post.acara && !postElement.closest('.d-post')) media.onclick = () => openPost(post.id);
}

function redecorateAll() {
  document.querySelectorAll('.post[data-post-id]').forEach(decoratePost);
}

/* ---------- Obrolan ---------- */

/**
 * Parameter untuk halaman berikutnya: id yang sudah tampil di `wadah`, supaya server melewatinya
 * dan tidak ada postingan yang berulang atau terlewat. Hanya 400 id terakhir yang dikirim
 * (alamat tidak boleh terlalu panjang); selebihnya dilewati dengan nomor halaman.
 */
export function paramLanjut(wadah) {
  const id = [...new Set([...wadah.querySelectorAll('[data-post-id]')].map(el => el.dataset.postId))];
  const dikirim = id.slice(-400);
  return { halaman: Math.floor((id.length - dikirim.length) / 20), sudah: dikirim.join(',') };
}

/**
 * Ujung daftar yang masih ada lanjutannya: menampilkan kerangka, dan memuat halaman berikutnya sendiri
 * sebelum pengguna sampai di sana. `muat(ujung)` mengganti elemen ini, atau melempar error kalau gagal
 * (baru saat itu muncul tombol Coba lagi).
 */
export function ujungDaftar(muat, jenis = 'post') {
  const ujung = createElement('div', 'feed-ujung');
  let sibuk = false;
  const pengamat = new IntersectionObserver(entri => { if (entri.at(-1).isIntersecting) lanjut(); }, { rootMargin: '1000px 0px' });
  const pantau = () => { ujung.innerHTML = kerangka(jenis, jenis === 'media' ? 3 : 2); pengamat.observe(ujung); };
  async function lanjut() {
    if (sibuk) return;
    sibuk = true;
    pengamat.unobserve(ujung);
    try {
      await muat(ujung);
      // Masih di sini = permintaannya kalah oleh yang lebih baru: coba lagi sebentar lagi.
      if (ujung.isConnected) setTimeout(pantau, 500);
    } catch {
      gagalMuat(ujung, 'Lanjutannya belum bisa dimuat.', pantau);
    } finally { sibuk = false; }
  }
  pantau();
  return ujung;
}

export async function renderPosts({ append = false } = {}) {
  const feedRoot = document.getElementById('obrolanList');
  if (!feedRoot) return;
  const request = ++feedRequest;
  const empty = document.getElementById('feedEmpty');

  if (activeFeedTab === 'following' && !sesi.pengguna) {
    feedRoot.innerHTML = '';
    if (empty) { empty.hidden = false; empty.textContent = 'Masuk untuk melihat postingan dari akun yang kamu ikuti.'; }
    return;
  }
  // Belum ada isi sama sekali: tampilkan kerangka, bukan layar kosong.
  if (!append && !feedRoot.querySelector('.post')) {
    feedRoot.innerHTML = kerangka();
    if (empty) empty.hidden = true;
  }
  let data;
  try {
    const params = new URLSearchParams({ tab: TAB_API[activeFeedTab], ...(append && paramLanjut(feedRoot)) });
    if (feedQuery) params.set('q', feedQuery);
    if (feedAcara) params.set('acara', feedAcara.id);
    data = await api('/postingan?' + params);
  } catch (error) {
    if (append) throw error;
    if (request !== feedRequest) return;
    toast(error.message);
    if (!feedRoot.querySelector('.post')) gagalMuat(feedRoot, 'Postingan belum bisa dimuat.', () => renderPosts());
    return;
  }
  if (request !== feedRequest) return;   // ada permintaan yang lebih baru
  rememberPosts(data.postingan);

  const html = data.postingan.map(postCard).join('');
  if (append) feedRoot.querySelector('.feed-ujung')?.remove();
  if (append) feedRoot.insertAdjacentHTML('beforeend', html);
  else feedRoot.innerHTML = html;
  feedRoot.querySelectorAll('.post:not(:has(.s-bar))').forEach(decoratePost);
  if (data.ada_lagi) feedRoot.append(ujungDaftar(() => renderPosts({ append: true })));
  if (empty) {
    empty.hidden = !!feedRoot.querySelector('.post');
    empty.textContent = feedQuery ? 'Tidak ada postingan yang cocok dengan pencarian ini.'
      : activeFeedTab === 'following' ? 'Belum ada postingan dari akun yang kamu ikuti.' : 'Belum ada postingan di sini.';
  }
}

export function setFeedTab(tab) {
  if (!TAB_API[tab]) return;
  activeFeedTab = tab;
  try { sessionStorage.setItem('eventart-tab-beranda', tab); } catch { /* abaikan */ }
  syncFeedTabs();
  document.getElementById('obrolanList')?.replaceChildren();   // isi tab lain diganti kerangka
  renderPosts();
}

/** Tandai tombol tab Obrolan yang aktif. */
export function syncFeedTabs() {
  const tab = activeFeedTab;
  document.querySelectorAll('[data-feed-tab]').forEach(button => {
    const selected = button.dataset.feedTab === tab;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-selected', String(selected));
  });
}

/** Saring Obrolan ke satu acara; null = tampilkan semuanya. */
export function setFeedAcara(acara) {
  feedAcara = acara && { id: acara.id, judul: acara.judul };
  const saring = document.getElementById('obrolanSaring');
  saring.hidden = !feedAcara;
  saring.querySelector('strong').textContent = feedAcara?.judul || '';
}

/** Cari di Obrolan; kosong = tampilkan semuanya. */
export function setFeedQuery(query) {
  const value = String(query || '').trim();
  if (value === feedQuery) return;
  feedQuery = value;
  const saring = document.getElementById('obrolanCari');
  saring.hidden = !value;
  saring.querySelector('strong').textContent = value;
  renderPosts();
}

/* ---------- Detail postingan ---------- */

const BALASAN_AWAL = 2;      // balasan yang langsung tampil di bawah komentar
const BALASAN_TAMBAH = 10;   // tambahan setiap kali "Lihat balasan lainnya" diklik
let detailBuiltFor = null;   // id postingan yang kerangkanya sudah ada di halaman
let threadShown = new Map(); // id komentar utama -> jumlah balasan yang ditampilkan
let sorotId = null;          // komentar yang perlu disorot sebentar (mis. balasan baru)

function showPanel(name) {
  document.querySelectorAll('[data-view-panel]').forEach(panel => {
    panel.hidden = panel.dataset.viewPanel !== name;
  });
}

export function resetPostDetail() {
  detailId = null;
  detailAcara = null;
  detailBuiltFor = null;
  replyOpen = null;
  replyDraft = '';
  mainDraft = '';
  threadShown = new Map();
  sorotId = null;
}

export function getDetailId() { return detailId; }

/** Buka postingan, atau halaman acara kalau `acara` diisi (minimal { id }) atau postingannya postingan resmi acara. */
export function openPost(id, push = true, acara = null) {
  id = Number(id);
  if (detailId === id && document.querySelector('[data-view-panel="post"]:not([hidden])')) return;
  if (detailId !== id) {
    replyOpen = null;
    replyDraft = '';
    mainDraft = '';
    threadShown = new Map();
    sorotId = null;
  }
  detailId = id;
  detailAcara = acara ? ringkasanAcara(acara.id) || acara : postIndex.get(id)?.acara || null;
  tutupModalHalaman();
  stopScan();
  if (push) simpanGulir();   // sebelum halaman berganti, selagi posisi gulir masih utuh
  showPanel('post');
  document.querySelectorAll('[data-nav]').forEach(item => item.classList.toggle('active', !!detailAcara && item.dataset.nav === 'home'));
  // `acara` ikut disimpan supaya Muat ulang tetap bisa membuka acara yang postingannya disembunyikan (peserta dan penyelenggaranya masih boleh melihat).
  if (push && idPostingan(location.pathname) !== String(id)) tambahRiwayat({ view: 'post', acara: detailAcara?.id }, alamatPost(id));
  document.title = detailAcara?.judul ? `${detailAcara.judul} — EventArt` : 'EventArt — Postingan';
  // Langsung ke atas tanpa animasi (html memakai scroll-behavior: smooth).
  window.scrollTo({ top: 0, behavior: 'instant' });
  renderDetail();
}

/** Penampil foto layar penuh. */
export function openLightbox(src, alt, kelas = '') {
  const box = createElement('div', 'lightbox' + (kelas ? ' ' + kelas : ''), `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" draggable="false"><button type="button" class="lightbox-close" aria-label="Tutup">${icon('close', 'material-icon')}</button><p class="lightbox-hint">Cubit, ketuk dua kali, atau scroll untuk memperbesar</p>`);
  const close = () => { document.removeEventListener('keydown', onKey); box.remove(); lepas(); };
  const onKey = event => { if (event.key === 'Escape') close(); };
  const lepas = tutupDenganKembali(close);
  // Klik di luar foto menutup; klik di foto dipakai untuk zoom.
  box.addEventListener('click', event => { if (!event.target.closest('img')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(box);
  zoomGambar(box.querySelector('img'));
  box.querySelector('.lightbox-close').focus();
}

/**
 * Zoom di dalam foto saja (halaman di belakangnya tidak ikut membesar):
 * cubit dua jari, ketuk/klik dua kali, atau roda mouse. Saat diperbesar, foto bisa digeser.
 */
function zoomGambar(img) {
  const MAKS = 4;
  let skala = 1, x = 0, y = 0;            // translate (px CSS) dan skala; transform-origin di tengah foto
  const jari = new Map();                  // pointerId -> posisi terakhir (px layar)
  let awal = null;
  let ketukTerakhir = 0;
  const z = skalaLayar;   // html memakai zoom di desktop
  /** Titik tengah foto sebelum digeser (px CSS). */
  const pusat = () => {
    const kotak = img.getBoundingClientRect();
    return { x: (kotak.left + kotak.width / 2) / z() - x, y: (kotak.top + kotak.height / 2) / z() - y };
  };
  /** Titik layar -> titik di foto (relatif ke tengah, sebelum diskalakan). */
  const titikFoto = (layarX, layarY, c = pusat()) => ({ x: (layarX / z() - c.x - x) / skala, y: (layarY / z() - c.y - y) / skala });

  const terapkan = (halus = false) => {
    if (skala <= 1) { skala = 1; x = 0; y = 0; }
    const batasX = img.offsetWidth * (skala - 1) / 2, batasY = img.offsetHeight * (skala - 1) / 2;
    x = Math.max(-batasX, Math.min(batasX, x));
    y = Math.max(-batasY, Math.min(batasY, y));
    img.style.transition = halus ? 'transform .2s ease' : 'none';
    img.style.transform = `translate(${x}px, ${y}px) scale(${skala})`;
    img.closest('.lightbox')?.classList.toggle('is-zoomed', skala > 1);
  };
  /** Ubah skala dengan titik layar (layarX, layarY) tetap di tempatnya. */
  const zoomKe = (target, layarX, layarY) => {
    const c = pusat();
    const q = titikFoto(layarX, layarY, c);
    skala = Math.min(MAKS, Math.max(1, target));
    x = layarX / z() - c.x - skala * q.x;
    y = layarY / z() - c.y - skala * q.y;
  };
  const daftar = () => [...jari.values()];
  const mulai = () => {
    const c = pusat();
    if (jari.size === 2) {
      const [a, b] = daftar();
      const tengah = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      awal = { c, skala, jarak: Math.hypot(a.x - b.x, a.y - b.y), q: titikFoto(tengah.x, tengah.y, c) };
    } else if (jari.size === 1) {
      const [a] = daftar();
      awal = { x, y, px: a.x, py: a.y };
    }
  };

  img.addEventListener('pointerdown', event => {
    try { img.setPointerCapture(event.pointerId); } catch { /* pointer sudah dilepas */ }
    jari.set(event.pointerId, { x: event.clientX, y: event.clientY });
    mulai();
  });
  img.addEventListener('pointermove', event => {
    if (!jari.has(event.pointerId)) return;
    jari.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (jari.size === 2) {
      // Cubit: skala mengikuti jarak dua jari, titik di antara jari tetap di bawah jari.
      const [a, b] = daftar();
      const tengah = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      skala = Math.min(MAKS, Math.max(1, awal.skala * Math.hypot(a.x - b.x, a.y - b.y) / awal.jarak));
      x = tengah.x / z() - awal.c.x - skala * awal.q.x;
      y = tengah.y / z() - awal.c.y - skala * awal.q.y;
      terapkan();
    } else if (jari.size === 1 && skala > 1) {
      // Geser foto yang sedang diperbesar.
      const [a] = daftar();
      x = awal.x + (a.x - awal.px) / z();
      y = awal.y + (a.y - awal.py) / z();
      terapkan();
    }
  });
  const lepas = event => {
    if (!jari.delete(event.pointerId)) return false;
    if (jari.size) mulai();
    return true;
  };
  img.addEventListener('pointerup', event => {
    if (!lepas(event) || jari.size) return;
    // Ketuk dua kali (sentuh atau mouse): bolak-balik 1x <-> 2,5x di titik yang diketuk.
    const sekarang = Date.now();
    if (sekarang - ketukTerakhir < 300) {
      zoomKe(skala > 1 ? 1 : 2.5, event.clientX, event.clientY);
      terapkan(true);
      ketukTerakhir = 0;
    } else ketukTerakhir = sekarang;
  });
  img.addEventListener('pointercancel', lepas);
  img.addEventListener('wheel', event => {
    event.preventDefault();
    zoomKe(skala * (event.deltaY < 0 ? 1.2 : 1 / 1.2), event.clientX, event.clientY);
    terapkan();
  }, { passive: false });
}

/** Mundur kalau halaman sebelumnya juga EventArt; kalau dibuka langsung dari tautan, ke halaman induknya. */
const kembaliDariDetail = induk => history.state?.view ? history.back() : window.EventArt.navigate(induk);

/** Formulir komentar, sama di detail postingan dan halaman acara. Yang belum terkirim diingat di mainDraft. */
function pasangFormKomentar(form) {
  const input = form.querySelector('input');
  input.value = mainDraft;
  input.addEventListener('input', () => { mainDraft = input.value; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value.trim();
    if (text) addComment(text, null, form).then(ok => { if (ok) input.value = ''; });
  });
}

/** Kerangka detail dibuat sekali per postingan; render berikutnya hanya memperbarui isinya. */
function buildDetail(box, id) {
  box.innerHTML = `<div class="d-head"><button type="button" id="dBack" aria-label="Kembali">${icon('arrow-back', 'material-icon')}</button><b>Postingan</b></div><div class="d-post"></div><div id="cList"></div><form id="cForm"><input aria-label="Komentar" placeholder="${sesi.pengguna ? 'Tulis komentar' : 'Masuk untuk berkomentar'}" maxlength="300"><button class="button-primary" type="submit">Kirim</button></form>`;
  box.querySelector('#dBack').addEventListener('click', () => kembaliDariDetail('obrolan'));
  pasangFormKomentar(box.querySelector('#cForm'));
  detailBuiltFor = id;
  const cached = postIndex.get(id);
  if (cached) showDetailPost(box, cached);
  kerangkaDetail(box);
}

/** Kerangka untuk bagian detail yang belum ada isinya. */
function kerangkaDetail(box) {
  const slot = box.querySelector('.d-post');
  if (!slot.dataset.id) slot.innerHTML = kerangka('post', 1);
  box.querySelector('#cList').innerHTML = kerangka('komentar');
}

function showDetailPost(box, post) {
  const slot = box.querySelector('.d-post');
  // Kartu (dan gambarnya) hanya dibuat sekali, supaya tidak berkedip saat data diperbarui.
  if (Number(slot.dataset.id) !== post.id) {
    slot.innerHTML = postCard(post);
    slot.dataset.id = post.id;
  }
  const card = slot.querySelector('.post');
  decoratePost(card);
  const media = card.querySelector('.post-media img');
  if (media) media.parentElement.onclick = event => { event.stopPropagation(); openLightbox(media.currentSrc || media.src, media.alt); };
}

/** Kerangka postingan di alamat ini, selagi sesinya masih diperiksa. renderDetail membangunnya ulang. */
export function kerangkaPostingan() {
  const box = document.getElementById('detail');
  box.classList.toggle('is-acara', alamatAcara());
  (alamatAcara() ? buildAcara : buildDetail)(box, null);
}

let mengirimKomentar = false;

/** Kirim komentar. `wadah` (formulir atau kolom balasan) dikunci sampai selesai, supaya tidak terkirim dua kali. */
async function addComment(text, parentId, wadah) {
  if (mengirimKomentar || !requireLogin('Masuk dulu untuk berkomentar.')) return false;
  const id = detailId;
  const kunci = nyala => {
    mengirimKomentar = nyala;
    wadah.querySelectorAll('button').forEach(tombol => { tombol.disabled = nyala; });
    wadah.querySelectorAll('input').forEach(input => { input.readOnly = nyala; });
  };
  let hasil;
  kunci(true);
  try {
    hasil = await kirim(`/postingan/${id}/komentar`, { isi: text, induk_id: parentId });
  } catch (error) {
    toast(error.message);
    return false;
  } finally {
    kunci(false);
  }
  if (id !== detailId) return true;   // sudah pindah ke postingan lain: jangan sentuh draf di sana
  if (parentId) { replyOpen = null; replyDraft = ''; } else mainDraft = '';
  sorotId = hasil?.id ?? null;
  await renderDetail();
  return true;
}

/** Alamat berjudul (/@nama/pasar-kreatif-62) hanya dimiliki acara, jadi bentuknya bisa ditebak sebelum datanya datang. */
const alamatAcara = () => /\/[a-z0-9-]*[a-z0-9]-\d+\/?$/i.test(location.pathname);

function buildAcara(box, id) {
  bangunHalamanAcara(box, detailAcara);
  box.querySelector('#dBack').addEventListener('click', () => kembaliDariDetail('home'));
  detailBuiltFor = id;
}

/** Halaman acara: rincian acaranya, ditambah postingan resminya (simpan, bagikan, laporkan, komentar lama). */
async function renderAcara(box, id, postingan) {
  if (detailBuiltFor !== id || !box.querySelector('.ac')) buildAcara(box, id);
  const [rinci, resmi] = await Promise.allSettled([api('/acara/' + detailAcara.id), postingan || api('/postingan/' + id)]);
  if (id !== detailId) return;
  if (rinci.status === 'rejected') {
    toast(rinci.reason.message);
    if (rinci.reason.status === 404) return window.EventArt.navigate('home');
    const isi = box.querySelector('.ac-isi');
    if (isi.querySelector('.kerangka')) gagalMuat(isi, 'Acara belum bisa dimuat.', () => { detailBuiltFor = null; renderDetail(); });
    return;
  }
  const { acara } = rinci.value;
  detailAcara = acara;
  document.title = `${acara.judul} — EventArt`;
  isiHalamanAcara(box, acara, openLightbox, pasangFormKomentar);
  const article = box.querySelector('.ac');
  // Postingan resminya disembunyikan admin atau penyelenggaranya memblokir: rincian acara tetap tampil untuk peserta, tanpa aksi.
  if (resmi.status === 'fulfilled') {
    const { postingan: post, komentar } = resmi.value;
    rememberPosts([post]);
    if (idPostingan(location.pathname) === String(id) && location.pathname !== alamatPost(id)) history.replaceState(history.state, '', alamatPost(id));
    article.dataset.postId = post.id;
    box.querySelector('.ac-aksi').innerHTML = moreMenu(postIndex.get(id));
    decoratePost(article);
    renderComments(box.querySelector('#cList'), komentar, post);
  } else box.querySelector('.ac-komentar').remove();
}

export async function renderDetail() {
  if (!detailId) return;
  const box = document.getElementById('detail');
  const id = detailId;
  box.classList.toggle('is-acara', !!detailAcara || alamatAcara());
  if (detailAcara) return renderAcara(box, id);
  if (detailBuiltFor !== id || !box.querySelector('.d-post, .ac')) (alamatAcara() ? buildAcara : buildDetail)(box, id);
  let data;
  try {
    data = await api('/postingan/' + id);
  } catch (error) {
    if (id !== detailId) return;
    toast(error.message);
    // Hanya pergi kalau postingannya memang tidak ada. Kalau koneksi putus, tetap di sini supaya draf komentar tidak hilang.
    if (error.status === 404) return window.EventArt.navigate(box.querySelector('.ac') ? 'home' : 'obrolan');
    if (box.querySelector('.ac')) return gagalMuat(box.querySelector('.ac-isi'), 'Acara belum bisa dimuat.', renderDetail);
    const daftar = box.querySelector('#cList');
    if (daftar.querySelector('.kerangka')) {
      const slot = box.querySelector('.d-post');
      if (!slot.dataset.id) slot.replaceChildren();
      gagalMuat(daftar, slot.dataset.id ? 'Komentar belum bisa dimuat.' : 'Postingan belum bisa dimuat.', () => { kerangkaDetail(box); renderDetail(); });
    }
    return;
  }
  if (id !== detailId) return;
  if (data.postingan.acara) {
    detailAcara = data.postingan.acara;
    box.classList.add('is-acara');
    document.querySelectorAll('[data-nav="home"]').forEach(item => item.classList.add('active'));
    return renderAcara(box, id, data);
  }
  if (!box.querySelector('.d-post')) { box.classList.remove('is-acara'); buildDetail(box, id); }
  rememberPosts([data.postingan]);
  // Dibuka lewat bentuk pendek, atau username penulisnya sudah berganti: rapikan alamatnya.
  if (idPostingan(location.pathname) === String(id) && location.pathname !== alamatPost(id)) history.replaceState(history.state, '', alamatPost(id));
  showDetailPost(box, data.postingan);
  renderComments(box.querySelector('#cList'), data.komentar, data.postingan);
}

/**
 * Komentar dua tingkat seperti Instagram/TikTok: komentar utama, lalu semua balasan
 * di bawahnya dalam satu daftar datar urut waktu. Balasan untuk balasan diberi
 * tanda @username yang bisa diklik untuk melompat ke komentar yang dibalas.
 */
function renderComments(list, comments, post) {
  const byId = new Map(comments.map(comment => [comment.id, comment]));
  const rootOf = comment => {
    let current = comment;
    const seen = new Set();
    while (current.induk_id && byId.has(current.induk_id) && !seen.has(current.id)) {
      seen.add(current.id);
      current = byId.get(current.induk_id);
    }
    return current;
  };
  const roots = comments.filter(comment => !comment.induk_id || !byId.has(comment.induk_id));
  const threads = new Map(roots.map(root => [root.id, []]));
  comments.forEach(comment => { if (!threads.has(comment.id)) threads.get(rootOf(comment).id)?.push(comment); });
  threads.forEach(replies => replies.sort((x, y) => new Date(x.dibuat_pada) - new Date(y.dibuat_pada) || x.id - y.id));

  // Balasan yang baru dikirim atau sedang dibalas harus terlihat.
  const pastikanTerlihat = targetId => {
    const target = byId.get(targetId);
    if (!target || threads.has(targetId)) return;
    const rootId = rootOf(target).id;
    const index = threads.get(rootId).findIndex(reply => reply.id === targetId);
    threadShown.set(rootId, Math.max(threadShown.get(rootId) ?? BALASAN_AWAL, index + 1));
  };
  if (sorotId) pastikanTerlihat(sorotId);
  if (replyOpen) pastikanTerlihat(replyOpen);

  const rerender = () => renderComments(list, comments, post);
  const lompatKe = targetId => {
    pastikanTerlihat(targetId);
    sorotId = targetId;
    rerender();
  };

  // Penulis komentar, atau pemilik postingan, boleh menghapus.
  const bisaHapus = comment => adalahSaya(comment.penulis.id) || adalahSaya(post.penulis.id);
  const hapusKomentar = async (comment, threadSize) => {
    const ok = await confirmDialog({
      title: 'Hapus komentar',
      message: threadSize
        ? `Komentar ini dan ${threadSize} balasan di bawahnya akan dihapus permanen.`
        : comments.some(c => c.induk_id === comment.id)
          ? 'Komentar ini akan dihapus permanen. Balasan untuk komentar ini tetap ada.'
          : 'Komentar ini akan dihapus permanen.',
      confirmLabel: 'Hapus',
      danger: true
    });
    if (!ok) return;
    try {
      await hapus(`/komentar/${comment.id}`);
    } catch (error) { return toast(error.message); }
    if (replyOpen === comment.id) { replyOpen = null; replyDraft = ''; }
    toast('Komentar dihapus');
    renderDetail();
  };

  const commentRow = (comment, { reply = false, parent = null, stem = false } = {}) => {
    const handle = comment.penulis.username;
    const isOpen = replyOpen === comment.id;
    const threadSize = reply ? 0 : (threads.get(comment.id)?.length || 0);
    const mention = parent
      ? `<button type="button" class="c-mention" data-jump="${parent.id}" title="Lihat komentar @${escapeHtml(parent.penulis.username)}">@${escapeHtml(parent.penulis.username)}</button> `
      : '';
    const row = createElement('div', 'c-row' + (reply ? ' is-reply' : '') + (isOpen ? ' is-target' : ''), `<div class="c-av">${avatarHtml(comment.penulis, { kelas: 'small', href: alamatProfil(handle) })}${stem ? '<i class="c-stem"></i>' : ''}</div><div class="c-body"><div class="c-head"><a href="/@${escapeHtml(handle)}"><b>${escapeHtml(handle)}</b></a>${lencana(comment.penulis.peran)}<span class="c-time">${relatif(comment.dibuat_pada)}</span></div><p>${mention}${escapeHtml(comment.isi)}</p><div class="c-actions"><button type="button" class="c-like${comment.disukai ? ' on' : ''}" aria-label="Suka komentar" aria-pressed="${comment.disukai}">${actionIcon('heart')}<span>${comment.jumlah_suka ? comment.jumlah_suka.toLocaleString('id-ID') : ''}</span></button><button type="button" class="c-reply${isOpen ? ' on' : ''}" aria-label="Balas @${escapeHtml(handle)}">${actionIcon('chat')}<span>${threadSize || 'Balas'}</span></button>${bisaHapus(comment) ? `<button type="button" class="c-delete" aria-label="Hapus komentar">${actionIcon('trash')}<span>Hapus</span></button>` : ''}</div></div>`);
    row.dataset.cid = comment.id;
    if (sorotId === comment.id) row.classList.add('is-flash');
    row.querySelector('[data-jump]')?.addEventListener('click', () => lompatKe(Number(parent.id)));
    row.querySelector('.c-like').addEventListener('click', async () => {
      const kunci = `komentar:${comment.id}`;
      if (!requireLogin() || sedangDiproses.has(kunci)) return;
      sedangDiproses.add(kunci);
      const on = comment.disukai;
      // Langsung perbarui tampilan, baru kirim ke server.
      comment.disukai = !on;
      comment.jumlah_suka += on ? -1 : 1;
      rerender();
      gulirAngka(list.querySelector(`[data-cid="${comment.id}"] .c-like span`), comment.jumlah_suka + (on ? 1 : -1), comment.jumlah_suka, labelSuka(comment.jumlah_suka));
      if (!on) semburkan(list.querySelector(`[data-cid="${comment.id}"] .c-like`));
      try {
        await (on ? hapus : kirim)(`/komentar/${comment.id}/suka`);
      } catch (error) {
        comment.disukai = on;
        comment.jumlah_suka += on ? 1 : -1;
        rerender();
        gulirAngka(list.querySelector(`[data-cid="${comment.id}"] .c-like span`), comment.jumlah_suka + (on ? -1 : 1), comment.jumlah_suka, labelSuka(comment.jumlah_suka));
        toast(error.message);
      } finally {
        sedangDiproses.delete(kunci);
      }
    });
    row.querySelector('.c-delete')?.addEventListener('click', () => hapusKomentar(comment, threadSize));
    row.querySelector('.c-reply').addEventListener('click', () => {
      if (!requireLogin('Masuk dulu untuk membalas.')) return;
      replyOpen = replyOpen === comment.id ? null : comment.id;
      replyDraft = '';
      rerender();
      const replyInput = list.querySelector('.c-field input');
      replyInput?.focus({ preventScroll: true });
      replyInput?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    return row;
  };

  const replyField = comment => {
    const handle = escapeHtml(comment.penulis.username);
    const node = createElement('div', 'c-field-wrap', `<div class="c-field"><div class="c-field-row"><span class="c-mention">@${handle}</span><input aria-label="Balasan untuk @${handle}" placeholder="Tulis balasan" maxlength="300"><button type="button" class="button-primary">Kirim</button></div><button type="button" class="c-cancel">Batal</button></div>`);
    const replyInput = node.querySelector('input');
    const send = () => {
      const text = replyInput.value.trim();
      if (text) addComment(text, comment.id, node);
    };
    const close = () => { replyOpen = null; replyDraft = ''; rerender(); };
    replyInput.value = replyDraft;
    replyInput.addEventListener('input', () => { replyDraft = replyInput.value; });
    replyInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); send(); }
      else if (event.key === 'Escape') close();
    });
    node.querySelector('.button-primary').addEventListener('click', send);
    node.querySelector('.c-cancel').addEventListener('click', close);
    return node;
  };

  const fragment = document.createDocumentFragment();
  if (!roots.length) fragment.append(createElement('p', 'muted c-empty', post.acara ? 'Belum ada komentar. Tanya apa saja soal acara ini.' : 'Belum ada komentar.'));
  roots.forEach(root => {
    const replies = threads.get(root.id);
    const thread = createElement('div', 'c-thread');
    const rootOpen = replyOpen === root.id;
    thread.append(commentRow(root, { stem: replies.length > 0 || rootOpen }));

    if (replies.length || rootOpen) {
      const shown = Math.min(replies.length, threadShown.get(root.id) ?? BALASAN_AWAL);
      // Setiap anak .c-replies mendapat "tali" penghubung ke komentar utama (lihat feed.css).
      const box = createElement('div', 'c-replies');
      if (rootOpen) box.append(replyField(root));
      replies.slice(0, shown).forEach(reply => {
        const parent = byId.get(reply.induk_id);
        box.append(commentRow(reply, { reply: true, parent: parent && parent.id !== root.id ? parent : null }));
        if (replyOpen === reply.id) box.append(replyField(reply));
      });
      const controls = createElement('div', 'c-more');
      const sisa = replies.length - shown;
      if (sisa > 0) {
        const more = createElement('button', 'c-more-btn', shown ? `Lihat ${sisa} balasan lainnya` : `Lihat ${sisa} balasan`);
        more.type = 'button';
        more.addEventListener('click', () => { threadShown.set(root.id, shown + BALASAN_TAMBAH); rerender(); });
        controls.append(more);
      }
      if (shown > 0 && replies.length > BALASAN_AWAL) {
        const hide = createElement('button', 'c-more-btn', 'Sembunyikan');
        hide.type = 'button';
        hide.addEventListener('click', () => {
          threadShown.set(root.id, 0);
          rerender();
          list.querySelector(`[data-cid="${root.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
        controls.append(hide);
      }
      if (controls.childElementCount) box.append(controls);
      thread.append(box);
    }
    fragment.append(thread);
  });
  list.replaceChildren(fragment);

  if (sorotId) {
    const target = list.querySelector(`[data-cid="${sorotId}"]`);
    sorotId = null;
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

/* ---------- Menu dan laporan ---------- */

export function closeMenus() {
  document.querySelectorAll('.report-menu.show').forEach(menu => {
    menu.classList.remove('show');
    menu.previousElementSibling?.setAttribute('aria-expanded', 'false');
  });
}

export function toggleReport(button) {
  const menu = button.nextElementSibling;
  if (!menu) return;
  const wasOpen = menu.classList.contains('show');
  closeMenus();
  if (!wasOpen) {
    menu.classList.add('show');
    button.setAttribute('aria-expanded', 'true');
  }
}

export async function reportPost(button) {
  const post = button?.closest('.post');
  closeMenus();
  if (!post || !requireLogin('Masuk dulu untuk melaporkan.')) return;
  const reason = await askReason({ title: post.classList.contains('ac') ? 'Laporkan acara' : 'Laporkan postingan', confirmLabel: 'Laporkan' });
  if (!reason) return;
  try {
    await kirim(`/postingan/${post.dataset.postId}/laporan`, { alasan: reason });
    toast('Laporan terkirim untuk ditinjau admin');
  } catch (error) {
    toast(error.message);
  }
}
