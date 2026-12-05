'use strict';

const express = require('express');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const PUB = path.join(ROOT, 'public');
const DEMO_SEED = path.join(ROOT, 'fixtures', 'demo-seed.json');
const MAX_JSON_BODY_BYTES = 8 * 1024 * 1024;
const MAX_PAYMENT_PROOF_BYTES = 5 * 1024 * 1024;

// Minimal .env loader (no third-party dependency); existing process variables take precedence.
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
}

const PORT = Number(process.env.PORT || 4177);
const HOST = process.env.HOST || '127.0.0.1';

const sessions = new Map();
const attempts = new Map();
const chatAttempts = new Map();
const paymentProofs = new Map();

const scrypt = (p, s) => crypto.scryptSync(p, s, 64).toString('hex');

const hashPass = (p) => {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: scrypt(p, salt) };
};

const safeEqual = (a, b) => {
  try {
    return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  } catch {
    return false;
  }
};

function initial() {
  const admin = hashPass(process.env.ADMIN_PASSWORD || 'ChangeMe!2026');
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const createdAt = now.toISOString();
  const d = (n) => {
    const x = new Date(today);
    x.setUTCDate(x.getUTCDate() + n);
    return x.toISOString().slice(0, 10);
  };
  const seed = JSON.parse(fs.readFileSync(DEMO_SEED, 'utf8'));

  return {
    users: [
      {
        id: 'USR-001',
        name: 'Administrator',
        email: process.env.ADMIN_EMAIL || 'admin@powergym.local',
        ...admin,
        role: 'admin',
        createdAt,
      },
    ],
    packages: seed.packages,
    members: seed.members.map(({ startOffsetDays, endOffsetDays, ...member }) => ({
      ...member,
      startDate: d(startOffsetDays),
      endDate: d(endOffsetDays),
      paymentProof: null,
      createdAt,
      updatedAt: createdAt,
      deletedAt: null,
    })),
    logs: [],
    chat: [],
  };
}

function load() {
  return structuredClone(db);
}

function resetDemoData() {
  db = initial();
  sessions.clear();
  attempts.clear();
  chatAttempts.clear();
  paymentProofs.clear();
  return load();
}

let db = initial();

function statusOf(m) {
  if (m.deletedAt) return 'deleted';
  return m.endDate < new Date().toISOString().slice(0, 10)
    ? 'expired'
    : m.status === 'inactive'
      ? 'inactive'
      : 'active';
}

function log(action, detail, user = 'system') {
  db.logs.unshift({
    id: crypto.randomUUID(),
    action,
    detail,
    user,
    at: new Date().toISOString(),
  });
  db.logs = db.logs.slice(0, 200);
}

function cookie(req, name) {
  const raw = req.headers.cookie || '';
  const m = raw.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : '';
}

function session(req) {
  const id = cookie(req, 'pg_session');
  const s = sessions.get(id);
  if (!s) return null;
  if (Date.now() - s.last > 8 * 60 * 60 * 1000) {
    sessions.delete(id);
    return null;
  }
  s.last = Date.now();
  return s;
}

function send(res, status, obj, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(JSON.stringify(obj));
}

function parse(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      if (tooLarge) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_JSON_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) {
        const error = Error('Payload too large');
        error.status = 413;
        reject(error);
        return;
      }
      try {
        const body = Buffer.concat(chunks).toString('utf8');
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function parseFailure(res, error, message) {
  if (error.status === 413) {
    return send(res, 413, { error: 'Ukuran permintaan melebihi batas 8 MB' });
  }
  return send(res, 400, { error: message });
}

function proofError(message) {
  const error = Error(message);
  error.status = 422;
  return error;
}

function storePaymentProof(file) {
  if (file === undefined || file === null) return null;
  if (!file || typeof file !== 'object' || Array.isArray(file)) {
    throw proofError('Bukti pembayaran tidak valid');
  }

  const originalName = path.basename(clean(file.name, 255));
  const extension = path.extname(originalName).toLowerCase();
  const mimeType = file.mimeType;
  const isPng = extension === '.png' && mimeType === 'image/png';
  const isJpeg = ['.jpg', '.jpeg'].includes(extension) && mimeType === 'image/jpeg';
  if (!originalName || (!isPng && !isJpeg)) {
    throw proofError('Bukti harus berupa file PNG, JPG, atau JPEG');
  }

  const match = typeof file.data === 'string'
    ? file.data.match(/^data:(image\/png|image\/jpeg);base64,([A-Za-z0-9+/]+={0,2})$/)
    : null;
  if (!match || match[1] !== mimeType) {
    throw proofError('Isi file bukti pembayaran tidak valid');
  }

  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length || bytes.toString('base64') !== match[2]) {
    throw proofError('Isi file bukti pembayaran tidak valid');
  }
  if (bytes.length > MAX_PAYMENT_PROOF_BYTES) {
    throw proofError('Ukuran bukti pembayaran maksimal 5 MB');
  }
  if (!Number.isInteger(file.size) || file.size !== bytes.length) {
    throw proofError('Ukuran file bukti pembayaran tidak cocok');
  }

  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const hasPngSignature = bytes.length >= pngSignature.length &&
    bytes.subarray(0, pngSignature.length).equals(pngSignature);
  const hasJpegSignature = bytes.length >= 3 &&
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if ((isPng && !hasPngSignature) || (isJpeg && !hasJpegSignature)) {
    throw proofError('Isi file tidak sesuai dengan format gambar yang dipilih');
  }

  const storageKey = `${crypto.randomUUID()}${isPng ? '.png' : '.jpg'}`;
  paymentProofs.set(storageKey, bytes);

  return {
    storageKey,
    originalName,
    mimeType,
    sizeBytes: bytes.length,
    uploadedAt: new Date().toISOString(),
  };
}

