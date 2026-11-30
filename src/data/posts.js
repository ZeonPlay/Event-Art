/** Sample feed content. These records are intentionally local/demo content. */
export const samplePosts = [
  {
    id: 'nara', initials: 'NK', avatar: 'a2', name: 'Nara Kinasih', handle: '@naragaris', time: '24 menit lalu',
    search: 'nara sketchbook art drawing illustration gambar karya seni',
    copy: 'Nyoba gambar suasana pasar minggu pakai palet yang lebih berani. Ternyata yang bikin lama justru memilih warna langitnya.',
    image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1200&q=85',
    alt: 'Karya ilustrasi dan alat gambar di meja', topic: 'Ruang kreatif', minutes: 24, verified: true
  },
  {
    id: 'bima', initials: 'BK', avatar: 'a3', name: 'Bima Kolektif', handle: '@bimakolektif', time: '2 jam lalu',
    search: 'bima kolektif musik band latihan gig lokal musik',
    copy: 'Soundcheck sore ini. Lineup kecil, volume nggak kecil. Ketemu di venue nanti. #MusikLokal',
    image: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1200&q=85',
    alt: 'Musisi tampil di panggung', topic: 'Musik', minutes: 120, verified: true
  },
  {
    id: 'sasa', initials: 'SA', avatar: 'a5', name: 'Sasa Anindya', handle: '@sasa.png', time: 'Kemarin',
    search: 'sasa cosplay kostum pop culture komunitas',
    copy: 'Akhirnya berani bawa kostum buatan sendiri ke acara. Masih banyak yang perlu dibenahi, tapi senang bisa ketemu orang-orang yang satu frekuensi.',
    image: 'https://images.unsplash.com/photo-1535223289827-42f1e9919769?auto=format&fit=crop&w=1200&q=85',
    alt: 'Dekorasi warna-warni di sebuah event kreatif', topic: 'Pop culture', minutes: 1440, verified: false
  }
];

export const seededComments = {
  nara: [
    { id: 'n1', who: 'Dimas Pratama', text: 'Langitnya juara, kayak jam 5 sore beneran.', likes: 248 },
    { id: 'n2', who: 'Nara Kinasih', to: 'n1', text: 'Makasih! Itu hasil tiga kali ganti warna.', likes: 87 },
    { id: 'n3', who: 'Rani Ayu', text: 'Pakai cat air atau digital?', likes: 12 },
    { id: 'n4', who: 'Sasa Anindya', to: 'n3', text: 'Aku juga penasaran.', likes: 3 }
  ],
  bima: [
    { id: 'b1', who: 'Yoga S.', text: 'Venue-nya yang kemarin?', likes: 9 },
    { id: 'b2', who: 'Bima Kolektif', to: 'b1', text: 'Yang itu. Datang agak awal ya.', likes: 31 },
    { id: 'b3', who: 'Lia Kartika', text: 'Volume nggak kecil, siap bawa penyumbat telinga.', likes: 512 }
  ],
  sasa: [
    { id: 's1', who: 'Kevin R.', text: 'Detail kostumnya niat banget!', likes: 1024 },
    { id: 's2', who: 'Sasa Anindya', to: 's1', text: 'Huhu makasih, lem tembaknya habis dua pak.', likes: 640 },
    { id: 's3', who: 'Nara Kinasih', text: 'Next bikin tutorialnya dong.', likes: 58 }
  ],
  'event-otaku': [
    { id: 'o1', who: 'Rani Ayu', text: 'Penonton perlu daftar nggak?', likes: 41 },
    { id: 'o2', who: 'Panitia Otaku Parade', to: 'o1', text: 'Tidak, bebas datang. Daftar hanya untuk lomba dan stan.', likes: 193 },
    { id: 'o3', who: 'Kevin R.', text: 'Gas ikut cosplay solo!', likes: 22 }
  ]
};

export const seededHandles = {
  'Dimas Pratama': 'dimaspratama', 'Nara Kinasih': 'naragaris', 'Rani Ayu': 'raniayu',
  'Sasa Anindya': 'sasa.png', 'Yoga S.': 'yoga.s', 'Bima Kolektif': 'bimakolektif',
  'Lia Kartika': 'liakartika', 'Kevin R.': 'kevin.r', 'Panitia Otaku Parade': 'otakuparade'
};

export const seededCommentMinutesAgo = {
  n1: 180, n2: 95, n3: 60, n4: 20, b1: 300, b2: 240, b3: 45,
  s1: 1500, s2: 1200, s3: 400, o1: 2900, o2: 2600, o3: 1000
};

export const baseLikes = { nara: 1320, bima: 486, sasa: 2741, 'event-otaku': 905 };
