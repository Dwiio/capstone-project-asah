const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const MAX_PAYMENT_PROOF_BYTES = 5 * 1024 * 1024;

let csrf = '';
let currentUser = null;
let currentPage = 'overview';
let packages = [];
let memberPage = 1;
let toastTimer;

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

async function api(url, opts = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(opts.headers || {}),
  };
  if (opts.method && opts.method !== 'GET' && csrf) {
    headers['X-CSRF-Token'] = csrf;
  }

  const r = await fetch(url, { ...opts, headers, credentials: 'same-origin' });
  let d = {};
  try {
    d = await r.json();
  } catch {}

  if (!r.ok) {
    throw Error(d.error || `Request gagal (${r.status})`);
  }
  return d;
}

function toast(m, duration = 2600) {
  const t = $('#toast');
  t.textContent = m;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), duration);
}

function setTheme(v) {
  document.body.classList.toggle('dark', v === 'dark');
  localStorage.setItem('pg-theme', v);
  $('#themeToggle').textContent = v === 'dark' ? '☀' : '☾';
  $('#adminTheme').textContent = v === 'dark' ? '☀' : '☾';
}

const theme = localStorage.getItem('pg-theme') || 'light';
setTheme(theme);
$('#themeToggle').onclick = () =>
  setTheme(document.body.classList.contains('dark') ? 'light' : 'dark');
$('#adminTheme').onclick = $('#themeToggle').onclick;

$('#year').textContent = new Date().getFullYear();
$('#menuBtn').onclick = () => $('#mainnav').classList.toggle('open');
$$('#mainnav a').forEach((a) => {
  a.onclick = () => $('#mainnav').classList.remove('open');
});

function modal(id, on = true) {
  $(id).classList.toggle('hidden', !on);
}

/**
 * Nonaktifkan tombol dan tampilkan teks loading selama request async berjalan.
 */
async function withLoading(btn, label, fn) {
  if (!btn) return fn();
  if (btn.disabled) return;
  const originalHtml = btn.innerHTML;
  const originalOpacity = btn.style.opacity;
  const originalCursor = btn.style.cursor;

  btn.disabled = true;
  btn.textContent = label;
  btn.style.opacity = '0.7';
  btn.style.cursor = 'wait';
  btn.setAttribute('aria-busy', 'true');

  try {
    return await fn();
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
    btn.style.opacity = originalOpacity;
    btn.style.cursor = originalCursor;
    btn.removeAttribute('aria-busy');
  }
}

$('#adminOpen').onclick = () =>
  withLoading($('#adminOpen'), 'Memeriksa...', async () => {
    try {
      const m = await api('/api/v1/me');
      csrf = m.csrf;
      currentUser = m.user;
      showAdmin();
    } catch {
      modal('#loginModal');
    }
  });

$('#loginClose').onclick = () => modal('#loginModal', false);

$('#loginForm').onsubmit = async (e) => {
  e.preventDefault();
  $('#loginError').textContent = '';
  const f = new FormData(e.target);
  const submitBtn = e.target.querySelector('button[type="submit"]');

  await withLoading(submitBtn, 'Memproses...', async () => {
    try {
      const d = await api('/api/v1/login', {
        method: 'POST',
        body: JSON.stringify({
          email: f.get('email'),
          password: f.get('password'),
        }),
      });
      csrf = d.csrf;
      currentUser = d.user;
      modal('#loginModal', false);
      e.target.reset();
      showAdmin();
    } catch (err) {
      $('#loginError').textContent = err.message;
    }
  });
};

$('#backPublic').onclick = () => {
  if (!confirm('Kembali ke website publik?')) return;
  $('#adminView').classList.add('hidden');
  $('#publicView').classList.remove('hidden');
  $('.topbar').classList.remove('hidden');
  $('.footer').classList.remove('hidden');
  $('#chatFab').classList.remove('hidden');
};

