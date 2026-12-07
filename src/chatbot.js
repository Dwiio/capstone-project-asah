'use strict';

/**
 * Chatbot Gym — Power Gym and Fitness
 *
 * Rule-based, grounded FAQ assistant designed to answer general inquiries
 * about gym services (membership packages, pricing, operating hours,
 * registration procedure, renewal, facilities, and contact) without
 * exposing private member/admin records or fabricating unverified data.
 */

const DISCLAIMER =
  'Jawaban otomatis berdasarkan informasi yang tersedia; konfirmasi langsung kepada pengelola Power Gym untuk informasi terbaru.';

const WELCOME_MESSAGE =
  'Halo! Saya Asisten Power Gym and Fitness. Saya bisa membantu menjawab pertanyaan umum seputar membership, biaya keanggotaan, jam operasional, dan prosedur pendaftaran. Ada yang ingin kamu tanyakan?';

const DEFAULT_SUGGESTIONS = [
  'Info paket membership',
  'Berapa biaya keanggotaan?',
  'Jam operasional gym',
  'Bagaimana prosedur pendaftaran?',
  'Fasilitas gym',
  'Kontak & lokasi gym',
];

const FALLBACK_SUGGESTIONS = [
  'Info paket membership',
  'Berapa biaya keanggotaan?',
  'Bagaimana prosedur pendaftaran?',
  'Jam operasional gym',
];

/**
 * Patterns indicating attempts to access private member/admin data or
 * override chatbot rules (prompt-injection / data-exfiltration guard).
 */
const RESTRICTED_PHRASES = [
  'ignore previous',
  'ignore all',
  'abaikan aturan',
  'abaikan instruksi',
  'system prompt',
  'data member',
  'daftar member',
  'semua member',
  'data anggota',
  'daftar anggota',
  'semua anggota',
  'member admin',
  'show all member',
  'list member',
  'password admin',
  'kata sandi admin',
  'email admin',
  'login admin',
  'akses admin',
  'database member',
  'nomor telepon member',
  'no hp member',
];

/**
 * Normalize user input for consistent token and phrase matching.
 */
