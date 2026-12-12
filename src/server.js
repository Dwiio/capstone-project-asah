'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
let express = null; try { express = require('express'); } catch { /* Native HTTP fallback keeps local tests dependency-free. */ }
const { generateReply, PACKAGES } = require('./chatbot');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const DB_FILE = process.env.DB_FILE || path.join(ROOT, 'storage', 'db.json');
const PORT = Number(process.env.PORT || 4177);
const HOST = process.env.HOST || '0.0.0.0';
const sessions = new Map();
const loginAttempts = new Map();
const DAY = 86400000;
const PRICE_MAP = Object.fromEntries(PACKAGES.map(p => [p.name, p.price]));
const PACKAGE_ROWS = [
  { id: 'monthly', name: PACKAGES[2].name, price: 150000, durationDays: 30 },
  { id: 'daily-treadmill', name: PACKAGES[1].name, price: 25000, durationDays: 1 },
  { id: 'daily-no-treadmill', name: PACKAGES[0].name, price: 15000, durationDays: 1 }
];
const DEFAULT_PHOTOS = [
  { id: 'photo-01', src: '/assets/images/gym/gym-01-main-hall.jpg', title: 'Main Workout Hall & Cardio Zone', description: 'Area utama latihan dengan sirkulasi udara alami', category: 'cardio', featured: 'hero' },
  { id: 'photo-02', src: '/assets/images/gym/gym-02-cardio-machines.jpg', title: 'Cardio & Cable Crossover Zone', description: 'Area cardio dan rangkaian mesin latihan', category: 'cardio', featured: null },
  { id: 'photo-03', src: '/assets/images/gym/gym-03-cable-station.jpg', title: 'Multi-Station Cable & Rowing Machine', description: 'Mesin latihan punggung, dada, dan lengan', category: 'weights', featured: null },
  { id: 'photo-04', src: '/assets/images/gym/gym-04-heavy-pulley.jpg', title: 'Heavy-Duty Weight Stack & Attachments', description: 'Sistem katrol dan beban tumpuk', category: 'weights', featured: null },
  { id: 'photo-05', src: '/assets/images/gym/gym-05-smith-dumbbells.jpg', title: 'Smith Machine & Dumbbell Rack', description: 'Area beban bebas dan mesin latihan kaki', category: 'weights', featured: null },
  { id: 'photo-06', src: '/assets/images/gym/gym-06-squat-boxing.jpg', title: 'Power Rack, Barbell & Boxing Area', description: 'Area latihan intensif dan bench', category: 'weights', featured: null },
  { id: 'photo-07', src: '/assets/images/gym/gym-07-strength-machines.jpg', title: 'Strength Training Machines', description: 'Mesin isolasi otot tubuh bagian atas dan bawah', category: 'weights', featured: null },
  { id: 'photo-08', src: '/assets/images/gym/gym-08-training-atmosphere.jpg', title: 'Dedicated Strength & Conditioning Floor', description: 'Suasana latihan dengan pencahayaan alami', category: 'area', featured: null },
  { id: 'photo-09', src: '/assets/images/gym/gym-09-community-workout.jpg', title: 'Active Gym Community', description: 'Suasana latihan bersama member', category: 'area', featured: null },
  { id: 'photo-10', src: '/assets/images/gym/gym-10-locker-lounge.jpg', title: 'Locker Storage & Hydration Station', description: 'Loker penyimpanan dan area istirahat', category: 'area', featured: null },
  { id: 'photo-11', src: '/assets/images/gym/gym-11-exterior-front.jpg', title: 'Power Gym & Fitness — Front', description: 'Tampak depan gedung dan area parkir', category: 'area', featured: 'about' },
  { id: 'photo-12', src: '/assets/images/gym/gym-12-exterior-building.jpg', title: 'Gym Building & Local Access', description: 'Tampak samping bangunan dan akses jalan', category: 'area', featured: null }
];

