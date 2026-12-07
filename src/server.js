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
    members,
    settings: { gymName: 'Power Gym & Fitness', whatsapp: '0896-7610-5566', whatsappUrl: 'https://wa.me/6289676105566', morningHours: '07.00 – 11.00 WIB', eveningHours: '15.00 – 21.00 WIB' },
    activity: []
  };
}
function loadDb() {
  if (!fs.existsSync(DB_FILE)) { fs.mkdirSync(path.dirname(DB_FILE), { recursive: true }); saveDb(defaultDatabase()); }
  const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  if (!db.packages || !db.members || !db.admin) throw new Error('Format storage/db.json tidak valid');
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
function readBody(req) { if (req.body && typeof req.body === 'object') return Promise.resolve(req.body); return new Promise((resolve, reject) => { let raw=''; req.on('data', chunk => { raw += chunk; if (raw.length > 1e6) reject(new Error('Payload terlalu besar')); }); req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('JSON tidak valid')); } }); req.on('error', reject); }); }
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
  if (p === '/api/chat' && method === 'POST') { let b; try{b=await readBody(req);}catch{return send(res,400,{error:'Pesan tidak valid.'});} const reply=generateReply(b.message,db.packages); return send(res,200,reply); }
  if (p === '/api/public/packages' && method === 'GET') return send(res,200,{items:db.packages});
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
  if (packageMatch && method === 'PUT') { let b; try { b = await readBody(req); } catch { return send(res,400,{error:'JSON tidak valid.'}); } const pkg = db.packages.find(x => x.id === decodeURIComponent(packageMatch[1])); if (!pkg) return send(res,404,{error:'Paket tidak ditemukan.'}); const price = Number(b.price); if (!Number.isInteger(price) || price < 0 || price > 10000000) return send(res,422,{error:'Harga paket harus berupa bilangan bulat yang valid.'}); pkg.price = price; db.members.filter(m => m.packageId === pkg.id).forEach(m => { m.price = price; }); saveDb(db); log('PACKAGE_UPDATE',`Harga ${pkg.name} diperbarui`); return send(res,200,pkg); }
  if (p === '/api/settings' && method === 'GET') return send(res,200,db.settings);
  if (p === '/api/settings' && method === 'PUT') { let b;try{b=await readBody(req);}catch{return send(res,400,{error:'JSON tidak valid.'});}db.settings={...db.settings,gymName:String(b.gymName||db.settings.gymName).slice(0,80),whatsapp:String(b.whatsapp||db.settings.whatsapp).slice(0,30)};saveDb(db);return send(res,200,db.settings); }
  return send(res,404,{error:'Endpoint tidak ditemukan.'});
}
function serveStatic(req,res,url) {
  const rel=decodeURIComponent(url.pathname==='/'?'index.html':url.pathname).replace(/^\/+/, '');
  const file=path.resolve(PUBLIC,rel);
  if(!file.startsWith(PUBLIC+path.sep)&&file!==PUBLIC)return send(res,403,{error:'Forbidden'});
  try { const stat=fs.statSync(file); if(!stat.isFile())return send(res,404,{error:'Not found'}); const ext=path.extname(file); const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'}; res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'SAMEORIGIN','Cache-Control':['.html','.css','.js'].includes(ext)?'no-cache':'public, max-age=604800'}); fs.createReadStream(file).pipe(res); }
  catch { return send(res,404,{error:'Not found'}); }
}
function server() {
  if (express) {
    const app=express(); app.disable('x-powered-by'); app.use(express.json({limit:'1mb'}));
    app.use((req,res,next)=>{ const url=new URL(req.originalUrl,'http://localhost'); if(url.pathname.startsWith('/api/')) { Promise.resolve(handleApi(req,res,url)).catch(e=>{console.error(e);if(!res.headersSent)send(res,500,{error:'Terjadi kesalahan internal.'});}); return; } return serveStatic(req,res,url); });
    app.use((err,req,res,next)=>{ if(res.headersSent)return next(err); return send(res,400,{error:'Format JSON tidak valid atau payload terlalu besar.'}); });
    return http.createServer(app);
  }
  return http.createServer(async(req,res)=>{const url=new URL(req.url,'http://localhost');if(url.pathname.startsWith('/api/')){try{return await handleApi(req,res,url);}catch(e){console.error(e);return send(res,500,{error:'Terjadi kesalahan internal.'});}}return serveStatic(req,res,url);});
}
if(require.main===module) server().listen(PORT,HOST,()=>console.log(`Power Gym & Fitness berjalan di http://${HOST}:${PORT}`));
module.exports={server,loadDb,saveDb,validateMember,analytics,publicMember,defaultDatabase,membershipCsv};