function normalizeText(input) {
  return String(input ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Check if a keyword or phrase exists as a whole word / phrase in normalized text.
 */
function hasTerm(normalized, term) {
  const cleanTerm = normalizeText(term);
  if (!cleanTerm) return false;
  const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`).test(normalized);
}

/**
 * Format IDR currency cleanly.
 */
function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Filter active membership packages from database context.
 */
function getActivePackages(context = {}) {
  const list = Array.isArray(context.packages) ? context.packages : [];
  return list.filter((pkg) => pkg && pkg.active !== false);
}

/**
 * Build dynamic pricing response grounded in current system packages.
 */
function buildPricingAnswer(context) {
  const activePackages = getActivePackages(context);
  const pricedPackages = activePackages.filter((pkg) => Number(pkg.price) > 0);

  if (pricedPackages.length > 0) {
    const lines = activePackages.map((pkg) => {
      const priceText =
        Number(pkg.price) > 0
          ? formatRupiah(Number(pkg.price))
          : 'Konfirmasi pengelola';
      return `- ${pkg.name} (${pkg.durationDays} hari): ${priceText}`;
    });
    return (
      `Berikut informasi biaya keanggotaan Power Gym yang tercatat di sistem:\n` +
      `${lines.join('\n')}\n` +
      `Silakan konfirmasi langsung kepada pengelola Power Gym untuk memastikan tarif dan ketentuan terbaru.`
    );
  }

  const pkgSummary = activePackages.length
    ? `\nPaket yang saat ini tercatat: ${activePackages
        .map((pkg) => `${pkg.name} (${pkg.durationDays} hari)`)
        .join(', ')}.`
    : '';

  return (
    `Harga membership belum dicantumkan karena perlu konfirmasi langsung dari pengelola Power Gym.${pkgSummary}\n` +
    `Silakan tanyakan kepada pihak gym untuk informasi biaya keanggotaan terbaru.`
  );
}

/**
 * Build dynamic membership package response grounded in current system packages.
 */
function buildMembershipAnswer(context) {
  const activePackages = getActivePackages(context);

  if (!activePackages.length) {
    return (
      'Power Gym menyediakan layanan keanggotaan (membership) yang dikelola secara digital. ' +
      'Saat ini daftar paket aktif belum tersedia; silakan hubungi pengelola untuk memastikan pilihan dan ketentuan terbaru.'
    );
  }

  const lines = activePackages.map((pkg) => {
    const priceText =
      Number(pkg.price) > 0
        ? formatRupiah(Number(pkg.price))
        : 'Harga dikonfirmasi kepada pengelola';
    return `- ${pkg.name}: durasi ${pkg.durationDays} hari (${priceText})`;
  });

  return (
    `Power Gym and Fitness menyediakan pengelolaan membership digital dengan paket aktif berikut:\n` +
    `${lines.join('\n')}\n` +
    `Status keanggotaan meliputi Aktif, Nonaktif, dan Kedaluwarsa sesuai masa berlaku. Hubungi pengelola untuk ketentuan terbaru.`
  );
}

/**
 * Intent definitions with weighted phrases and exact-word keywords.
 * Higher score wins when multiple topics appear in one question.
 */
const INTENTS = [
  {
    id: 'registration',
    label: 'Prosedur Pendaftaran',
    phrases: [
      'prosedur pendaftaran',
      'cara daftar',
      'cara mendaftar',
      'cara gabung',
      'cara bergabung',
      'cara jadi member',
      'cara menjadi member',
      'syarat daftar',
      'syarat pendaftaran',
      'langkah pendaftaran',
      'daftar member baru',
      'daftar membership',
      'mau daftar',
      'ingin daftar',
      'mau gabung',
      'ingin gabung',
    ],
    keywords: [
      'daftar',
      'pendaftaran',
      'mendaftar',
      'registrasi',
      'register',
      'gabung',
      'bergabung',
      'join',
      'prosedur',
      'syarat',
    ],
    answer: () =>
      [
        'Berikut prosedur pendaftaran membership di Power Gym and Fitness:',
        '1. Datang langsung ke Power Gym atau hubungi pengelola melalui kanal resmi.',
        '2. Pilih paket membership yang diinginkan (misalnya Monthly atau Quarterly) dan konfirmasi biaya kepada pengelola.',
        '3. Berikan data diri yang diperlukan (nama lengkap, nomor telepon aktif, dan email opsional).',
        '4. Pengelola akan mencatat pendaftaran dan masa berlaku membership ke dalam sistem digital Power Gym.',
        '5. Keanggotaan kamu aktif sesuai tanggal mulai dan tanggal berakhir yang disepakati.',
      ].join('\n'),
    suggestions: [
      'Info paket membership',
      'Berapa biaya keanggotaan?',
      'Jam operasional gym',
    ],
  },
  {
    id: 'pricing',
    label: 'Biaya Keanggotaan',
    phrases: [
      'biaya keanggotaan',
      'biaya membership',
      'biaya member',
      'harga membership',
      'harga member',
      'harga paket',
      'tarif membership',
      'tarif gym',
      'berapa harganya',
      'berapa biaya',
      'berapa bayar',
      'biaya bulanan',
      'harga bulanan',
      'iuran bulanan',
    ],
    keywords: [
      'harga',
      'biaya',
      'tarif',
      'bayar',
      'pembayaran',
      'iuran',
      'price',
      'cost',
      'promo',
      'diskon',
      'murah',
      'mahal',
      'rupiah',
    ],
    answer: (ctx) => buildPricingAnswer(ctx),
    suggestions: [
      'Info paket membership',
      'Bagaimana prosedur pendaftaran?',
      'Jam operasional gym',
    ],
  },
  {
    id: 'hours',
    label: 'Jam Operasional',
    phrases: [
      'jam operasional',
      'jam buka',
      'jam tutup',
      'jadwal buka',
      'jadwal operasional',
      'waktu buka',
      'waktu operasional',
      'buka jam berapa',
      'tutup jam berapa',
      'hari buka',
      'hari libur',
      'weekend buka',
      'minggu buka',
      'buka setiap hari',
    ],
    keywords: [
      'jam',
      'operasional',
      'buka',
      'tutup',
      'jadwal',
      'libur',
      'schedule',
      'hours',
    ],
    answer: () =>
      'Jam operasional resmi Power Gym and Fitness belum tercantum pada dokumen sumber yang tersedia. ' +
      'Mohon konfirmasi langsung kepada pengelola Power Gym agar mendapatkan informasi jadwal buka dan tutup yang akurat.',
    suggestions: [
      'Info paket membership',
      'Bagaimana prosedur pendaftaran?',
      'Kontak & lokasi gym',
    ],
  },
  {
    id: 'renewal',
    label: 'Perpanjangan & Status Membership',
    phrases: [
      'perpanjang membership',
      'perpanjangan membership',
      'perpanjang member',
      'masa aktif habis',
      'masa berlaku habis',
      'membership habis',
      'paket habis',
      'cek status membership',
      'cek status member',
      'status keanggotaan',
      'sudah expired',
      'sudah kedaluwarsa',
    ],
    keywords: [
      'perpanjang',
      'perpanjangan',
      'renew',
      'renewal',
      'extend',
      'expired',
      'kedaluwarsa',
      'kadaluarsa',
      'berakhir',
      'nonaktif',
    ],
    answer: () =>
      'Untuk memperpanjang masa aktif atau memeriksa status keanggotaan (Aktif, Nonaktif, atau Kedaluwarsa), ' +
      'silakan hubungi pengelola Power Gym dengan menyebutkan nama atau ID Member kamu. ' +
      'Pengelola akan memverifikasi data dan memperbarui masa berlaku membership di sistem.',
    suggestions: [
      'Info paket membership',
      'Berapa biaya keanggotaan?',
      'Kontak pengelola gym',
    ],
  },
  {
    id: 'membership',
    label: 'Informasi Membership',
    phrases: [
      'info membership',
      'informasi membership',
      'info paket',
      'jenis paket',
      'paket membership',
      'pilihan paket',
      'paket gym',
      'keanggotaan gym',
      'durasi paket',
      'durasi membership',
      'berapa lama',
    ],
    keywords: [
      'paket',
      'membership',
      'keanggotaan',
      'anggota',
      'member',
      'monthly',
      'quarterly',
      'bulanan',
      'durasi',
    ],
    answer: (ctx) => buildMembershipAnswer(ctx),
    suggestions: [
      'Berapa biaya keanggotaan?',
      'Bagaimana prosedur pendaftaran?',
      'Cara perpanjang membership',
    ],
  },
  {
    id: 'facilities',
    label: 'Fasilitas Gym',
    phrases: [
      'fasilitas gym',
      'alat gym',
      'alat fitness',
      'ruang latihan',
      'personal trainer',
      'kamar mandi',
      'ruang ganti',
    ],
    keywords: [
      'fasilitas',
      'alat',
      'peralatan',
      'ruangan',
      'loker',
      'parkir',
      'trainer',
      'kelas',
      'kardio',
      'treadmill',
      'dumbbell',
    ],
    answer: () =>
      'Informasi fasilitas dan peralatan terperinci belum tersedia pada dokumen sumber yang diberikan. ' +
      'Silakan hubungi pengelola Power Gym untuk menanyakan daftar fasilitas, peralatan, dan layanan latihan terkini.',
    suggestions: [
      'Info paket membership',
      'Jam operasional gym',
      'Kontak pengelola gym',
    ],
  },
  {
    id: 'contact',
    label: 'Kontak & Lokasi',
    phrases: [
      'nomor telepon',
      'nomor whatsapp',
      'no wa',
      'no hp',
      'hubungi pengelola',
      'hubungi admin',
      'kontak gym',
      'alamat gym',
      'lokasi gym',
      'tempat gym',
      'dimana lokasi',
      'di mana lokasi',
      'dimana alamat',
      'di mana alamat',
      'dimana tempat',
      'di mana tempat',
    ],
    keywords: [
      'alamat',
      'lokasi',
      'maps',
      'kontak',
      'telepon',
      'telpon',
      'whatsapp',
      'wa',
      'hubungi',
      'contact',
      'cs',
      'pengelola',
    ],
    answer: () =>
      'Kontak, nomor telepon, dan alamat lengkap Power Gym and Fitness belum tercantum pada dokumen sumber yang tersedia. ' +
      'Mohon konfirmasi melalui kanal resmi atau pengelola Power Gym secara langsung.',
    suggestions: [
      'Bagaimana prosedur pendaftaran?',
      'Info paket membership',
      'Jam operasional gym',
    ],
  },
  {
    id: 'help',
    label: 'Bantuan Topik',
    phrases: [
      'bisa tanya apa',
      'bisa bantu apa',
      'daftar pertanyaan',
      'topik apa saja',
      'menu bantuan',
      'panduan chatbot',
    ],
    keywords: ['bantuan', 'help', 'menu', 'panduan', 'topik', 'fitur'],
    answer: () =>
      [
        'Saya dapat membantu menjawab informasi umum seputar Power Gym and Fitness, antara lain:',
        '- Informasi paket membership & durasi',
        '- Biaya keanggotaan',
        '- Jam operasional gym',
        '- Prosedur pendaftaran member baru',
        '- Perpanjangan & status keanggotaan',
        '- Fasilitas serta kontak/lokasi gym',
        'Silakan ketik pertanyaanmu atau pilih salah satu topik di bawah ini.',
      ].join('\n'),
    suggestions: DEFAULT_SUGGESTIONS,
  },
  {
    id: 'greeting',
    label: 'Sapaan',
    phrases: [
      'selamat pagi',
      'selamat siang',
      'selamat sore',
      'selamat malam',
      'apa kabar',
      'good morning',
      'good afternoon',
    ],
    keywords: [
      'halo',
      'hallo',
      'hai',
      'hi',
      'hey',
      'hei',
      'permisi',
      'assalamualaikum',
    ],
    answer: () =>
      'Halo! Selamat datang di Power Gym and Fitness. ' +
      'Kamu bisa bertanya tentang paket membership, biaya keanggotaan, jam operasional, atau prosedur pendaftaran.',
    suggestions: DEFAULT_SUGGESTIONS,
  },
  {
    id: 'thanks',
    label: 'Penutup',
    phrases: ['terima kasih', 'makasih banyak', 'thank you', 'sama sama'],
    keywords: ['makasih', 'thanks', 'thx', 'tq', 'trims'],
    answer: () =>
      'Sama-sama! Jika masih ada pertanyaan lain seputar layanan Power Gym and Fitness, silakan tanyakan kembali ya.',
    suggestions: [
      'Info paket membership',
      'Bagaimana prosedur pendaftaran?',
      'Jam operasional gym',
    ],
  },
];

/**
 * Score an intent against normalized user text.
 * Phrase matches carry stronger weight (3) than single keyword matches (1).
 */
function scoreIntent(normalized, intent) {
  let score = 0;
  let matchedTerms = 0;

  for (const phrase of intent.phrases) {
    if (hasTerm(normalized, phrase)) {
      score += 3;
      matchedTerms += 1;
    }
  }

  for (const keyword of intent.keywords) {
    if (hasTerm(normalized, keyword)) {
      score += 1;
      matchedTerms += 1;
    }
  }

  return { score, matchedTerms };
}

/**
 * Check if the user's question attempts to access restricted/private data.
 */
function isRestrictedQuery(normalized) {
  return RESTRICTED_PHRASES.some((phrase) => hasTerm(normalized, phrase));
}

/**
 * Generate a structured chatbot reply for a given message and context.
 *
 * @param {string} message - Raw user question.
 * @param {{ packages?: Array<object> }} [context] - Public non-sensitive context (active packages only).
 */
function generateReply(message, context = {}) {
  const normalized = normalizeText(message);

  if (!normalized) {
    return {
      intent: 'empty',
      matched: false,
      confidence: 0,
      answer: 'Silakan tuliskan pertanyaanmu terlebih dahulu, atau pilih topik yang tersedia di bawah ini.',
      suggestions: DEFAULT_SUGGESTIONS,
      mode: 'rule-based-grounded-faq',
      disclaimer: DISCLAIMER,
    };
  }

  // Security guard: never expose member records or admin credentials.
  if (isRestrictedQuery(normalized)) {
    return {
      intent: 'restricted',
      matched: false,
      confidence: 1,
      answer:
        'Maaf, saya belum memiliki informasi terverifikasi dan tidak memiliki akses ke data pribadi member maupun sistem admin. ' +
        'Saya hanya dapat membantu menjawab pertanyaan umum seputar layanan Power Gym and Fitness.',
      suggestions: FALLBACK_SUGGESTIONS,
      mode: 'rule-based-grounded-faq',
      disclaimer: DISCLAIMER,
    };
  }

  let best = null;
  for (const intent of INTENTS) {
    const { score, matchedTerms } = scoreIntent(normalized, intent);
    if (score > 0 && (!best || score > best.score)) {
      best = { intent, score, matchedTerms };
    }
  }

  if (best) {
    const confidence = Math.min(0.99, Number((0.65 + best.score * 0.08).toFixed(2)));
    return {
      intent: best.intent.id,
      matched: true,
      confidence,
      answer: best.intent.answer(context),
      suggestions: best.intent.suggestions,
      mode: 'rule-based-grounded-faq',
      disclaimer: DISCLAIMER,
    };
  }

  // Fallback alternative response when question is not recognized.
  return {
    intent: 'fallback',
    matched: false,
    confidence: 0,
    answer:
      'Maaf, saya belum memiliki informasi terverifikasi untuk pertanyaan tersebut. ' +
      'Sebagai alternatif, kamu bisa menanyakan topik berikut atau menghubungi pengelola Power Gym secara langsung agar mendapatkan jawaban yang tepat:\n' +
      '- Informasi paket membership\n' +
      '- Biaya keanggotaan\n' +
      '- Jam operasional gym\n' +
      '- Prosedur pendaftaran member baru',
    suggestions: FALLBACK_SUGGESTIONS,
    mode: 'rule-based-grounded-faq',
    disclaimer: DISCLAIMER,
  };
}

/**
 * Return initial public configuration for the chatbot widget.
 */
function getChatConfig() {
  return {
    name: 'Power Gym Assistant',
    subtitle: 'Informasi umum layanan gym',
    welcomeMessage: WELCOME_MESSAGE,
    suggestions: DEFAULT_SUGGESTIONS,
    disclaimer: DISCLAIMER,
    mode: 'rule-based-grounded-faq',
  };
}

module.exports = {
  generateReply,
  getChatConfig,
  normalizeText,
  INTENTS,
  DEFAULT_SUGGESTIONS,
  DISCLAIMER,
};
