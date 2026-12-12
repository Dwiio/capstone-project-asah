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

const SYNONYMS = {
  pricing: ['harga','hrg','biaya','tarif','bayar','bayarnya','price','pricelist','ongkos','mahal','murah','brp','berapa','duid','duit','promo','diskon','paket','harian','bulanan','perbulan','perhari','visit','insidentil'],
  hours: ['jam','buka','tutup','jadwal','operasional','operasi','waktu','kapan','pagi','siang','sore','malam','malem','hari','minggu','sabtu','libur','open','close'],
  location: ['lokasi','alamat','dimana','dmn','mana','tempat','tempatnya','letak','posisi','maps','gmaps','google maps','rute','jalan','jln','daerah','area','patokan','ancer'],
  facilities: ['fasilitas','alat','peralatan','perlengkapan','sarana','treadmill','barbel','dumbbell','beban','kardio','cardio','toilet','kamar mandi','wc','loker','locker','parkir','parkiran','ac','wifi','ruangan','lengkap','ada apa aja','mesin'],
  membership: ['member','membership','daftar','pendaftaran','gabung','join','registrasi','regis','syarat','cara daftar','kartu','perpanjang','perpanjangan','extend'],
  contact: ['kontak','contact','wa','whatsapp','nomor','no','tlp','telepon','hp','chat','admin','cs','owner','hubungi','nanya langsung'],
  greeting: ['halo','hallo','hai','hi','assalamualaikum','permisi','min','tes','test','p','hello','selamat']
};

function normalizeText(value) {
  return String(value || '').toLowerCase()
    .replace(/([a-z])\1{2,}/g, '$1$1')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ').trim()
    .replace(/\b(dmna|dmn)\b/g, 'dimana')
    .replace(/\b(aj|aja)\b/g, 'saja')
    .replace(/\b([a-z]{4,})nya\b/g, '$1');
}
function levenshtein(a, b) {
  const row = Array.from({length:b.length+1}, (_,i)=>i);
  for (let i=1;i<=a.length;i++) {
    let prev=row[0]; row[0]=i;
    for(let j=1;j<=b.length;j++) {
      const old=row[j];
      row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));
      prev=old;
    }
  }
  return row[b.length];
}
function similar(token, keyword) {
  if (token === keyword) return true;
  if (keyword.length >= 4 && token.length >= 4 && (token.includes(keyword) || keyword.includes(token))) return true;
  if (token.length < 2 || keyword.length < 3) return false;
  const distance=levenshtein(token,keyword);
  return distance <= (Math.max(token.length,keyword.length) >= 9 ? 2 : 1);
}
function detectIntent(message) {
  const normalized=normalizeText(message);
  if (!normalized) return 'empty';
  const tokens=normalized.split(' ');
  const scores={};
  for (const [intent, words] of Object.entries(SYNONYMS)) {
    let score=0;
    for(const keyword of words) {
      if(keyword.includes(' ')) {
        if(normalized.includes(keyword)) score+=2;
      } else if(tokens.some(token=>similar(token,keyword))) score+=1;
    }
    scores[intent]=score;
  }
  // Sapaan berdiri sendiri tidak boleh mengalahkan konteks pertanyaan.
  const ranked=Object.entries(scores).sort((a,b)=>b[1]-a[1]);
  if (!ranked[0] || ranked[0][1]===0) return 'fallback';
  if (ranked[0][0]==='greeting' && tokens.length>1 && ranked[1][1]>0) return ranked[1][0];
  if (ranked[0][0]==='greeting' && tokens.length>1 && tokens.some(t=>['harga','jam','lokasi','fasilitas','membership'].includes(t))) return 'fallback';
  return ranked[0][0];
}
function generateReply(message, packages = PACKAGES, settings = {}) {
  const activePackages = Array.isArray(packages) && packages.length ? packages : PACKAGES;
  const phone = String(settings.whatsapp || PHONE);
  const wa = String(settings.whatsappUrl || (phone ? `https://wa.me/${phone.replace(/\D/g, '').replace(/^0/, '62')}` : WA));
  const hours = settings.morningHours && settings.eveningHours ? `${settings.morningHours} dan ${settings.eveningHours}` : HOURS;
  const intent=detectIntent(message);
  if (intent==='empty') return { intent:'empty', answer:'Silakan tuliskan pertanyaan seputar Power Gym & Fitness.' };
  if (intent==='pricing') return { intent:'pricing', answer:`Berikut daftar harga Power Gym & Fitness:\n${activePackages.map(p=>`• ${p.name}: ${rupiah(p.price)} (${p.duration || `${p.durationDays} hari`})`).join('\n')}\n\nUntuk konfirmasi, hubungi Admin WhatsApp: ${phone} (${wa})` };
  if (intent==='hours') return { intent:'hours', answer:`Jam operasional Power Gym & Fitness: ${hours}.` };
  if (intent==='location') return { intent:'location', answer:`Lokasi kami: ${ADDRESS}. Silakan gunakan Google Maps untuk petunjuk arah.` };
  if (intent==='facilities') return { intent:'facilities', answer:'Power Gym & Fitness memiliki area latihan beban, free weights, dumbbell rack, Smith machine, power rack, cable station, mesin strength, area cardio dan treadmill, sepeda statis, bench, serta loker penyimpanan. Paket Daily Pass Include Treadmill tersedia bagi pengunjung yang ingin menggunakan treadmill.' };
  if (intent==='membership') return { intent:'membership', answer:`Tersedia tiga paket resmi:\n${activePackages.map(p=>`• ${p.name}: ${rupiah(p.price)}`).join('\n')}\nPendaftaran dan perpanjangan dicatat oleh Admin. Hubungi ${phone} melalui ${wa}.` };
  if (intent==='contact') return { intent:'contact', answer:`Hubungi Admin Power Gym & Fitness di ${phone}: ${wa}` };
  if (intent==='greeting') return { intent:'greeting', answer:'Halo! Selamat datang di Power Gym & Fitness. Saya bisa membantu menjawab pertanyaan tentang harga, membership, jam operasional, fasilitas, dan lokasi gym.' };
  return { intent:'fallback', answer:`Maaf, saya belum memahami pertanyaan tersebut. Saya bisa membantu tentang harga/paket, jam buka, lokasi, fasilitas, dan pendaftaran membership. Pilih topik yang tersedia atau hubungi Admin ${phone} melalui WhatsApp: ${wa}.` };
}
module.exports = { generateReply, detectIntent, normalizeText, levenshtein, PACKAGES, WA, PHONE, ADDRESS, HOURS };
