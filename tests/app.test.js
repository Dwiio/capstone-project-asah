const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { server, load, resetDemoData } = require('../src/server');

let base;
let instance;
let cookie;
let csrf;

before(async () => {
  resetDemoData();
  instance = server();
  await new Promise((r) => instance.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${instance.address().port}`;
});

after(async () => {
  await new Promise((r) => instance.close(r));
  resetDemoData();
});

async function req(path, method = 'GET', body) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  if (method !== 'GET' && csrf) headers['X-CSRF-Token'] = csrf;

  const r = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  return {
    status: r.status,
    data: await r.json(),
    headers: r.headers,
  };
}

function dateInDays(days) {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

test('health endpoint available', async () => {
  const r = await req('/api/v1/health');
  assert.equal(r.status, 200);
  assert.equal(r.data.ok, true);
  assert.equal(r.data.storage, 'in-memory-demo-fixture');
});

test('public website is served by Express', async () => {
  const r = await fetch(base + '/');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/html/);
  assert.match(await r.text(), /Power Gym & Fitness/);
});

test('legacy API path remains available for compatibility', async () => {
  const r = await req('/api/health');
  assert.equal(r.status, 200);
  assert.equal(r.data.ok, true);
});

test('admin endpoints reject unauthenticated access', async () => {
  const r = await req('/api/v1/members');
  assert.equal(r.status, 401);
});

test('login accepts valid demo credentials and issues CSRF token', async () => {
  const r = await req('/api/v1/login', 'POST', {
    email: 'admin@powergym.local',
    password: 'ChangeMe!2026',
  });
  assert.equal(r.status, 200);

  csrf = r.data.csrf;
  const sc = r.headers.getSetCookie();
  cookie = sc.map((x) => x.split(';')[0]).join('; ');

  assert.ok(csrf);
  assert.match(cookie, /pg_session=/);
});

test('member search returns expected seeded synthetic records', async () => {
  const r = await req('/api/v1/members?q=Demo%20Member%20One');
  assert.equal(r.status, 200);
  assert.equal(r.data.items.length, 1);
  assert.equal(r.data.items[0].id, 'PG-0001');
});

test('member create validates fields and returns a valid record', async () => {
  const r = await req('/api/v1/members', 'POST', {
    name: 'Test Member QA',
    phone: '081234567650',
    packageId: 'PKG-001',
    startDate: '2026-11-22',
    endDate: '2026-12-22',
    status: 'active',
  });
  assert.equal(r.status, 201);
  assert.equal(r.data.name, 'Test Member QA');
  global.qaMemberId = r.data.id;
});

test('member phone and email cannot duplicate non-archived member records', async () => {
  const today = dateInDays(0);
  const memberBody = {
    name: 'Contact Duplicate Test One',
    phone: '+62 813-3333-1234',
    email: 'duplicate.check@example.test',
    packageId: 'PKG-001',
    startDate: today,
    endDate: dateInDays(30),
    status: 'active',
  };
  const createdIds = [];

  try {
    const first = await req('/api/v1/members', 'POST', memberBody);
    assert.equal(first.status, 201);
    createdIds.push(first.data.id);

    const duplicatePhone = await req('/api/v1/members', 'POST', {
      ...memberBody,
      name: 'Contact Duplicate Test Phone',
      phone: '0813 3333 1234',
      email: '',
    });
    assert.equal(duplicatePhone.status, 409);
    assert.match(duplicatePhone.data.error, /Nomor telepon sudah digunakan/);

    const duplicateEmail = await req('/api/v1/members', 'POST', {
      ...memberBody,
      name: 'Contact Duplicate Test Email',
      phone: '081355544445',
      email: 'DUPLICATE.CHECK@EXAMPLE.TEST',
    });
    assert.equal(duplicateEmail.status, 409);
    assert.match(duplicateEmail.data.error, /Email sudah digunakan/);

    const invalidEmail = await req('/api/v1/members', 'POST', {
      ...memberBody,
      phone: '081355544446',
      email: 'invalid-email',
    });
    assert.equal(invalidEmail.status, 422);
    assert.match(invalidEmail.data.error, /Format email tidak valid/);

    const second = await req('/api/v1/members', 'POST', {
      ...memberBody,
      name: 'Contact Duplicate Test Two',
      phone: '081355544447',
      email: '',
    });
    assert.equal(second.status, 201);
    createdIds.push(second.data.id);

    const duplicateUpdate = await req(`/api/v1/members/${second.data.id}`, 'PUT', {
      ...memberBody,
      name: 'Contact Duplicate Test Two',
      phone: '0813-3333-1234',
      email: '',
    });
    assert.equal(duplicateUpdate.status, 409);
    assert.match(duplicateUpdate.data.error, /Nomor telepon sudah digunakan/);

    const duplicateEmailUpdate = await req(`/api/v1/members/${second.data.id}`, 'PUT', {
      ...memberBody,
      name: 'Contact Duplicate Test Two',
      phone: '081355544447',
      email: 'duplicate.check@example.test',
    });
    assert.equal(duplicateEmailUpdate.status, 409);
    assert.match(duplicateEmailUpdate.data.error, /Email sudah digunakan/);
  } finally {
    for (const id of createdIds) {
      await req(`/api/v1/members/${id}`, 'DELETE', {});
    }
  }
});

test('payment proof accepts safe images, enforces limits, and can be viewed by admin', async () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC',
    'base64'
  );
  const today = dateInDays(0);
  const memberBody = {
    name: 'Payment Proof Test',
    phone: '081299999001',
    packageId: 'PKG-001',
    startDate: today,
    endDate: dateInDays(30),
    status: 'active',
  };
  let memberId;

  try {
    const invalid = await req('/api/v1/members', 'POST', {
      ...memberBody,
      paymentProof: {
        name: 'receipt.gif',
        mimeType: 'image/gif',
        size: 3,
        data: 'data:image/gif;base64,R0lG',
      },
    });
    assert.equal(invalid.status, 422);

    const invalidSignature = await req('/api/v1/members', 'POST', {
      ...memberBody,
      paymentProof: {
        name: 'not-an-image.png',
        mimeType: 'image/png',
        size: 12,
        data: `data:image/png;base64,${Buffer.from('not an image').toString('base64')}`,
      },
    });
    assert.equal(invalidSignature.status, 422);

    const tooLargeBytes = Buffer.alloc(5 * 1024 * 1024 + 1);
    png.subarray(0, 8).copy(tooLargeBytes);
    const tooLarge = await req('/api/v1/members', 'POST', {
      ...memberBody,
      paymentProof: {
        name: 'too-large.png',
        mimeType: 'image/png',
        size: tooLargeBytes.length,
        data: `data:image/png;base64,${tooLargeBytes.toString('base64')}`,
      },
    });
    assert.equal(tooLarge.status, 422);
    assert.match(tooLarge.data.error, /maksimal 5 MB/);

    const created = await req('/api/v1/members', 'POST', {
      ...memberBody,
      paymentProof: {
        name: 'receipt.png',
        mimeType: 'image/png',
        size: png.length,
        data: `data:image/png;base64,${png.toString('base64')}`,
      },
    });
    assert.equal(created.status, 201);
    memberId = created.data.id;
    assert.equal(created.data.paymentProof.originalName, 'receipt.png');
    assert.equal(created.data.paymentProof.sizeBytes, png.length);
    assert.equal('storageKey' in created.data.paymentProof, false);

    const storedMember = load().members.find((member) => member.id === memberId);
    assert.ok(storedMember.paymentProof.storageKey);
    assert.equal('data' in storedMember.paymentProof, false);
    const proofPath = path.join(__dirname, '..', 'storage', 'payment-proofs', storedMember.paymentProof.storageKey);
    assert.equal(fs.existsSync(proofPath), false);

    const proofResponse = await fetch(`${base}/api/v1/members/${memberId}/payment-proof`, {
      headers: { Cookie: cookie },
    });
    assert.equal(proofResponse.status, 200);
    assert.match(proofResponse.headers.get('content-type'), /image\/png/);
    assert.deepEqual(Buffer.from(await proofResponse.arrayBuffer()), png);

    const firstStorageKey = load().members.find((member) => member.id === memberId).paymentProof.storageKey;
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    const updated = await req(`/api/v1/members/${memberId}`, 'PUT', {
      ...memberBody,
      paymentProof: {
        name: 'receipt.jpeg',
        mimeType: 'image/jpeg',
        size: jpeg.length,
        data: `data:image/jpeg;base64,${jpeg.toString('base64')}`,
      },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.paymentProof.originalName, 'receipt.jpeg');

    const oldProofPath = path.join(__dirname, '..', 'storage', 'payment-proofs', firstStorageKey);
    assert.equal(fs.existsSync(oldProofPath), false);

    const updatedProofResponse = await fetch(
      `${base}/api/v1/members/${memberId}/payment-proof`,
      { headers: { Cookie: cookie } }
    );
    assert.equal(updatedProofResponse.status, 200);
    assert.match(updatedProofResponse.headers.get('content-type'), /image\/jpeg/);
    assert.deepEqual(Buffer.from(await updatedProofResponse.arrayBuffer()), jpeg);
  } finally {
    if (memberId) {
      await req(`/api/v1/members/${memberId}`, 'DELETE', {});
    }
  }
});

test('invalid date range is rejected', async () => {
  const r = await req('/api/v1/members', 'POST', {
    name: 'Bad Date',
    phone: '081234567899',
    packageId: 'PKG-001',
    startDate: '2026-12-22',
    endDate: '2026-11-22',
  });
  assert.equal(r.status, 422);
});

test('member update and soft archive work', async () => {
  let r = await req('/api/v1/members/' + global.qaMemberId, 'PUT', {
    name: 'Test Member Updated',
    phone: '081234567650',
    packageId: 'PKG-001',
    startDate: '2026-11-22',
    endDate: '2026-12-22',
    status: 'active',
  });
  assert.equal(r.status, 200);
  assert.equal(r.data.name, 'Test Member Updated');

  r = await req('/api/v1/members/' + global.qaMemberId, 'DELETE', {});
  assert.equal(r.status, 200);

  r = await req('/api/v1/members/' + global.qaMemberId);
  assert.equal(r.status, 404);
});

test('analytics is calculated from stored records', async () => {
  const r = await req('/api/v1/analytics');
  assert.equal(r.status, 200);
  assert.ok(r.data.total >= 3);
  assert.equal(r.data.packages.length, 2);
  assert.equal(
    r.data.membersWithoutPaymentProof,
    load().members.filter((member) => !member.deletedAt && !member.paymentProof).length
  );
});

test('analytics distinguishes H-7 and H-3 membership reminders', async () => {
  const createdIds = [];
  const members = [
    { name: 'Reminder H-7 API Test', phone: '081299999002', endDate: dateInDays(7), reminderLevel: 'H-7' },
    { name: 'Reminder H-3 API Test', phone: '081299999003', endDate: dateInDays(3), reminderLevel: 'H-3' },
  ];

  try {
    for (const member of members) {
      const r = await req('/api/v1/members', 'POST', {
        ...member,
        packageId: 'PKG-001',
        startDate: dateInDays(0),
        status: 'active',
      });
      assert.equal(r.status, 201);
      assert.equal(r.data.reminderLevel, member.reminderLevel);
      createdIds.push(r.data.id);
    }

    const r = await req('/api/v1/analytics');
    assert.equal(r.status, 200);

    const h7 = r.data.endingMembers.find((item) => item.name === 'Reminder H-7 API Test');
    const h3 = r.data.endingMembers.find((item) => item.name === 'Reminder H-3 API Test');
    assert.equal(h7.daysRemaining, 7);
    assert.equal(h7.reminderLevel, 'H-7');
    assert.equal(h3.daysRemaining, 3);
    assert.equal(h3.reminderLevel, 'H-3');
  } finally {
    for (const id of createdIds) {
      const r = await req('/api/v1/members/' + id, 'DELETE', {});
      assert.equal(r.status, 200);
    }
  }
});

test('chatbot answers from verified FAQ and has fallback', async () => {
  let r = await req('/api/v1/chat', 'POST', {
    message: 'Berapa harga membership?',
  });
  assert.equal(r.status, 200);
  assert.match(r.data.answer, /belum dicantumkan/);

  r = await req('/api/v1/chat', 'POST', {
    message: 'Apa warna favorit admin?',
  });
  assert.equal(r.status, 200);
  assert.match(r.data.answer, /belum memiliki informasi terverifikasi/);
});

test('CSRF protection rejects missing token', async () => {
  const old = csrf;
  csrf = '';
  const r = await req('/api/v1/logout', 'POST', {});
  assert.equal(r.status, 403);
  csrf = old;
});

test('logout clears authenticated session', async () => {
  const r = await req('/api/v1/logout', 'POST', {});
  assert.equal(r.status, 200);
  cookie = '';
  csrf = '';

  const me = await req('/api/v1/me');
  assert.equal(me.status, 401);
});