$('#logoutBtn').onclick = () =>
  withLoading($('#logoutBtn'), 'Keluar...', async () => {
    try {
      await api('/api/v1/logout', { method: 'POST', body: '{}' });
    } catch {}
    csrf = '';
    currentUser = null;
    $('#adminView').classList.add('hidden');
    $('#publicView').classList.remove('hidden');
    $('.topbar').classList.remove('hidden');
    $('.footer').classList.remove('hidden');
    $('#chatFab').classList.remove('hidden');
    toast('Berhasil keluar');
  });

function showAdmin() {
  $('#publicView').classList.add('hidden');
  $('.topbar').classList.add('hidden');
  $('.footer').classList.add('hidden');
  $('#chatFab').classList.add('hidden');
  $('#adminView').classList.remove('hidden');
  $('#adminUser').textContent = currentUser?.name || 'Administrator';
  navigate('overview');
  logMembershipReminders();
}

async function logMembershipReminders() {
  try {
    const data = await api('/api/v1/analytics');
    if (!Array.isArray(data.endingMembers)) {
      throw Error('Data pengingat membership tidak valid');
    }
    if (!Number.isInteger(data.membersWithoutPaymentProof) || data.membersWithoutPaymentProof < 0) {
      throw Error('Jumlah bukti pembayaran tidak valid');
    }

    const h7Count = data.endingMembers.filter((member) => member.reminderLevel === 'H-7').length;
    const h3Count = data.endingMembers.filter((member) => member.reminderLevel === 'H-3').length;
    const count = h7Count + h3Count;
    const message = `Pengingat: ${count} anggota akan berakhir dalam 7 hari (H-7: ${h7Count}, H-3: ${h3Count}).`;
    console.info(message);
    console.info(
      `Bukti pembayaran: ${data.membersWithoutPaymentProof} anggota belum memiliki bukti pembayaran yang diunggah.`
    );
    toast(
      `${message} Belum upload bukti pembayaran: ${data.membersWithoutPaymentProof} anggota.`,
      9000
    );
  } catch (error) {
    console.error('Pengingat membership gagal dimuat.', error);
  }
}

$$('.side-item[data-page]').forEach((b) => {
  b.onclick = () => navigate(b.dataset.page);
});

async function navigate(p) {
  currentPage = p;
  $$('.side-item[data-page]').forEach((b) =>
    b.classList.toggle('active', b.dataset.page === p)
  );

  const titles = {
    overview: 'Overview',
    members: 'Membership',
    packages: 'Membership Packages',
    analytics: 'Analytics',
    activity: 'Activity Log',
    guide: 'Cara Pakai',
  };
  $('#pageTitle').textContent = titles[p];
  $('#adminContent').innerHTML = '<div class="panel empty" aria-busy="true">Memuat data...</div>';

  try {
    if (p === 'overview') await renderOverview();
    if (p === 'members') await renderMembers();
    if (p === 'packages') await renderPackages();
    if (p === 'analytics') await renderAnalytics();
    if (p === 'activity') await renderActivity();
    if (p === 'guide') renderGuide();
  } catch (e) {
    $('#adminContent').innerHTML = `<div class="panel empty">${esc(e.message)}</div>`;
  }
}

const stat = (label, value, note) =>
  `<article class="stat-card"><span>${label}</span><strong>${value}</strong><small>${note}</small></article>`;

async function renderOverview() {
  const a = await api('/api/v1/analytics');
  const m = await api('/api/v1/members?page=1');

  $('#adminContent').innerHTML = `
    <div class="welcome-row">
      <div>
        <h3>Good day, ${esc(currentUser?.name || 'Admin')}.</h3>
        <p>Ringkasan data membership tersimpan di sistem.</p>
      </div>
      <button class="btn btn-red" id="quickAdd">＋ Add member</button>
    </div>
    <div class="stat-grid">
      ${stat('TOTAL MEMBERS', a.total, 'Semua data aktif arsip')}
      ${stat('ACTIVE MEMBERS', a.active, 'Status berdasarkan masa berlaku')}
      ${stat('EXPIRED MEMBERS', a.expired, 'Masa membership berakhir')}
      ${stat('ENDING IN 7 DAYS', a.endingSoon, 'Perlu tindak lanjut')}
    </div>
    <div class="chart-grid">
      <section class="panel">
        <div class="panel-head">
          <h3>Recent registrations</h3>
          <button class="small-btn" id="viewMembers">View all ↗</button>
        </div>
        ${memberTable(m.items.slice(0, 5), false)}
      </section>
      <section class="panel">
        <div class="panel-head">
          <h3>Membership distribution</h3>
          <span class="muted">By package</span>
        </div>
        ${barChart(a.packages.map((x) => ({ label: x.name, value: x.count })))}
      </section>
    </div>
  `;

  $('#quickAdd').onclick = () =>
    withLoading($('#quickAdd'), 'Memuat...', () => openMember());
  $('#viewMembers').onclick = () => navigate('members');
}

