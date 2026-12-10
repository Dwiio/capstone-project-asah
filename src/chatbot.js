'use strict';

const PACKAGES = [
  { name: 'Daily Pass (Without Treadmill)', price: 15000, duration: 'per kunjungan' },
  { name: 'Daily Pass (Include Treadmill)', price: 25000, duration: 'per kunjungan' },
  { name: 'Monthly Pass (Include Treadmill)', price: 150000, duration: '30 hari' }
];
const WA = 'https://wa.me/6282220348804';
const PHONE = '0822-2034-8804';
const ADDRESS = 'Jl. Singosutan No. 79 B, Sembego, Maguwoharjo, Depok, Sleman, Yogyakarta';
const HOURS = '07.00–11.00 WIB dan 15.00–21.00 WIB';
const rupiah = n => `Rp ${new Intl.NumberFormat('id-ID').format(n)}`;

function generateReply(message, packages = PACKAGES, settings = {}) {
  const activePackages = Array.isArray(packages) && packages.length ? packages : PACKAGES;
  const phone = String(settings.whatsapp || PHONE);
  const wa = String(settings.whatsappUrl || (phone ? `https://wa.me/${phone.replace(/\D/g, '').replace(/^0/, '62')}` : WA));
  const hours = settings.morningHours && settings.eveningHours ? `${settings.morningHours} dan ${settings.eveningHours}` : HOURS;
  const q = String(message || '').toLowerCase().trim();
  if (!q) return { intent: 'empty', answer: 'Silakan tuliskan pertanyaan seputar Power Gym & Fitness.' };
  if (/harga|biaya|tarif|price|15k|25k|150k|berapa/.test(q)) {
    return { intent: 'pricing', answer: `Berikut daftar harga Power Gym & Fitness:\n${activePackages.map(p => `• ${p.name}: ${rupiah(p.price)} (${p.duration || `${p.durationDays} hari`})`).join('\n')}\n\nUntuk konfirmasi, hubungi Admin WhatsApp: ${phone} (${wa})` };
  }
  if (/jam|buka|operasional|tutup/.test(q)) return { intent: 'hours', answer: `Jam operasional Power Gym & Fitness: ${hours}.` };
  if (/lokasi|alamat|maps|dimana|di mana/.test(q)) return { intent: 'location', answer: `Lokasi kami: ${ADDRESS}. Silakan gunakan Google Maps untuk petunjuk arah.` };
  if (/fasilitas|alat|mesin|treadmill|dumbbell|barbel|gym/.test(q)) return { intent: 'facilities', answer: 'Power Gym & Fitness memiliki area latihan beban, free weights, dumbbell rack, Smith machine, power rack, cable station, mesin strength, area cardio dan treadmill, sepeda statis, bench, serta loker penyimpanan. Ketersediaan alat tertentu dapat dikonfirmasi langsung kepada admin.' };
  if (/membership|paket|bulanan|daily|monthly|daftar|gabung|perpanjang/.test(q)) return { intent: 'membership', answer: `Tersedia tiga paket resmi:\n${activePackages.map(p => `• ${p.name}: ${rupiah(p.price)}`).join('\n')}\nPendaftaran dan perpanjangan dicatat oleh Admin. Hubungi ${phone} melalui ${wa}.` };
  if (/wa|whatsapp|kontak|admin|telepon|hubungi/.test(q)) return { intent: 'contact', answer: `Hubungi Admin Power Gym & Fitness di ${phone}: ${wa}` };
  if (/halo|hai|hello|selamat/.test(q)) return { intent: 'greeting', answer: 'Halo! Selamat datang di Power Gym & Fitness. Saya bisa membantu menjawab pertanyaan tentang harga, membership, jam operasional, fasilitas, dan lokasi gym.' };
  return { intent: 'fallback', answer: `Maaf, saya belum dapat menjawab pertanyaan tersebut. Saya dapat membantu seputar harga membership, jam operasional (${hours}), fasilitas, dan lokasi gym. Untuk pertanyaan lain, silakan hubungi Admin ${phone} melalui ${wa}.` };
}
module.exports = { generateReply, PACKAGES, WA, PHONE, ADDRESS, HOURS };
