/** Dummy event catalogue. Replace this module with API data when a backend exists. */
export const events = {
  'ruang-tengah': {
    title: 'Ruang Tengah Festival', category: 'Musik dan budaya', filters: ['musik'], day: '12', month: 'DES',
    date: 'Sabtu, 12 Desember 2026', place: 'Taman Budaya Lampung, Bandar Lampung',
    image: 'https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=1100&q=85',
    description: 'Ruang temu untuk musik lokal, visual art, instalasi, dan komunitas kreatif. Pengunjung bebas datang dan menikmati area acara tanpa pendaftaran.',
    tags: ['Musik', 'Budaya'], types: []
  },
  otaku: {
    title: 'Otaku Parade Fest', category: 'Pop culture', filters: ['pop'], day: '20', month: 'DES',
    date: 'Minggu, 20 Desember 2026', place: 'PKOR Way Halim, Bandar Lampung',
    image: 'https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=1100&q=85',
    images: [
      'https://images.unsplash.com/photo-1531058020387-3be344556be6?auto=format&fit=crop&w=1100&q=85',
      'https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=1100&q=85'
    ],
    description: 'Sehari penuh untuk cosplay, ilustrasi, pop culture, dan pertunjukan komunitas. Pengunjung bebas datang. Pendaftaran hanya dibutuhkan untuk mengikuti lomba atau menyewa stan.',
    tags: ['Cosplay', 'Stan', 'Pop culture'],
    types: [
      { name: 'Lomba Cosplay Solo', price: 'Rp35.000', note: 'Perorangan · Kuota 40 peserta' },
      { name: 'Daftar Stan Kreator', price: 'Rp100.000', note: 'Satu stan · Kuota 20 tenant' }
    ]
  },
  'ruang-rupa': {
    title: 'Ruang Rupa: Zine Market', category: 'Seni dan pasar kreatif', filters: ['seni', 'pasar'], day: '27', month: 'DES',
    date: 'Minggu, 27 Desember 2026', place: 'Kedai Sore, Bandar Lampung',
    image: 'https://images.unsplash.com/photo-1452860606245-08befc0ff44b?auto=format&fit=crop&w=1100&q=85',
    description: 'Pasar kecil untuk zine, print, ilustrasi, merchandise independen, dan obrolan santai. Pengunjung bebas datang; tidak perlu tiket masuk.',
    tags: ['Seni', 'Pasar kreatif'], types: []
  },
  sketch: {
    title: 'Sketch & Sip', category: 'Komunitas dan menggambar', filters: ['komunitas'], day: '03', month: 'JAN',
    date: 'Minggu, 3 Januari 2027', place: 'Taman Gajah, Bandar Lampung',
    image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1100&q=85',
    description: 'Sesi gambar santai di ruang terbuka. Bawa sketchbook sendiri, gambar apa pun yang menarik perhatian, lalu ngobrol dengan peserta lain. Bebas datang tanpa registrasi.',
    tags: ['Komunitas', 'Menggambar'], types: []
  }
};

export const upcomingEventIds = ['otaku', 'ruang-tengah', 'ruang-rupa'];

export function findEventByTitle(title) {
  return Object.values(events).find(event => event.title === title) || null;
}