function memberTable(items, actions = true) {
  if (!items.length) {
    return '<div class="empty">Belum ada data anggota yang cocok.</div>';
  }

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>MEMBER</th>
            <th>PHONE</th>
            <th>PACKAGE</th>
            <th>PERIOD</th>
            <th>STATUS</th>
            <th>REMINDER</th>
            <th>PAYMENT PROOF</th>
            ${actions ? '<th>ACTION</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${items
            .map((m) => {
              const pkg = packages.find((p) => p.id === m.packageId)?.name || '—';
              return `
                <tr>
                  <td>
                    <b>${esc(m.name)}</b><br>
                    <small class="muted">${esc(m.id)}</small>
                  </td>
                  <td>${esc(m.phone)}</td>
                  <td>${esc(pkg)}</td>
                  <td>
                    ${esc(m.startDate)}<br>
                    <small class="muted">to ${esc(m.endDate)}</small>
                  </td>
                  <td>
                    <span class="pill ${m.status}">${m.status === 'active' ? 'ACTIVE' : m.status.toUpperCase()}</span>
                  </td>
                  <td>
                    ${
                      m.reminderLevel
                        ? `<span class="reminder-pill ${m.reminderLevel === 'H-3' ? 'h3' : 'h7'}">${esc(m.reminderLevel)} · ${m.daysRemaining === 0 ? 'hari ini' : `${m.daysRemaining} hari lagi`}</span>`
                        : '<span class="muted">—</span>'
                    }
                  </td>
                  <td>
                    ${
                      m.paymentProof
                        ? `<a class="proof-link" href="/api/v1/members/${encodeURIComponent(m.id)}/payment-proof" target="_blank" rel="noopener">${esc(m.paymentProof.originalName)}</a>`
                        : '<span class="muted">Belum diunggah</span>'
                    }
                  </td>
                  ${
                    actions
                      ? `<td>
                          <div class="table-actions">
                            <button class="small-btn" data-edit="${esc(m.id)}" title="Ubah data anggota">Edit</button>
                            <button class="small-btn danger" data-delete="${esc(m.id)}" title="Arsipkan anggota (soft delete, tidak dihapus permanen)">Archive</button>
                          </div>
                        </td>`
                      : ''
                  }
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function ensurePackages() {
  const d = await api('/api/v1/packages');
  packages = d.items;
  return packages;
}

async function renderMembers() {
  await ensurePackages();
  const q = encodeURIComponent($('#memberSearch')?.value || '');
  const st = $('#statusFilter')?.value || '';
  const pkg = $('#packageFilter')?.value || '';
  const d = await api(`/api/v1/members?q=${q}&status=${st}&package=${pkg}&page=${memberPage}`);

  $('#adminContent').innerHTML = `
    <div class="welcome-row">
      <div>
        <h3>Member directory</h3>
        <p>Kelola data anggota, masa membership, dan status keanggotaan.</p>
      </div>
      <button class="btn btn-red" id="addMember">＋ Add member</button>
    </div>
    <section class="panel">
      <div class="toolbar">
        <input id="memberSearch" placeholder="Cari nama, ID, atau nomor telepon..." value="${esc($('#memberSearch')?.value || '')}">
        <select id="statusFilter">
          <option value="">Semua status</option>
          <option value="active" ${st === 'active' ? 'selected' : ''}>Aktif</option>
          <option value="inactive" ${st === 'inactive' ? 'selected' : ''}>Nonaktif</option>
          <option value="expired" ${st === 'expired' ? 'selected' : ''}>Kedaluwarsa</option>
        </select>
        <select id="packageFilter">
          <option value="">Semua paket</option>
          ${packages
            .map(
              (p) =>
                `<option value="${p.id}" ${pkg === p.id ? 'selected' : ''}>${esc(p.name)}</option>`
            )
            .join('')}
        </select>
      </div>
      ${memberTable(d.items)}
      <div class="pagination">
        <span>${d.total} anggota · halaman ${d.page}/${d.pages}</span>
        <div>
          <button class="small-btn" id="prevPage" ${d.page <= 1 ? 'disabled' : ''}>← Prev</button>
          <button class="small-btn" id="nextPage" ${d.page >= d.pages ? 'disabled' : ''}>Next →</button>
        </div>
      </div>
    </section>
  `;

  $('#addMember').onclick = () =>
    withLoading($('#addMember'), 'Memuat...', () => openMember());
  $('#memberSearch').oninput = debounce(() => {
    memberPage = 1;
    renderMembers();
  }, 250);
  $('#statusFilter').onchange = () => {
    memberPage = 1;
    renderMembers();
  };
  $('#packageFilter').onchange = () => {
    memberPage = 1;
    renderMembers();
  };
  $('#prevPage').onclick = () => {
    memberPage--;
    renderMembers();
  };
  $('#nextPage').onclick = () => {
    memberPage++;
    renderMembers();
  };
  $$('[data-edit]').forEach((b) => {
    b.onclick = () =>
      withLoading(b, 'Memuat...', () => openMember(b.dataset.edit));
  });
  $$('[data-delete]').forEach((b) => {
    b.onclick = () => archiveMember(b.dataset.delete, b);
  });
}

function debounce(fn, ms) {
  let t;
  return () => {
    clearTimeout(t);
    t = setTimeout(fn, ms);
  };
}

async function openMember(id) {
  try {
    await ensurePackages();
    const f = $('#memberForm');
    f.reset();
    f.elements.editingId.value = '';
    f.elements.status.value = 'active';
    f.elements.packageId.innerHTML = packages
      .filter((p) => p.active)
      .map((p) => `<option value="${p.id}">${esc(p.name)} (${p.durationDays} hari)</option>`)
      .join('');

    $('#memberError').textContent = '';
    $('#paymentProofCurrent').textContent = '';
    $('#memberFormTitle').textContent = id ? 'Edit member' : 'Add member';

    if (id) {
      const m = await api('/api/v1/members/' + encodeURIComponent(id));
      for (const k of ['name', 'phone', 'email', 'packageId', 'startDate', 'endDate', 'status', 'notes']) {
        f.elements[k].value = m[k] || '';
      }
      f.elements.editingId.value = id;
      if (m.paymentProof) {
        const proofUrl = `/api/v1/members/${encodeURIComponent(id)}/payment-proof`;
        $('#paymentProofCurrent').innerHTML =
          `Bukti saat ini: <a class="proof-link" href="${proofUrl}" target="_blank" rel="noopener">${esc(m.paymentProof.originalName)}</a>`;
      }
    }

    modal('#memberModal');
  } catch (err) {
    toast(err.message);
  }
}

$('#memberClose').onclick = $('#memberCancel').onclick = () => modal('#memberModal', false);

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(Error('File bukti pembayaran tidak dapat dibaca'));
    };
    reader.onerror = () => reject(reader.error || Error('File bukti pembayaran gagal dibaca'));
    reader.readAsDataURL(file);
  });
}

$('#memberForm').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target;
  const d = Object.fromEntries(new FormData(f));
  const proofFile = f.elements.paymentProof.files[0];
  delete d.paymentProof;
  const id = d.editingId;
  delete d.editingId;
  $('#memberError').textContent = '';
  if (proofFile) {
    const extension = proofFile.name.split('.').pop().toLowerCase();
    const supportedType =
      (extension === 'png' && proofFile.type === 'image/png') ||
      (['jpg', 'jpeg'].includes(extension) && proofFile.type === 'image/jpeg');
    if (!supportedType) {
      $('#memberError').textContent = 'Pilih file PNG, JPG, atau JPEG.';
      return;
    }
    if (proofFile.size > MAX_PAYMENT_PROOF_BYTES) {
      $('#memberError').textContent = 'Ukuran bukti pembayaran maksimal 5 MB.';
      return;
    }
  }

  const submitBtn = f.querySelector('button[type="submit"]');

  await withLoading(submitBtn, 'Menyimpan...', async () => {
    try {
      if (proofFile) {
        d.paymentProof = {
          name: proofFile.name,
          mimeType: proofFile.type,
          size: proofFile.size,
          data: await readFileAsDataUrl(proofFile),
        };
      }
      await api(id ? '/api/v1/members/' + encodeURIComponent(id) : '/api/v1/members', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(d),
      });
      modal('#memberModal', false);
      toast(id ? 'Data anggota diperbarui' : 'Anggota berhasil ditambahkan');
      navigate(currentPage);
    } catch (err) {
      $('#memberError').textContent = err.message;
    }
  });
};

async function archiveMember(id, btn) {
  if (!confirm(`Arsipkan anggota ${id}? Data tidak dihapus permanen.`)) return;
  await withLoading(btn, 'Memproses...', async () => {
    try {
      await api('/api/v1/members/' + encodeURIComponent(id), {
        method: 'DELETE',
        body: '{}',
      });
      toast('Anggota berhasil diarsipkan');
      renderMembers();
    } catch (e) {
      toast(e.message);
    }
  });
}

async function renderPackages() {
  await ensurePackages();
  $('#adminContent').innerHTML = `
    <div class="welcome-row">
      <div>
        <h3>Membership packages</h3>
        <p>Atur durasi dan informasi paket. Nominal awal Rp0 berarti belum diverifikasi.</p>
      </div>
      <button class="btn btn-red" id="addPackage">＋ Add package</button>
    </div>
    <div class="stat-grid">
      ${stat('AVAILABLE PACKAGES', packages.filter((p) => p.active).length, 'Paket yang aktif')}
      ${stat('TOTAL PACKAGES', packages.length, 'Termasuk paket nonaktif')}
    </div>
    <section class="panel">
      ${
        packages.length
          ? `<div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>PACKAGE</th>
                    <th>DURATION</th>
                    <th>PRICE</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  ${packages
                    .map(
                      (p) => `
                        <tr>
                          <td>
                            <b>${esc(p.name)}</b><br>
                            <small class="muted">${esc(p.description)}</small>
                          </td>
                          <td>${p.durationDays} days</td>
                          <td>${
                            p.price
                              ? new Intl.NumberFormat('id-ID', {
                                  style: 'currency',
                                  currency: 'IDR',
                                  maximumFractionDigits: 0,
                                }).format(p.price)
                              : 'Belum ditetapkan'
                          }</td>
                          <td>
                            <span class="pill ${p.active ? '' : 'inactive'}">${p.active ? 'ACTIVE' : 'INACTIVE'}</span>
                          </td>
                          <td>
                            <button class="small-btn" data-pedit="${p.id}">Edit</button>
                            <button class="small-btn danger" data-pdel="${p.id}">Delete</button>
                          </td>
                        </tr>
                      `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
          : '<div class="empty">Belum ada paket membership.</div>'
      }
    </section>
  `;

  $('#addPackage').onclick = () => openPackage();
  $$('[data-pedit]').forEach((b) => {
    b.onclick = () => openPackage(b.dataset.pedit);
  });
  $$('[data-pdel]').forEach((b) => {
    b.onclick = () => deletePackage(b.dataset.pdel, b);
  });
}

function openPackage(id) {
  const f = $('#packageForm');
  f.reset();
  f.elements.id.value = '';
  f.elements.active.checked = true;
  $('#packageError').textContent = '';
  $('#packageFormTitle').textContent = id ? 'Edit package' : 'Add package';

  if (id) {
    const p = packages.find((x) => x.id === id);
    for (const k of ['id', 'name', 'durationDays', 'price', 'description']) {
      f.elements[k].value = p[k];
    }
    f.elements.active.checked = p.active;
  }

  modal('#packageModal');
}

$('#packageClose').onclick = $('#packageCancel').onclick = () => modal('#packageModal', false);

$('#packageForm').onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target;
  const d = Object.fromEntries(new FormData(f));
  d.active = f.elements.active.checked;
  d.durationDays = Number(d.durationDays);
  d.price = Number(d.price || 0);
  const id = d.id;
  delete d.id;
  $('#packageError').textContent = '';
  const submitBtn = f.querySelector('button:not([type="button"])');

  await withLoading(submitBtn, 'Menyimpan...', async () => {
    try {
      await api(id ? '/api/v1/packages/' + id : '/api/v1/packages', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(d),
      });
      modal('#packageModal', false);
      toast('Paket tersimpan');
      navigate('packages');
    } catch (err) {
      $('#packageError').textContent = err.message;
    }
  });
};

async function deletePackage(id, btn) {
  if (!confirm('Hapus paket ini?')) return;
  await withLoading(btn, 'Menghapus...', async () => {
    try {
      await api('/api/v1/packages/' + id, { method: 'DELETE', body: '{}' });
      toast('Paket dihapus');
      renderPackages();
    } catch (e) {
      toast(e.message);
    }
  });
}

function barChart(data) {
  if (!data.length) {
    return '<div class="empty">Belum ada data untuk divisualisasikan.</div>';
  }
  const max = Math.max(1, ...data.map((x) => x.value));
  return `<div class="bars">${data
    .map(
      (x) =>
        `<div class="bar-col"><b>${x.value}</b><div class="bar" style="height:${Math.max(
          3,
          (x.value / max) * 130
        )}px"></div><small>${esc(x.label)}</small></div>`
    )
    .join('')}</div>`;
}

async function renderAnalytics() {
  const a = await api('/api/v1/analytics');
  $('#adminContent').innerHTML = `
    <div class="welcome-row">
      <div>
        <h3>Membership insights</h3>
        <p>Seluruh metrik dihitung dari database aplikasi (termasuk data demo sintetis).</p>
      </div>
      <span class="muted">Updated ${new Date().toLocaleString('id-ID')}</span>
    </div>
    <div class="stat-grid">
      ${stat('TOTAL', a.total, 'Anggota tersimpan')}
      ${stat('ACTIVE', a.active, 'Masa berlaku hari ini')}
      ${stat('EXPIRED', a.expired, 'Melewati tanggal akhir')}
      ${stat('ENDING SOON', a.endingSoon, 'Berakhir dalam 7 hari')}
    </div>
    <div class="chart-grid">
      <section class="panel">
        <div class="panel-head"><h3>Distribution by package</h3></div>
        ${barChart(a.packages.map((x) => ({ label: x.name, value: x.count })))}
      </section>
      <section class="panel">
        <div class="panel-head">
          <h3>Monthly registrations</h3>
          <span class="muted">6 months</span>
        </div>
        ${barChart(a.monthly.map((x) => ({ label: x.month.slice(5), value: x.count })))}
      </section>
    </div>
    <section class="panel">
      <div class="panel-head"><h3>Membership ending soon</h3></div>
      ${memberTable(a.endingMembers, false)}
    </section>
    <p class="fineprint">
      Catatan: data demo adalah data sintetis untuk pengujian, bukan data aktual Power Gym. Retention/churn tidak dihitung karena histori longitudinal belum tersedia.
    </p>
  `;
}

async function renderActivity() {
  const d = await api('/api/v1/logs');
  $('#adminContent').innerHTML = `
    <div class="welcome-row">
      <div>
        <h3>Recent activity</h3>
        <p>Catatan aktivitas administratif terbaru.</p>
      </div>
    </div>
    <section class="panel">
      ${
        d.items.length
          ? `<div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>TIME</th>
                    <th>ACTIVITY</th>
                    <th>DETAIL</th>
                    <th>ACTOR</th>
                  </tr>
                </thead>
                <tbody>
                  ${d.items
                    .map(
                      (x) => `
                        <tr>
                          <td>${new Date(x.at).toLocaleString('id-ID')}</td>
                          <td><b>${esc(x.action)}</b></td>
                          <td>${esc(x.detail)}</td>
                          <td>${esc(x.user)}</td>
                        </tr>
                      `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
          : '<div class="empty">Belum ada aktivitas.</div>'
      }
    </section>
  `;
}