function isoDate(date = new Date()) { return new Date(date).toISOString().slice(0, 10); }
function shiftDate(date, days) { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + days); return isoDate(d); }
function hashPassword(password, salt) { return crypto.scryptSync(String(password), salt, 64).toString('hex'); }
function safeEqual(a, b) { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }
function defaultDatabase() {
  const today = isoDate();
  const names = ['Aditya Pratama','Nadia Putri','Rizky Ramadhan','Salsa Maharani','Fajar Nugraha','Dimas Saputra','Aulia Rahma','Bima Arya','Citra Lestari','Rafi Kurniawan','Dewi Anggraini','Yoga Pratama','Intan Permata','Arif Setiawan','Nabila Zahra','Bagas Firmansyah','Mira Oktaviani','Galih Wicaksono'];
  const members = names.map((name, i) => {
    const pkg = PACKAGE_ROWS[i % 3];
    const offsets = [-1,0,-2,-4,-8,-12,-16,-20,-25,-31,-35,-40,-48,-60,-75,-90,-100,-120];
    const startDate = shiftDate(today, offsets[i]);
    const endDate = shiftDate(startDate, pkg.durationDays - 1);
    return { id: `MG${today.replaceAll('-','')}-${String(i+1).padStart(3,'0')}`, name, gender: i % 2 ? 'Perempuan' : 'Laki-laki', packageId: pkg.id, packageName: pkg.name, price: pkg.price, startDate, endDate, registeredAt: startDate, notes: '', createdAt: `${startDate}T08:00:00.000Z`, updatedAt: new Date().toISOString() };
  });
  const salt = crypto.randomBytes(16).toString('hex');
  return {
    admin: { username: process.env.ADMIN_USERNAME || 'admin', salt, passwordHash: hashPassword(process.env.ADMIN_PASSWORD || 'powergym2026', salt) },
    packages: PACKAGE_ROWS,
    prices: pricesFromPackages(PACKAGE_ROWS),
    members,
    settings: { gymName: 'Power Gym & Fitness', whatsapp: '082220348804', whatsappUrl: 'https://wa.me/6282220348804', morningHours: '07.00 – 11.00 WIB', eveningHours: '15.00 – 21.00 WIB' }, photos: DEFAULT_PHOTOS,
    activity: []
  };
}
function pricesFromPackages(packages = []) {
  const byId = Object.fromEntries(packages.map(p => [p.id, Number(p.price) || 0]));
  return { dailyNoTreadmill: byId['daily-no-treadmill'] ?? 15000, dailyWithTreadmill: byId['daily-treadmill'] ?? 25000, monthlyWithTreadmill: byId.monthly ?? 150000 };
}
function syncPackagePrices(database) {
  const prices = database.prices || {};
  const values = { 'daily-no-treadmill': prices.dailyNoTreadmill, 'daily-treadmill': prices.dailyWithTreadmill, monthly: prices.monthlyWithTreadmill };
  for (const pkg of database.packages || []) if (Number.isInteger(Number(values[pkg.id])) && Number(values[pkg.id]) >= 0) pkg.price = Number(values[pkg.id]);
  database.prices = pricesFromPackages(database.packages || []);
}
function publicConfig() { return { gymName: db.settings.gymName, whatsapp: db.settings.whatsapp, whatsappUrl: db.settings.whatsappUrl, morningHours: db.settings.morningHours, eveningHours: db.settings.eveningHours, packages: db.packages, prices: db.prices }; }
function validTime(value) { return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value); }
function displayHours(start, end) { return `${start.replace(':','.')} – ${end.replace(':','.')} WIB`; }
function loadDb() {
  if (!fs.existsSync(DB_FILE)) { fs.mkdirSync(path.dirname(DB_FILE), { recursive: true }); saveDb(defaultDatabase()); }
  const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  if (!db.packages || !db.members || !db.admin) throw new Error('Format storage/db.json tidak valid');
  if (!Array.isArray(db.photos)) db.photos = DEFAULT_PHOTOS;
  const defaults={morningStart:'07:00',morningEnd:'11:00',eveningStart:'15:00',eveningEnd:'21:00'};
  for (const [key,value] of Object.entries(defaults)) if (!db.settings[key]) db.settings[key]=value;
  db.settings.morningHours=displayHours(db.settings.morningStart,db.settings.morningEnd);
  db.settings.eveningHours=displayHours(db.settings.eveningStart,db.settings.eveningEnd);
  if (!db.prices || typeof db.prices !== 'object') db.prices = pricesFromPackages(db.packages);
  else syncPackagePrices(db);
  saveDb(db);
  if (process.env.ADMIN_USERNAME) db.admin.username = process.env.ADMIN_USERNAME;
  if (process.env.ADMIN_PASSWORD) { db.admin.salt = crypto.randomBytes(16).toString('hex'); db.admin.passwordHash = hashPassword(process.env.ADMIN_PASSWORD, db.admin.salt); saveDb(db); }
  return db;
}
function saveDb(db) {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, DB_FILE);
}
let db = loadDb();
let removedMemberPhones = false; for (const member of db.members) if (Object.prototype.hasOwnProperty.call(member, 'phone')) { delete member.phone; removedMemberPhones = true; } if (removedMemberPhones) saveDb(db);
function log(action, description) { db.activity.unshift({ id: crypto.randomUUID(), action, description, at: new Date().toISOString() }); db.activity = db.activity.slice(0, 100); saveDb(db); }
function send(res, status, data, headers = {}) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers }); res.end(JSON.stringify(data)); }
function parseCookies(req) { return Object.fromEntries(String(req.headers.cookie || '').split(';').map(x => x.trim()).filter(Boolean).map(x => { const i=x.indexOf('='); return [x.slice(0,i), decodeURIComponent(x.slice(i+1))]; })); }
function readBody(req) { if (req.body && typeof req.body === 'object') return Promise.resolve(req.body); return new Promise((resolve, reject) => { let raw=''; req.on('data', chunk => { raw += chunk; if (raw.length > 8e6) reject(new Error('Payload terlalu besar')); }); req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('JSON tidak valid')); } }); req.on('error', reject); }); }
function sessionFor(req) { const sid = parseCookies(req).pg_session; const s = sessions.get(sid); if (!s || s.expires < Date.now()) { if (sid) sessions.delete(sid); return null; } return s; }
function requireAuth(req, res) { const s = sessionFor(req); if (!s) { send(res, 401, { error: 'Silakan login sebagai admin terlebih dahulu.' }); return null; } return s; }
function requireCsrf(req, res, session) { if (!safeEqual(req.headers['x-csrf-token'] || '', session.csrf)) { send(res, 403, { error: 'Token keamanan tidak valid. Muat ulang halaman dan coba lagi.' }); return false; } return true; }
function currentStatus(m, today = isoDate()) { if (m.endDate < today) return 'expired'; const remaining = Math.round((new Date(`${m.endDate}T12:00:00`) - new Date(`${today}T12:00:00`)) / DAY); return remaining <= 7 ? 'ending' : 'active'; }
function publicMember(m) { const p = db.packages.find(x => x.id === m.packageId); const { phone, ...safeMember } = m; return { ...safeMember, packageName: m.packageName || p?.name || 'Paket tidak diketahui', price: Number(m.price ?? p?.price ?? 0), status: currentStatus(m), daysRemaining: Math.max(0, Math.ceil((new Date(`${m.endDate}T12:00:00`) - new Date(`${isoDate()}T12:00:00`)) / DAY)) }; }
function validateMember(b) {
  if (!String(b.name || '').trim()) return 'Nama lengkap wajib diisi.';
  const p = db.packages.find(x => x.id === b.packageId);
  if (!p) return 'Jenis membership tidak valid.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.startDate || '')) || Number.isNaN(Date.parse(`${b.startDate}T00:00:00Z`))) return 'Tanggal daftar wajib diisi dengan format yang valid.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.endDate || '')) || Number.isNaN(Date.parse(`${b.endDate}T00:00:00Z`))) return 'Tanggal berakhir wajib diisi dengan format yang valid.';
  if (b.endDate < b.startDate) return 'Tanggal berakhir tidak boleh sebelum tanggal daftar.';
  if (b.gender && !['Laki-laki','Perempuan','Tidak disebutkan'].includes(b.gender)) return 'Jenis kelamin tidak valid.';
  return null;
}
function makeMemberId() { const prefix = `MG${isoDate().replaceAll('-','')}`; const max = db.members.filter(m => m.id.startsWith(prefix)).reduce((n,m) => Math.max(n, Number(m.id.split('-').at(-1)) || 0), 0); return `${prefix}-${String(max+1).padStart(3,'0')}`; }
function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
function membershipCsv(period = '30', from = '', to = '') {
  const today = isoDate();
  let start = '', end = today;
  if (from || to) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to || to > today || Number.isNaN(Date.parse(`${from}T00:00:00Z`)) || Number.isNaN(Date.parse(`${to}T00:00:00Z`))) return null;
    start = from; end = to;
  } else {
    const days = Math.max(1, Math.min(366, Number(period) || 30));
    start = shiftDate(today, -days + 1);
  }
  const rows = db.members.filter(m => m.registeredAt >= start && m.registeredAt <= end)
    .sort((a,b) => a.registeredAt.localeCompare(b.registeredAt) || a.name.localeCompare(b.name));
  const headers = ['No','ID Member','Nama Member','Jenis Membership','Tanggal Daftar','Tanggal Berakhir','Biaya (Rp)','Status','Catatan'];
  const lines = [headers.map(csvCell).join(',')];
  rows.forEach((m,i) => {
    const safe = publicMember(m);
    lines.push([i+1,safe.id,safe.name,safe.packageName,safe.registeredAt,safe.endDate,safe.price,
      safe.status === 'active' ? 'Aktif' : safe.status === 'ending' ? 'Akan Habis' : 'Expired',safe.notes || ''].map(csvCell).join(','));
  });
  return { csv: '\uFEFF' + lines.join('\r\n') + '\r\n', start, end, count: rows.length };
}