function removeStoredPaymentProof(proof) {
  if (!proof || !/^[a-f0-9-]{36}\.(png|jpg)$/.test(proof.storageKey || '')) return;
  paymentProofs.delete(proof.storageKey);
}

function clean(v, max = 180) {
  return String(v ?? '').trim().slice(0, max);
}

function csrf(req, res, s) {
  const token = cookie(req, 'pg_csrf');
  if (!token || !s || !safeEqual(token, s.csrf) || !safeEqual(req.headers['x-csrf-token'] || '', s.csrf)) {
    send(res, 403, { error: 'CSRF validation failed' });
    return false;
  }
  return true;
}

function auth(req, res) {
  const s = session(req);
  if (!s) {
    send(res, 401, { error: 'Authentication required' });
    return null;
  }
  return s;
}

function publicMember(m) {
  const { deletedAt, paymentProof, ...x } = m;
  const reminder = reminderInfo(m);
  return {
    ...x,
    status: statusOf(m),
    ...(paymentProof
      ? {
          paymentProof: {
            originalName: paymentProof.originalName,
            mimeType: paymentProof.mimeType,
            sizeBytes: paymentProof.sizeBytes,
            uploadedAt: paymentProof.uploadedAt,
          },
        }
      : {}),
    ...(reminder || {}),
  };
}

function reminderInfo(m) {
  if (statusOf(m) !== 'active') return null;

  const today = new Date().toISOString().slice(0, 10);
  const todayTime = Date.parse(`${today}T00:00:00.000Z`);
  const endTime = Date.parse(`${m.endDate}T00:00:00.000Z`);
  if (!Number.isFinite(todayTime) || !Number.isFinite(endTime)) return null;

  const daysRemaining = Math.round((endTime - todayTime) / 86400000);
  if (daysRemaining < 0 || daysRemaining > 7) return null;

  return {
    daysRemaining,
    reminderLevel: daysRemaining <= 3 ? 'H-3' : 'H-7',
  };
}

function analytics() {
  const all = db.members.filter((m) => !m.deletedAt);
  const active = all.filter((m) => statusOf(m) === 'active');
  const expired = all.filter((m) => statusOf(m) === 'expired');
  const inactive = all.filter((m) => statusOf(m) === 'inactive');
  const ending = active.map(publicMember).filter((member) => member.reminderLevel);
  const membersWithoutPaymentProof = all.filter((member) => !member.paymentProof).length;

  const byPackage = db.packages.map((p) => ({
    name: p.name,
    count: all.filter((m) => m.packageId === p.id).length,
  }));

  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - (5 - i));
    const key = d.toISOString().slice(0, 7);
    return {
      month: key,
      count: all.filter((m) => m.createdAt.slice(0, 7) === key).length,
    };
  });

  return {
    total: all.length,
    active: active.length,
    expired: expired.length,
    inactive: inactive.length,
    endingSoon: ending.length,
    membersWithoutPaymentProof,
    packages: byPackage,
    monthly,
    endingMembers: ending,
  };
}