const GUIDE_SECTIONS = [
  {
    title: '1. Website Publik',
    ordered: true,
    items: [
      'Buka halaman utama lalu gunakan menu navigasi (Home, About, Facilities, Membership, Gallery, Contact) untuk membaca informasi Power Gym and Fitness.',
      'Klik ikon bulan/matahari (☾ / ☀) di kanan atas untuk mengganti tema terang atau gelap; pilihan tema tersimpan otomatis di browser.',
      'Klik tombol "? Cara Pakai" di header kapan saja untuk membuka panduan singkat ini.',
      'Klik tombol "Ask us" di pojok kanan bawah untuk bertanya seputar informasi umum membership (harga, paket, pendaftaran, jam operasional, fasilitas, kontak). Chatbot hanya menjawab berdasarkan FAQ terverifikasi dan mengarahkan pertanyaan di luar data ke pengelola.',
      'Klik "Admin Login ↗" di pojok kanan atas untuk masuk ke Konsol Administrator.',
    ],
  },
  {
    title: '2. Konsol Administrator',
    ordered: true,
    items: [
      'Masuk menggunakan akun administrator yang disediakan oleh pengelola sistem (untuk lingkungan pengembangan/demo, rujuk docs/USER_GUIDE.md).',
      'Menu Overview menampilkan ringkasan total anggota, anggota aktif, kedaluwarsa, anggota yang berakhir dalam 7 hari, pendaftar terbaru, dan distribusi paket.',
      'Menu Membership digunakan untuk mencari anggota berdasarkan nama, ID anggota, atau nomor telepon; menyaring berdasarkan status (Aktif, Nonaktif, Kedaluwarsa) dan paket; serta menambah (+ Add member), mengubah (Edit), dan mengarsipkan anggota (Archive).',
      'Menu Packages digunakan untuk membuat atau mengubah paket membership (nama, durasi 1–3650 hari, harga, deskripsi, dan status aktif). Harga awal Rp0 menandakan nominal belum diverifikasi pengelola. Paket yang masih digunakan anggota tidak bisa dihapus.',
      'Menu Analytics menampilkan metrik keanggotaan, grafik distribusi per paket, tren pendaftaran 6 bulan terakhir, dan daftar membership yang akan berakhir dalam 7 hari.',
      'Menu Activity Log menampilkan catatan aktivitas administratif terbaru (login, logout, kelola anggota, kelola paket).',
      'Gunakan tombol "Public website" di sidebar untuk melihat kembali halaman publik tanpa keluar sesi, atau "Sign out" untuk mengakhiri sesi admin.',
    ],
  },
  {
    title: '3. Aturan Form Anggota',
    ordered: false,
    items: [
      'Nama lengkap wajib diisi (maksimal 100 karakter).',
      'Nomor telepon wajib diisi dengan 8–20 karakter angka/format telepon yang valid (dapat diawali +, spasi, atau tanda hubung).',
      'Email bersifat opsional.',
      'Paket membership yang dipilih harus berstatus aktif.',
      'Tanggal mulai dan tanggal berakhir wajib diisi; tanggal berakhir tidak boleh lebih awal dari tanggal mulai.',
      'Status dapat diatur Aktif atau Nonaktif; jika tanggal berakhir sudah lewat dari hari ini, status otomatis tercatat sebagai EXPIRED.',
      'Archive bersifat soft deletion: menghapus anggota dari daftar aktif tanpa menghapus data secara permanen dari penyimpanan.',
    ],
  },
  {
    title: '4. Indikator & Keamanan Sistem',
    ordered: false,
    items: [
      'Saat menyimpan atau memproses data, tombol aksi otomatis dinonaktifkan dan menampilkan indikator loading (misalnya "Menyimpan..." atau "Memproses...") untuk mencegah pengiriman ganda.',
      'Notifikasi toast di bagian bawah layar menampilkan konfirmasi berhasil atau pesan error jika terjadi kendala.',
      'Sesi admin dilindungi cookie HttpOnly, token CSRF pada setiap perubahan data, serta pembatasan percobaan login dan pertanyaan chatbot.',
    ],
  },
];