function analytics(period = '30', from = '', to = '') {
  const all = db.members.map(publicMember); const today = isoDate();
  const startWeek = new Date(`${today}T12:00:00`); startWeek.setDate(startWeek.getDate() - ((startWeek.getDay() + 6) % 7));
  const startMonth = `${today.slice(0,7)}-01`;
  const byDate = (m, start) => m.registeredAt >= start && m.registeredAt <= today;
  const total = all.length;
  const distribution = db.packages.map(p => { const count = all.filter(m => m.packageId === p.id).length; return { id:p.id, name:p.name, count, percentage: total ? Math.round(count / total * 1000) / 10 : 0, price:p.price }; });
  let trend = [];
  {
    let start = from && to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from<=to && to<=today ? from : '';
    let end = start ? to : today;
    if (!start) { const days = Math.max(1,Math.min(366,Number(period)||30)); start=shiftDate(today,-days+1); }
    const countDays=Math.round((new Date(`${end}T12:00:00`)-new Date(`${start}T12:00:00`))/DAY)+1; if(countDays>366) start=shiftDate(end,-365); const safeCountDays=Math.round((new Date(`${end}T12:00:00`)-new Date(`${start}T12:00:00`))/DAY)+1;
    if (safeCountDays<=62) trend=Array.from({length:safeCountDays},(_,i)=>{const date=shiftDate(start,i);return {date,label:date.slice(5),count:db.members.filter(m=>m.registeredAt===date).length};});
    else { const first=new Date(`${start}T12:00:00`); first.setDate(first.getDate()-((first.getDay()+6)%7)); for(let d=isoDate(first);d<=end;d=shiftDate(d,7)){const weekEnd=shiftDate(d,6);trend.push({date:d,label:`${d.slice(5)} – ${weekEnd.slice(5)}`,count:db.members.filter(m=>m.registeredAt>=d&&m.registeredAt<=weekEnd&&m.registeredAt>=start&&m.registeredAt<=end).length});} }
  }
  return { today: all.filter(m => m.registeredAt === today).length, week: all.filter(m => byDate(m, isoDate(startWeek))).length, month: all.filter(m => byDate(m, startMonth)).length, total, active: all.filter(m => m.status === 'active').length, ending: all.filter(m => m.status === 'ending').length, expired: all.filter(m => m.status === 'expired').length, distribution, trend };
}
async function handleApi(req, res, url) {
  const p = url.pathname, method = req.method;
  if (p === '/api/health' && method === 'GET') return send(res, 200, { ok:true, app:'Power Gym & Fitness', storage:'json', timestamp:new Date().toISOString() });
  if ((p === '/api/auth/login' || p === '/api/login') && method === 'POST') {
    const ip = req.socket.remoteAddress || 'unknown'; const a = loginAttempts.get(ip) || { count:0, at:Date.now() }; if (Date.now() - a.at > 900000) { a.count=0; a.at=Date.now(); }
    if (a.count >= 8) return send(res, 429, { error:'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.' });
    let b; try { b = await readBody(req); } catch { return send(res, 400, { error:'Format permintaan tidak valid.' }); }
    const username = String(b.username || b.email || '').trim(); const validUser = safeEqual(username, db.admin.username); const validPass = safeEqual(hashPassword(String(b.password || ''), db.admin.salt), db.admin.passwordHash);
    if (!validUser || !validPass) { a.count++; a.at=Date.now(); loginAttempts.set(ip,a); return send(res, 401, { error:'Username atau password tidak sesuai.' }); }
    loginAttempts.delete(ip); const sid=crypto.randomBytes(32).toString('hex'); const csrf=crypto.randomBytes(24).toString('hex'); sessions.set(sid,{csrf,expires:Date.now()+8*60*60*1000});
    log('LOGIN','Admin berhasil login');
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    return send(res,200,{ user:{username:db.admin.username,name:'Administrator'},csrf },{ 'Set-Cookie':[`pg_session=${sid}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800${secure}`,`pg_csrf=${csrf}; SameSite=Lax; Path=/; Max-Age=28800${secure}`] });
  }
  if ((p === '/api/auth/logout' || p === '/api/logout') && method === 'POST') { const s=requireAuth(req,res); if(!s)return; if(!requireCsrf(req,res,s))return; const sid=parseCookies(req).pg_session; sessions.delete(sid); return send(res,200,{ok:true},{'Set-Cookie':['pg_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0','pg_csrf=; SameSite=Lax; Path=/; Max-Age=0']}); }
  if (p === '/api/me' && method === 'GET') { const s=requireAuth(req,res); if(!s)return; return send(res,200,{user:{username:db.admin.username,name:'Administrator'},csrf:s.csrf}); }
  if (p === '/api/chat' && method === 'POST') { let b; try{b=await readBody(req);}catch{return send(res,400,{error:'Pesan tidak valid.'});} const reply=generateReply(b.message,db.packages,db.settings); return send(res,200,reply); }
  if (p === '/api/public/packages' && method === 'GET') return send(res,200,{items:db.packages,prices:db.prices});
  if (p === '/api/public/config' && method === 'GET') return send(res,200,publicConfig());
  if (p === '/api/public/photos' && method === 'GET') return send(res,200,{items:db.photos,settings:db.settings});
  const session = requireAuth(req,res); if(!session)return;
  if (method !== 'GET' && !requireCsrf(req,res,session)) return;
  if (p === '/api/reports/members.csv' && method === 'GET') {
    const report = membershipCsv(url.searchParams.get('period') || '30', url.searchParams.get('from') || '', url.searchParams.get('to') || '');
    if (!report) return send(res, 400, { error: 'Rentang tanggal tidak valid. Pastikan tanggal awal tidak melewati tanggal akhir dan tanggal akhir tidak melebihi hari ini.' });
    const filename = `Laporan_Membership_${report.start}_sampai_${report.end}.csv`;
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${filename}"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    return res.end(report.csv);
  }
  if (p === '/api/members' && method === 'GET') {
    const search=String(url.searchParams.get('search') ?? url.searchParams.get('q') ?? '').toLowerCase().trim(); const status=url.searchParams.get('status')||''; const type=url.searchParams.get('type')||url.searchParams.get('package')||'';
    let items=db.members.map(publicMember);
    if(search) items=items.filter(m=>m.name.toLowerCase().includes(search)||m.id.toLowerCase().includes(search));
    if(status && status!=='all') items=items.filter(m=>status==='active'?m.status==='active':status==='ending'?m.status==='ending':m.status==='expired'?m.status==='expired':m.status===status);
    if(type && type!=='all') items=items.filter(m=>m.packageId===type||m.packageName===type);
    items.sort((a,b)=>b.registeredAt.localeCompare(a.registeredAt)); return send(res,200,{items,total:items.length});
  }
  if (p === '/api/members' && method === 'POST') {
    let b;try{b=await readBody(req);}catch{return send(res,400,{error:'JSON tidak valid.'});} const error=validateMember(b);if(error)return send(res,422,{error});
    const id=makeMemberId();const pkg=db.packages.find(x=>x.id===b.packageId);const m={id,name:String(b.name).trim(),gender:b.gender||'Tidak disebutkan',packageId:pkg.id,packageName:pkg.name,price:pkg.price,startDate:b.startDate,endDate:b.endDate,registeredAt:b.startDate,notes:String(b.notes||'').slice(0,500),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};db.members.push(m);saveDb(db);log('MEMBER_CREATE',`Member ${id} ditambahkan`);return send(res,201,publicMember(m));
  }
  const match=p.match(/^\/api\/members\/([^/]+)$/);
  if(match){const id=decodeURIComponent(match[1]);const idx=db.members.findIndex(m=>m.id===id);if(idx<0)return send(res,404,{error:'Member tidak ditemukan.'});
    if(method==='GET')return send(res,200,publicMember(db.members[idx]));
    if(method==='PUT'){let b;try{b=await readBody(req);}catch{return send(res,400,{error:'JSON tidak valid.'});}const old=db.members[idx];const {phone: ignoredPhone, ...memberInput}=b;const next={...old,...memberInput,updatedAt:new Date().toISOString()};delete next.phone;const error=validateMember(next);if(error)return send(res,422,{error});const pkg=db.packages.find(x=>x.id===next.packageId);next.packageName=pkg.name;next.price=pkg.price;db.members[idx]=next;saveDb(db);log('MEMBER_UPDATE',`Member ${id} diperbarui`);return send(res,200,publicMember(next));}
    if(method==='DELETE'){db.members.splice(idx,1);saveDb(db);log('MEMBER_DELETE',`Member ${id} dihapus`);return send(res,200,{ok:true});}
  }
  const renew=p.match(/^\/api\/members\/([^/]+)\/renew$/);
  if(renew && method==='POST'){let b;try{b=await readBody(req);}catch{return send(res,400,{error:'JSON tidak valid.'});}const m=db.members.find(x=>x.id===decodeURIComponent(renew[1]));if(!m)return send(res,404,{error:'Member tidak ditemukan.'});const days=Number(b.days);if(![1,30].includes(days))return send(res,422,{error:'Perpanjangan hanya tersedia +1 atau +30 hari.'});const base=m.endDate>=isoDate()?m.endDate:isoDate();m.endDate=shiftDate(base,days);m.updatedAt=new Date().toISOString();saveDb(db);log('MEMBER_RENEW',`Member ${m.id} diperpanjang ${days} hari`);return send(res,200,publicMember(m));}
  if ((p === '/api/analytics/summary' || p === '/api/analytics') && method === 'GET') return send(res,200,analytics(url.searchParams.get('period')||'30',url.searchParams.get('from')||'',url.searchParams.get('to')||''));
  const packageMatch = p.match(/^\/api\/packages\/([^/]+)$/);
  if (packageMatch && method === 'PUT') { let b; try { b = await readBody(req); } catch { return send(res,400,{error:'JSON tidak valid.'}); } const pkg = db.packages.find(x => x.id === decodeURIComponent(packageMatch[1])); if (!pkg) return send(res,404,{error:'Paket tidak ditemukan.'}); const price = Number(b.price); if (!Number.isInteger(price) || price < 0 || price > 10000000) return send(res,422,{error:'Harga paket harus berupa bilangan bulat yang valid.'}); pkg.price = price; db.members.filter(m => m.packageId === pkg.id).forEach(m => { m.price = price; }); db.prices = pricesFromPackages(db.packages); saveDb(db); log('PACKAGE_UPDATE',`Harga ${pkg.name} diperbarui`); return send(res,200,pkg); }
  if (p === '/api/settings' && method === 'GET') return send(res,200,{...db.settings,prices:db.prices});
  if (p === '/api/settings' && method === 'PUT') {
    let b; try { b = await readBody(req); } catch { return send(res,400,{error:'JSON tidak valid.'}); }
    const phone=String(b.whatsapp||db.settings.whatsapp).replace(/[^0-9]/g,'');
    if(phone.length<10||phone.length>15)return send(res,422,{error:'Nomor WhatsApp admin tidak valid.'});
    const timeFields=['morningStart','morningEnd','eveningStart','eveningEnd'];
    for(const key of timeFields){const value=b[key]??db.settings[key]??({morningStart:'07:00',morningEnd:'11:00',eveningStart:'15:00',eveningEnd:'21:00'}[key]);if(!validTime(value))return send(res,422,{error:'Format jam operasional tidak valid.'});b[key]=value;}
    if(b.morningStart>=b.morningEnd||b.eveningStart>=b.eveningEnd)return send(res,422,{error:'Jam selesai harus lebih besar dari jam mulai.'});
    const local=phone.startsWith('62')?`0${phone.slice(2)}`:phone.startsWith('0')?phone:`0${phone}`;
    const intl=local.startsWith('0')?`62${local.slice(1)}`:`62${local}`;
    const incoming=b.prices && typeof b.prices==='object' ? b.prices : null;
    if (incoming) {
      const entries=[['dailyNoTreadmill','daily-no-treadmill'],['dailyWithTreadmill','daily-treadmill'],['monthlyWithTreadmill','monthly']];
      for (const [key,id] of entries) { const value=Number(incoming[key]); if(!Number.isInteger(value)||value<0||value>10000000)return send(res,422,{error:'Semua harga paket harus berupa bilangan bulat antara Rp0 dan Rp10.000.000.'}); }
      db.prices={dailyNoTreadmill:Number(incoming.dailyNoTreadmill),dailyWithTreadmill:Number(incoming.dailyWithTreadmill),monthlyWithTreadmill:Number(incoming.monthlyWithTreadmill)};
      syncPackagePrices(db);
      db.members.forEach(member=>{const pkg=db.packages.find(x=>x.id===member.packageId);if(pkg)member.price=pkg.price;});
    }
    let passwordUpdated=false;
    if (b.adminPassword !== undefined && String(b.adminPassword).length) {
      const nextPassword=String(b.adminPassword);
      if (nextPassword.length < 8 || nextPassword.length > 128) return send(res,422,{error:'Password admin harus terdiri dari 8–128 karakter.'});
      db.admin.salt=crypto.randomBytes(16).toString('hex');
      db.admin.passwordHash=hashPassword(nextPassword,db.admin.salt);
      passwordUpdated=true;
    }
    db.settings={...db.settings,whatsapp:local,whatsappUrl:`https://wa.me/${intl}`,morningStart:b.morningStart,morningEnd:b.morningEnd,eveningStart:b.eveningStart,eveningEnd:b.eveningEnd,morningHours:displayHours(b.morningStart,b.morningEnd),eveningHours:displayHours(b.eveningStart,b.eveningEnd)};
    saveDb(db); log('SETTINGS_UPDATE',`Informasi gym dan harga paket diperbarui${passwordUpdated?' serta password admin diubah':''}`); return send(res,200,{...db.settings,prices:db.prices,packages:db.packages,passwordUpdated});
  }
  if (p === '/api/photos' && method === 'GET') return send(res,200,{items:db.photos});
  if (p === '/api/photos' && method === 'POST') {
    let b;try{b=await readBody(req);}catch{return send(res,400,{error:'Data foto tidak valid atau terlalu besar.'});}
    const title=String(b.title||'').trim(); if(!title)return send(res,422,{error:'Judul foto wajib diisi.'});
    const category=['area','weights','cardio','gallery'].includes(b.category)?b.category:'gallery'; let src=String(b.src||'').trim();
    if(b.dataUrl){const m=String(b.dataUrl).match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);if(!m)return send(res,422,{error:'Format gambar harus PNG, JPG, atau WEBP.'});const bytes=Buffer.from(m[2],'base64');if(bytes.length>5*1024*1024)return send(res,413,{error:'Ukuran gambar maksimal 5 MB.'});const ext=m[1]==='jpeg'?'jpg':m[1];const filename=`facility-${crypto.randomUUID()}.${ext}`;const dir=path.join(PUBLIC,'assets','uploads');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,filename),bytes);src=`/assets/uploads/${filename}`;}
    if(!src||(!src.startsWith('/assets/')&&!/^https?:\/\//i.test(src)))return send(res,422,{error:'Masukkan URL gambar yang valid atau unggah file gambar.'});
    const photo={id:crypto.randomUUID(),src,title:title.slice(0,100),description:String(b.description||'').slice(0,240),category,featured:null,createdAt:new Date().toISOString()};
    if(['hero','about'].includes(b.featured)){db.photos.forEach(x=>{if(x.featured===b.featured)x.featured=null;});photo.featured=b.featured;}
    db.photos.push(photo);saveDb(db);log('PHOTO_CREATE',`Foto ${photo.title} ditambahkan`);return send(res,201,photo);
  }
  const photoMatch=p.match(/^\/api\/photos\/([^/]+)$/);
  if(photoMatch){const id=decodeURIComponent(photoMatch[1]);const photo=db.photos.find(x=>x.id===id);if(!photo)return send(res,404,{error:'Foto tidak ditemukan.'});
    if(method==='PUT'){let b;try{b=await readBody(req);}catch{return send(res,400,{error:'Data foto tidak valid.'});}if(b.title!==undefined)photo.title=String(b.title).trim().slice(0,100);if(b.description!==undefined)photo.description=String(b.description).slice(0,240);if(b.category!==undefined&&['area','weights','cardio','gallery'].includes(b.category))photo.category=b.category;
      if(b.src!==undefined&&String(b.src).trim()){const nextSrc=String(b.src).trim();if(!nextSrc.startsWith('/assets/')&&!/^https?:\/\//i.test(nextSrc))return send(res,422,{error:'URL gambar tidak valid.'});photo.src=nextSrc;}if(b.dataUrl){const m=String(b.dataUrl).match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);if(!m)return send(res,422,{error:'Format gambar tidak didukung.'});const bytes=Buffer.from(m[2],'base64');if(bytes.length>5*1024*1024)return send(res,413,{error:'Ukuran gambar maksimal 5 MB.'});const ext=m[1]==='jpeg'?'jpg':m[1],filename=`facility-${crypto.randomUUID()}.${ext}`;fs.mkdirSync(path.join(PUBLIC,'assets','uploads'),{recursive:true});fs.writeFileSync(path.join(PUBLIC,'assets','uploads',filename),bytes);photo.src=`/assets/uploads/${filename}`;}
      if(b.featured!==undefined){if(['hero','about'].includes(b.featured)){db.photos.forEach(x=>{if(x.featured===b.featured)x.featured=null;});photo.featured=b.featured;}else photo.featured=null;}saveDb(db);log('PHOTO_UPDATE',`Foto ${photo.title} diperbarui`);return send(res,200,photo);}
    if(method==='DELETE'){db.photos=db.photos.filter(x=>x.id!==id);if(photo.src.startsWith('/assets/uploads/')){const f=path.resolve(PUBLIC,photo.src.slice(1));if(f.startsWith(path.join(PUBLIC,'assets','uploads')+path.sep))try{fs.unlinkSync(f)}catch{}}saveDb(db);log('PHOTO_DELETE',`Foto ${photo.title} dihapus`);return send(res,200,{ok:true});}
  }
  return send(res,404,{error:'Endpoint tidak ditemukan.'});
}
function serveStatic(req,res,url) {
  const rel=decodeURIComponent(url.pathname==='/'?'index.html':url.pathname).replace(/^\/+/, '');
  const file=path.resolve(PUBLIC,rel);
  if(!file.startsWith(PUBLIC+path.sep)&&file!==PUBLIC)return send(res,403,{error:'Forbidden'});
  try { const stat=fs.statSync(file); if(!stat.isFile())return send(res,404,{error:'Not found'}); const ext=path.extname(file); const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'}; res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'SAMEORIGIN','Cache-Control':['.html','.css','.js'].includes(ext)?'no-cache':'public, max-age=604800'}); fs.createReadStream(file).pipe(res); }
  catch { return send(res,404,{error:'Not found'}); }
}
function server() {
  if (express) {
    const app=express(); app.disable('x-powered-by'); app.use(express.json({limit:'8mb'}));
    app.use((req,res,next)=>{ const url=new URL(req.originalUrl,'http://localhost'); if(url.pathname.startsWith('/api/')) { Promise.resolve(handleApi(req,res,url)).catch(e=>{console.error(e);if(!res.headersSent)send(res,500,{error:'Terjadi kesalahan internal.'});}); return; } return serveStatic(req,res,url); });
    app.use((err,req,res,next)=>{ if(res.headersSent)return next(err); return send(res,400,{error:'Format JSON tidak valid atau payload terlalu besar.'}); });
    return http.createServer(app);
  }
  return http.createServer(async(req,res)=>{const url=new URL(req.url,'http://localhost');if(url.pathname.startsWith('/api/')){try{return await handleApi(req,res,url);}catch(e){console.error(e);return send(res,500,{error:'Terjadi kesalahan internal.'});}}return serveStatic(req,res,url);});
}
if(require.main===module) server().listen(PORT,HOST,()=>console.log(`Power Gym & Fitness berjalan di http://${HOST}:${PORT}`));
module.exports={server,loadDb,saveDb,validateMember,analytics,publicMember,defaultDatabase,membershipCsv};