const faq = [
  {
    keys: ['harga', 'biaya', 'tarif', 'berapa'],
    answer:
      'Harga membership belum dicantumkan karena perlu konfirmasi langsung dari pengelola Power Gym. Silakan tanyakan kepada pihak gym untuk informasi harga terbaru.',
  },
  {
    keys: ['paket', 'membership', 'anggota', 'member'],
    answer:
      'Power Gym menyediakan pengelolaan membership. Jenis paket yang saat ini tercatat dapat dilihat pada bagian Membership di website. Silakan hubungi pengelola untuk memastikan pilihan dan ketentuan terbaru.',
  },
  {
    keys: ['daftar', 'pendaftaran', 'registrasi', 'cara gabung'],
    answer:
      'Untuk mendaftar, silakan datang atau menghubungi pihak Power Gym. Pengelola akan membantu memilih paket dan mencatat data membership.',
  },
  {
    keys: ['jam', 'buka', 'operasional', 'tutup'],
    answer:
      'Jam operasional belum tersedia pada dokumen sumber yang diberikan. Mohon konfirmasi langsung kepada pengelola.',
  },
  {
    keys: ['fasilitas', 'alat', 'ruangan'],
    answer:
      'Informasi fasilitas terperinci belum tersedia pada sumber yang diberikan. Silakan hubungi pengelola untuk daftar fasilitas terkini.',
  },
  {
    keys: ['alamat', 'lokasi', 'kontak', 'telepon', 'whatsapp'],
    answer:
      'Kontak dan alamat resmi belum tercantum pada dokumen sumber. Mohon konfirmasi melalui kanal resmi Power Gym.',
  },
];