function renderGuideCards(cardClass) {
  return GUIDE_SECTIONS.map((sec) => {
    const tag = sec.ordered ? 'ol' : 'ul';
    return `
      <section class="${cardClass}">
        <h3>${esc(sec.title)}</h3>
        <${tag} class="guide-list">
          ${sec.items.map((item) => `<li>${esc(item)}</li>`).join('')}
        </${tag}>
      </section>
    `;
  }).join('');
}

function openGuideModal() {
  $('#guideModalBody').innerHTML = renderGuideCards('guide-card');
  modal('#guideModal');
}

function renderGuide() {
  $('#adminContent').innerHTML = `
    <div class="welcome-row">
      <div>
        <h3>Cara pakai aplikasi</h3>
        <p>Panduan lengkap penggunaan website publik, konsol administrator, aturan pengisian data, dan indikator sistem.</p>
      </div>
    </div>
    <div class="guide-grid">
      ${renderGuideCards('panel guide-panel')}
    </div>
  `;
}

$('#guideModalBody').innerHTML = renderGuideCards('guide-card');
$('#guideOpen').onclick = openGuideModal;
$('#adminGuideOpen').onclick = openGuideModal;
$('#guideClose').onclick = $('#guideDone').onclick = () => modal('#guideModal', false);
$('#guideModal').onclick = (e) => {
  if (e.target === $('#guideModal')) modal('#guideModal', false);
};

async function loadPublicPackages() {
  try {
    const d = await api('/api/v1/public/packages');
    const el = $('#publicPackages');
    if (!d.items.length) {
      el.innerHTML = '<div class="empty">Informasi paket belum tersedia. Silakan hubungi pengelola.</div>';
      return;
    }

    el.innerHTML = d.items
      .map(
        (p) => `
          <article class="package-card">
            <span>MEMBERSHIP</span>
            <h3>${esc(p.name)}</h3>
            <p>Durasi ${p.durationDays} hari</p>
            <strong>${
              p.price > 0
                ? new Intl.NumberFormat('id-ID', {
                    style: 'currency',
                    currency: 'IDR',
                    maximumFractionDigits: 0,
                  }).format(p.price)
                : 'Konfirmasi harga'
            }</strong>
            <small class="muted">${esc(p.description || '')}</small>
          </article>
        `
      )
      .join('');
  } catch {}
}

// Chat assistant: grounded FAQ endpoint; it does not claim to be an LLM.
$('#chatFab').onclick = () => $('#chatPanel').classList.toggle('hidden');
$('#chatClose').onclick = () => $('#chatPanel').classList.add('hidden');
$('#chatForm').onsubmit = async (e) => {
  e.preventDefault();
  const input = e.target.message;
  const submitBtn = e.target.querySelector('button');
  const q = input.value.trim();
  if (!q || submitBtn?.disabled) return;

  const box = $('#chatMessages');
  box.insertAdjacentHTML('beforeend', `<div class="user-msg">${esc(q)}</div>`);
  const loadingMsg = document.createElement('div');
  loadingMsg.className = 'bot-msg';
  loadingMsg.textContent = 'Sedang memproses...';
  box.appendChild(loadingMsg);

  input.value = '';
  input.disabled = true;
  box.scrollTop = box.scrollHeight;

  await withLoading(submitBtn, '...', async () => {
    try {
      const d = await api('/api/v1/chat', {
        method: 'POST',
        body: JSON.stringify({ message: q }),
      });
      loadingMsg.textContent = d.answer;
    } catch (err) {
      loadingMsg.textContent = err.message;
    } finally {
      input.disabled = false;
      input.focus();
      box.scrollTop = box.scrollHeight;
    }
  });
};

// Keep unauthenticated admin access hidden and recover an existing session when returning.
(async () => {
  try {
    const d = await api('/api/v1/me');
    csrf = d.csrf;
    currentUser = d.user;
  } catch {}
  loadPublicPackages();
})();