async function api(req, res, url) {
  const p = url.pathname;
  const method = req.method;

  if (p === '/api/health') {
    return send(res, 200, {
      ok: true,
      app: 'Power Gym and Fitness',
      storage: 'in-memory-demo-fixture',
      time: new Date().toISOString(),
    });
  }

  if (p === '/api/public/packages' && method === 'GET') {
    return send(res, 200, {
      items: db.packages
        .filter((x) => x.active)
        .map(({ id, name, durationDays, price, description }) => ({
          id,
          name,
          durationDays,
          price,
          description,
        })),
    });
  }

  if (p === '/api/login' && method === 'POST') {
    const ip = req.socket.remoteAddress || 'unknown';
    const a = attempts.get(ip) || { n: 0, t: 0 };
    if (Date.now() - a.t > 15 * 60e3) {
      a.n = 0;
    }
    if (a.n >= 8) {
      return send(res, 429, { error: 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.' });
    }

    let body;
    try {
      body = await parse(req);
    } catch (error) {
      return parseFailure(res, error, 'Format permintaan tidak valid');
    }

    const email = clean(body.email, 180).toLowerCase();
    const u = db.users.find((x) => x.email.toLowerCase() === email);
    if (!u || !safeEqual(scrypt(String(body.password || ''), u.salt), u.hash)) {
      a.n++;
      a.t = Date.now();
      attempts.set(ip, a);
      return send(res, 401, { error: 'Email atau password tidak sesuai' });
    }

    attempts.delete(ip);
    const sid = crypto.randomBytes(32).toString('hex');
    const csrfToken = crypto.randomBytes(24).toString('hex');
    sessions.set(sid, { userId: u.id, csrf: csrfToken, last: Date.now() });
    log('LOGIN', 'Administrator masuk', u.email);
    const secureCookie = req.socket.encrypted || process.env.NODE_ENV === 'production' ? '; Secure' : '';

    return send(
      res,
      200,
      { user: { id: u.id, name: u.name, email: u.email }, csrf: csrfToken },
      {
        'Set-Cookie': [
          `pg_session=${sid}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800${secureCookie}`,
          `pg_csrf=${csrfToken}; SameSite=Lax; Path=/; Max-Age=28800${secureCookie}`,
        ],
      }
    );
  }

  if (p === '/api/me' && method === 'GET') {
    const s = session(req);
    if (!s) return send(res, 401, { error: 'Authentication required' });
    const u = db.users.find((x) => x.id === s.userId);
    return send(res, 200, { user: { id: u.id, name: u.name, email: u.email }, csrf: s.csrf });
  }

  if (p === '/api/logout' && method === 'POST') {
    const s = auth(req, res);
    if (!s) return;
    if (!csrf(req, res, s)) return;
    sessions.delete(cookie(req, 'pg_session'));
    log('LOGOUT', 'Administrator keluar');
    const secureCookie = req.socket.encrypted || process.env.NODE_ENV === 'production' ? '; Secure' : '';
    return send(
      res,
      200,
      { ok: true },
      {
        'Set-Cookie': [
          `pg_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureCookie}`,
          `pg_csrf=; SameSite=Lax; Path=/; Max-Age=0${secureCookie}`,
        ],
      }
    );
  }

  if (p === '/api/chat' && method === 'POST') {
    const chatIp = req.socket.remoteAddress || 'unknown';
    const ca = chatAttempts.get(chatIp) || { n: 0, t: Date.now() };
    if (Date.now() - ca.t > 60_000) {
      ca.n = 0;
      ca.t = Date.now();
    }
    if (ca.n >= 20) {
      return send(res, 429, { error: 'Batas pertanyaan sementara tercapai. Coba lagi sebentar.' });
    }
    ca.n++;
    chatAttempts.set(chatIp, ca);

    let b;
    try {
      b = await parse(req);
    } catch (error) {
      return parseFailure(res, error, 'Pesan tidak valid');
    }

    const q = clean(b.message, 500);
    if (!q) {
      return send(res, 422, { error: 'Tuliskan pertanyaan terlebih dahulu' });
    }

    const found = faq.find((f) => f.keys.some((k) => q.toLowerCase().includes(k)));
    const answer = found
      ? found.answer
      : 'Maaf, saya belum memiliki informasi terverifikasi untuk pertanyaan tersebut. Silakan hubungi pengelola Power Gym agar mendapatkan jawaban yang tepat.';

    db.chat.push({
      id: crypto.randomUUID(),
      question: q,
      answer,
      at: new Date().toISOString(),
    });

    return send(res, 200, {
      answer,
      mode: 'grounded-faq',
      disclaimer: 'Jawaban otomatis berdasarkan informasi yang tersedia; konfirmasi langsung untuk informasi terbaru.',
    });
  }

  const s = auth(req, res);
  if (!s) return;
  if (method !== 'GET' && !csrf(req, res, s)) return;

  const proofRequest = p.match(/^\/api\/members\/([^/]+)\/payment-proof$/);
  if (proofRequest && method === 'GET') {
    const member = db.members.find((item) => item.id === proofRequest[1] && !item.deletedAt);
    if (!member || !member.paymentProof) {
      return send(res, 404, { error: 'Bukti pembayaran tidak ditemukan' });
    }

    const proof = member.paymentProof;
    if (
      !/^[a-f0-9-]{36}\.(png|jpg)$/.test(proof.storageKey || '') ||
      !['image/png', 'image/jpeg'].includes(proof.mimeType)
    ) {
      return send(res, 404, { error: 'Bukti pembayaran tidak ditemukan' });
    }

    const bytes = paymentProofs.get(proof.storageKey);
    if (!bytes) {
      return send(res, 404, { error: 'File bukti pembayaran tidak ditemukan' });
    }

    res.writeHead(200, {
      'Content-Type': proof.mimeType,
      'Content-Length': bytes.length,
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    });
    return res.end(bytes);
  }

  if (p === '/api/analytics' && method === 'GET') {
    return send(res, 200, analytics());
  }

  if (p === '/api/logs' && method === 'GET') {
    return send(res, 200, { items: db.logs.slice(0, 50) });
  }

  if (p === '/api/packages' && method === 'GET') {
    return send(res, 200, { items: db.packages });
  }

  if (p === '/api/packages' && method === 'POST') {
    let b;
    try {
      b = await parse(req);
    } catch (error) {
      return parseFailure(res, error, 'Invalid JSON');
    }

    const name = clean(b.name, 80);
    const duration = Number(b.durationDays);
    const price = Number(b.price || 0);
    if (!name || !Number.isInteger(duration) || duration < 1 || duration > 3650 || !Number.isFinite(price) || price < 0) {
      return send(res, 422, { error: 'Nama, durasi (1–3650 hari), dan harga valid wajib diisi' });
    }

    const x = {
      id: 'PKG-' + crypto.randomUUID().slice(0, 8).toUpperCase(),
      name,
      durationDays: duration,
      price,
      description: clean(b.description, 250),
      active: b.active !== false,
    };
    db.packages.push(x);
    log('PACKAGE_CREATE', `Paket ${name} dibuat`, s.userId);
    return send(res, 201, x);
  }

  const pm = p.match(/^\/api\/packages\/([^/]+)$/);
  if (pm) {
    const x = db.packages.find((z) => z.id === pm[1]);
    if (!x) return send(res, 404, { error: 'Paket tidak ditemukan' });

    if (method === 'PUT') {
      let b;
      try {
        b = await parse(req);
      } catch (error) {
        return parseFailure(res, error, 'Invalid JSON');
      }

      const name = clean(b.name, 80);
      const duration = Number(b.durationDays);
      const price = Number(b.price || 0);
      if (!name || !Number.isInteger(duration) || duration < 1 || !Number.isFinite(price) || price < 0) {
        return send(res, 422, { error: 'Data paket tidak valid' });
      }

      Object.assign(x, {
        name,
        durationDays: duration,
        price,
        description: clean(b.description, 250),
        active: b.active !== false,
      });
      log('PACKAGE_UPDATE', `Paket ${name} diperbarui`, s.userId);
      return send(res, 200, x);
    }

    if (method === 'DELETE') {
      if (db.members.some((m) => m.packageId === x.id && !m.deletedAt)) {
        return send(res, 409, { error: 'Paket masih digunakan anggota' });
      }
      db.packages = db.packages.filter((z) => z.id !== x.id);
      log('PACKAGE_DELETE', `Paket ${x.name} dihapus`, s.userId);
      return send(res, 200, { ok: true });
    }
  }

  if (p === '/api/members' && method === 'GET') {
    const q = clean(url.searchParams.get('q'), 100).toLowerCase();
    const st = url.searchParams.get('status') || '';
    const pkg = url.searchParams.get('package') || '';
    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    const limit = 10;

    let items = db.members.filter((m) => !m.deletedAt).map(publicMember);
    if (q) {
      items = items.filter((m) => [m.id, m.name, m.phone].some((v) => String(v).toLowerCase().includes(q)));
    }
    if (st) items = items.filter((m) => m.status === st);
    if (pkg) items = items.filter((m) => m.packageId === pkg);
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return send(res, 200, {
      items: items.slice((page - 1) * limit, page * limit),
      total: items.length,
      page,
      pages: Math.max(1, Math.ceil(items.length / limit)),
    });
  }

  if (p === '/api/members' && method === 'POST') {
    let b;
    try {
      b = await parse(req);
    } catch (error) {
      return parseFailure(res, error, 'Invalid JSON');
    }

    const e = validateMember(b);
    if (e) return send(res, 422, { error: e });
    const contactConflict = memberContactConflict(b);
    if (contactConflict) return send(res, 409, { error: contactConflict });

    const id =
      clean(b.id, 24) ||
      'PG-' + String(Math.max(0, ...db.members.map((m) => Number(m.id.split('-')[1]) || 0)) + 1).padStart(4, '0');
    if (db.members.some((m) => m.id === id)) {
      return send(res, 409, { error: 'ID anggota sudah digunakan' });
    }

    let paymentProof = null;
    try {
      paymentProof = storePaymentProof(b.paymentProof);
    } catch (error) {
      if (error.status === 422) return send(res, 422, { error: error.message });
      throw error;
    }

    const now = new Date().toISOString();
    const m = {
      id,
      name: clean(b.name, 100),
      phone: clean(b.phone, 20),
      email: clean(b.email, 150),
      packageId: b.packageId,
      startDate: b.startDate,
      endDate: b.endDate,
      status: b.status || 'active',
      notes: clean(b.notes, 500),
      paymentProof,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    db.members.push(m);
    log('MEMBER_CREATE', `Anggota ${m.id} ditambahkan`, s.userId);
    return send(res, 201, publicMember(m));
  }

  const mm = p.match(/^\/api\/members\/([^/]+)$/);
  if (mm) {
    const m = db.members.find((x) => x.id === mm[1] && !x.deletedAt);
    if (!m) return send(res, 404, { error: 'Anggota tidak ditemukan' });

    if (method === 'GET') return send(res, 200, publicMember(m));

    if (method === 'PUT') {
      let b;
      try {
        b = await parse(req);
      } catch (error) {
        return parseFailure(res, error, 'Invalid JSON');
      }

      const e = validateMember(b);
      if (e) return send(res, 422, { error: e });
      const contactConflict = memberContactConflict(b, m);
      if (contactConflict) return send(res, 409, { error: contactConflict });
      if (b.id && b.id !== m.id && db.members.some((x) => x.id === b.id)) {
        return send(res, 409, { error: 'ID anggota sudah digunakan' });
      }

      let replacementProof = null;
      if (b.paymentProof !== undefined && b.paymentProof !== null) {
        try {
          replacementProof = storePaymentProof(b.paymentProof);
        } catch (error) {
          if (error.status === 422) return send(res, 422, { error: error.message });
          throw error;
        }
      }

      const previousProof = m.paymentProof;
      Object.assign(m, {
        name: clean(b.name, 100),
        phone: clean(b.phone, 20),
        email: clean(b.email, 150),
        packageId: b.packageId,
        startDate: b.startDate,
        endDate: b.endDate,
        status: b.status || 'active',
        notes: clean(b.notes, 500),
        ...(replacementProof ? { paymentProof: replacementProof } : {}),
        updatedAt: new Date().toISOString(),
      });
      if (replacementProof && previousProof) {
        try {
          removeStoredPaymentProof(previousProof);
        } catch (error) {
          console.error('Gagal membersihkan file bukti pembayaran lama.', error);
        }
      }
      log('MEMBER_UPDATE', `Anggota ${m.id} diperbarui`, s.userId);
      return send(res, 200, publicMember(m));
    }

    if (method === 'DELETE') {
      m.deletedAt = new Date().toISOString();
      log('MEMBER_DELETE', `Anggota ${m.id} diarsipkan`, s.userId);
      return send(res, 200, { ok: true });
    }
  }

  return send(res, 404, { error: 'Endpoint tidak ditemukan' });
}

function validDate(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return false;
  const d = new Date(v + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function normalizePhone(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.startsWith('62')) return `0${digits.slice(2)}`;
  if (digits.startsWith('8')) return `0${digits}`;
  return digits;
}

function memberContactConflict(memberData, existingMember = null) {
  const phone = normalizePhone(memberData.phone);
  const email = clean(memberData.email, 150).toLowerCase();
  const phoneChanged = !existingMember || phone !== normalizePhone(existingMember.phone);
  const emailChanged = !existingMember || email !== clean(existingMember.email, 150).toLowerCase();

  if (
    phoneChanged &&
    db.members.some(
      (member) =>
        !member.deletedAt &&
        member.id !== existingMember?.id &&
        normalizePhone(member.phone) === phone
    )
  ) {
    return 'Nomor telepon sudah digunakan oleh anggota lain';
  }

  if (
    email &&
    emailChanged &&
    db.members.some(
      (member) =>
        !member.deletedAt &&
        member.id !== existingMember?.id &&
        clean(member.email, 150).toLowerCase() === email
    )
  ) {
    return 'Email sudah digunakan oleh anggota lain';
  }

  return null;
}

function validateMember(b) {
  if (!clean(b.name, 100)) return 'Nama anggota wajib diisi';
  if (!/^\+?[0-9\s-]{8,20}$/.test(clean(b.phone, 20))) {
    return 'Nomor telepon harus 8–20 digit/karakter yang valid';
  }
  const email = String(b.email ?? '').trim();
  if (email.length > 150) return 'Email maksimal 150 karakter';
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Format email tidak valid';
  }
  if (!db.packages.some((p) => p.id === b.packageId && p.active)) {
    return 'Paket membership tidak valid atau tidak aktif';
  }
  if (!validDate(b.startDate) || !validDate(b.endDate)) {
    return 'Tanggal mulai dan berakhir wajib valid';
  }
  if (b.endDate < b.startDate) {
    return 'Tanggal berakhir tidak boleh sebelum tanggal mulai';
  }
  if (b.status && !['active', 'inactive'].includes(b.status)) {
    return 'Status tidak valid';
  }
  return null;
}

function server() {
  const app = express();
  app.disable('x-powered-by');

  const apiMiddleware = (versioned) => async (req, res) => {
    const url = new URL(req.originalUrl, 'http://localhost');
    if (versioned) {
      url.pathname = '/api' + url.pathname.slice('/api/v1'.length);
    }

    try {
      return await api(req, res, url);
    } catch (e) {
      console.error(e);
      return send(res, 500, { error: 'Terjadi kesalahan internal' });
    }
  };

  app.use('/api/v1', apiMiddleware(true));
  app.use('/api', apiMiddleware(false));
  app.use(
    express.static(PUB, {
      setHeaders(res, file) {
        const ext = path.extname(file);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader(
          'Cache-Control',
          ['.html', '.js', '.css'].includes(ext) ? 'no-cache' : 'public, max-age=86400'
        );
      },
    })
  );
  app.use((req, res) => {
    res.status(404).type('text').send('Not found');
  });

  return http.createServer(app);
}

if (require.main === module) {
  server().listen(PORT, HOST, () => console.log(`Power Gym running at http://${HOST}:${PORT}`));
}

module.exports = { server, load, resetDemoData, analytics, validateMember };
