const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let csrf='',currentUser=null,currentPage='overview',packages=[],memberPage=1,toastTimer;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function api(url,opts={}){
  const headers={'Content-Type':'application/json',...(opts.headers||{})};
  if(opts.method&&opts.method!=='GET'&&csrf)headers['X-CSRF-Token']=csrf;
  const r=await fetch(url,{...opts,headers,credentials:'same-origin'});
  let d={};
  try{d=await r.json()}catch{}
  if(!r.ok)throw Error(d.error||`Request gagal (${r.status})`);
  return d;
}

function toast(m){
  const t=$('#toast');
  t.textContent=m;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.classList.remove('show'),3000);
}

// === THEME MANAGEMENT (Dark Liquid Glass default + Light Pearl Glass mode) ===
function setTheme(v){
  const isLight=v==='light';
  document.body.classList.toggle('light',isLight);
  localStorage.setItem('pg-theme-v2',v);
  const icon=isLight?'☾':'☀';
  if($('#themeToggle'))$('#themeToggle').textContent=icon;
  if($('#adminTheme'))$('#adminTheme').textContent=icon;
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute('content',isLight?'#ECEEF2':'#08080A');
}
const savedTheme=localStorage.getItem('pg-theme-v2')||'dark';
setTheme(savedTheme);
$('#themeToggle').onclick=()=>setTheme(document.body.classList.contains('light')?'dark':'light');
$('#adminTheme').onclick=$('#themeToggle').onclick;

// === NAVBAR, MOBILE MENU, SCROLLSPY & BACK-TO-TOP ===
$('#year').textContent=new Date().getFullYear();
$('#menuBtn').onclick=()=>{
  const open=$('#mainnav').classList.toggle('open');
  $('#menuBtn').setAttribute('aria-expanded',String(open));
};
$$('#mainnav a').forEach(a=>a.onclick=()=>{
  $('#mainnav').classList.remove('open');
  $('#menuBtn').setAttribute('aria-expanded','false');
});

function updateScrollUI(){
  const y=window.scrollY||0;
  $('#topbarWrap')?.classList.toggle('scrolled',y>24);
  $('#backTop')?.classList.toggle('hidden',y<420);
  const navLinks=$$('#mainnav a');
  let activeId='home';
  for(const link of navLinks){
    const id=link.getAttribute('href')?.slice(1);
    const sec=id?document.getElementById(id):null;
    if(sec&&sec.offsetTop-140<=y)activeId=id;
  }
  navLinks.forEach(a=>a.classList.toggle('active',a.getAttribute('href')==='#'+activeId));
}
window.addEventListener('scroll',updateScrollUI,{passive:true});
$('#backTop').onclick=()=>window.scrollTo({top:0,behavior:'smooth'});
$('#waFab').onclick=()=>{
  document.getElementById('contact')?.scrollIntoView({behavior:'smooth'});
  toast('Nomor WhatsApp resmi akan terhubung otomatis setelah [WHATSAPP NUMBER] diisi.');
};

// === SCROLL REVEAL & ANIMATED STATISTICS COUNTERS ===
function initRevealAndCounters(){
  const revealEls=$$('.reveal');
  if(!('IntersectionObserver' in window)){
    revealEls.forEach(el=>el.classList.add('is-visible'));
    return;
  }
  const io=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting){
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    }
  },{threshold:0.12});
  revealEls.forEach(el=>io.observe(el));

  const counterEls=$$('.counter[data-target]');
  const cio=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      const el=entry.target;
      const target=Number(el.dataset.target||0);
      const suffix=el.dataset.suffix||'';
      const duration=1100;
      const start=performance.now();
      function tick(now){
        const p=Math.min(1,(now-start)/duration);
        const eased=1-Math.pow(1-p,3);
        el.textContent=Math.round(target*eased)+suffix;
        if(p<1)requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
      cio.unobserve(el);
    }
  },{threshold:0.4});
  counterEls.forEach(el=>cio.observe(el));
}

// === MEMBERSHIP PLAN CTA HANDLERS ===
$$('.choose-plan').forEach(btn=>{
  btn.onclick=()=>{
    const plan=btn.dataset.plan||'Membership';
    const form=$('#contactForm');
    if(form){
      form.elements.message.value=`Halo pengelola Power Gym & Fitness, saya tertarik dengan ${plan}. Mohon informasi detail harga, durasi, dan jadwal pendaftarannya.`;
    }
    document.getElementById('contact')?.scrollIntoView({behavior:'smooth'});
    setTimeout(()=>form?.elements.name?.focus(),450);
    toast(`${plan} dipilih — silakan lengkapi formulir kontak.`);
  };
});

// === GALLERY LIGHTBOX ===
const galleryItems=$$('.gallery-tile').map(tile=>({
  src:tile.querySelector('img')?.src||'',
  alt:tile.querySelector('img')?.alt||'Power Gym',
  caption:`${tile.querySelector('figcaption span')?.textContent||''} — ${tile.querySelector('figcaption strong')?.textContent||''}`
}));
let lightboxIdx=0;
function openLightbox(idx){
  if(!galleryItems.length)return;
  lightboxIdx=(idx+galleryItems.length)%galleryItems.length;
  const item=galleryItems[lightboxIdx];
  $('#lightboxImg').src=item.src;
  $('#lightboxImg').alt=item.alt;
  $('#lightboxCaption').textContent=item.caption;
  modal('#lightboxModal',true);
}
$$('.gallery-tile').forEach((tile,i)=>{
  tile.onclick=()=>openLightbox(i);
  tile.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openLightbox(i)}};
});
$('#lightboxClose').onclick=()=>modal('#lightboxModal',false);
$('#lightboxPrev').onclick=()=>openLightbox(lightboxIdx-1);
$('#lightboxNext').onclick=()=>openLightbox(lightboxIdx+1);
$('#lightboxModal').onclick=e=>{if(e.target===$('#lightboxModal'))modal('#lightboxModal',false)};

// === TESTIMONIAL CAROUSEL (Placeholder reviews) ===
const testimonials=[
  {
    initials:'PG',
    name:'Power Gym Member',
    category:'Strength & Conditioning · Placeholder Review',
    stars:'★★★★★',
    quote:'“Tempat latihan yang nyaman untuk menjaga konsistensi olahraga. Fasilitasnya mendukung berbagai jenis latihan dan membuat saya semakin termotivasi.”'
  },
  {
    initials:'MF',
    name:'Power Gym Member',
    category:'Regular Membership · Placeholder Review',
    stars:'★★★★★',
    quote:'“Lingkungan latihan yang fokus dan tertata rapi membantu saya membangun kebiasaan olahraga rutin setiap minggu bersama komunitas yang suportif.”'
  },
  {
    initials:'FT',
    name:'Power Gym Member',
    category:'Flexible Training · Placeholder Review',
    stars:'★★★★★',
    quote:'“Alur pendaftaran membership yang jelas dan pengelolaan digital memudahkan saya memantau masa aktif latihan dengan lebih terstruktur.”'
  }
];
let testiIdx=0,testiTimer;
function renderTestimonial(idx){
  testiIdx=(idx+testimonials.length)%testimonials.length;
  const t=testimonials[testiIdx];
  const stage=$('#testimonialStage');
  if(!stage)return;
  stage.innerHTML=`
    <div class="testi-header">
      <div class="testi-avatar" aria-hidden="true">${esc(t.initials)}</div>
      <div class="testi-meta">
        <strong>${esc(t.name)}</strong>
        <span>${esc(t.category)}</span>
        <div class="testi-stars" aria-label="Rating 5 dari 5 bintang">${t.stars}</div>
      </div>
    </div>
    <p class="testi-quote">${esc(t.quote)}</p>`;
  const dots=$('#testiDots');
  if(dots){
    dots.innerHTML=testimonials.map((_,i)=>`<button type="button" class="carousel-dot ${i===testiIdx?'active':''}" aria-label="Testimoni ${i+1}"></button>`).join('');
    dots.querySelectorAll('.carousel-dot').forEach((dot,i)=>{dot.onclick=()=>{renderTestimonial(i);restartTestiAuto()}});
  }
}
function restartTestiAuto(){
  clearInterval(testiTimer);
  testiTimer=setInterval(()=>renderTestimonial(testiIdx+1),6500);
}
$('#testiPrev').onclick=()=>{renderTestimonial(testiIdx-1);restartTestiAuto()};
$('#testiNext').onclick=()=>{renderTestimonial(testiIdx+1);restartTestiAuto()};
$('#testimonialStage').onmouseenter=()=>clearInterval(testiTimer);
$('#testimonialStage').onmouseleave=restartTestiAuto;

// === CONTACT FORM (Connected to POST /api/contact) ===
$('#contactForm').onsubmit=async e=>{
  e.preventDefault();
  const form=e.target,btn=$('#contactSubmit');
  $('#contactError').textContent='';
  $('#contactSuccess').textContent='';
  const payload=Object.fromEntries(new FormData(form));
  btn.disabled=true;
  try{
    const res=await api('/api/contact',{method:'POST',body:JSON.stringify(payload)});
    $('#contactSuccess').textContent=res.message||'Pesan berhasil dikirim.';
    toast('Pesan kamu berhasil dikirim ke pengelola Power Gym');
    form.reset();
  }catch(err){
    $('#contactError').textContent=err.message;
  }finally{
    btn.disabled=false;
  }
};

// === MODALS & ADMIN CONSOLE (PRESERVED 100%) ===
function modal(id,on=true){$(id).classList.toggle('hidden',!on)}
$('#adminOpen').onclick=async()=>{try{const m=await api('/api/me');csrf=m.csrf;currentUser=m.user;showAdmin()}catch{modal('#loginModal')}};
$('#loginClose').onclick=()=>modal('#loginModal',false);
$('#loginForm').onsubmit=async e=>{
  e.preventDefault();
  $('#loginError').textContent='';
  const f=new FormData(e.target);
  try{
    const d=await api('/api/login',{method:'POST',body:JSON.stringify({email:f.get('email'),password:f.get('password')})});
    csrf=d.csrf;currentUser=d.user;modal('#loginModal',false);e.target.reset();showAdmin();
  }catch(err){$('#loginError').textContent=err.message}
};
$('#backPublic').onclick=()=>{
  if(!confirm('Kembali ke website publik?'))return;
  $('#adminView').classList.add('hidden');
  $('#publicView').classList.remove('hidden');
  $('#topbarWrap').classList.remove('hidden');
  $('.footer').classList.remove('hidden');
  $('#floatingDock').classList.remove('hidden');
};
$('#logoutBtn').onclick=async()=>{
  try{await api('/api/logout',{method:'POST',body:'{}'})}catch{}
  csrf='';currentUser=null;
  $('#adminView').classList.add('hidden');
  $('#publicView').classList.remove('hidden');
  $('#topbarWrap').classList.remove('hidden');
  $('.footer').classList.remove('hidden');
  $('#floatingDock').classList.remove('hidden');
  toast('Berhasil keluar');
};
function showAdmin(){
  $('#publicView').classList.add('hidden');
  $('#topbarWrap').classList.add('hidden');
  $('.footer').classList.add('hidden');
  $('#floatingDock').classList.add('hidden');
  $('#chatPanel').classList.add('hidden');
  $('#chatFab').setAttribute('aria-expanded','false');
  $('#adminView').classList.remove('hidden');
  $('#adminUser').textContent=currentUser?.name||'Administrator';
  navigate('overview');
}
$$('.side-item[data-page]').forEach(b=>b.onclick=()=>navigate(b.dataset.page));
async function navigate(p){
  currentPage=p;
  $$('.side-item[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===p));
  const titles={overview:'Overview',members:'Membership',packages:'Membership Packages',analytics:'Analytics',activity:'Activity Log'};
  $('#pageTitle').textContent=titles[p];
  try{
    if(p==='overview')await renderOverview();
    if(p==='members')await renderMembers();
    if(p==='packages')await renderPackages();
    if(p==='analytics')await renderAnalytics();
    if(p==='activity')await renderActivity();
  }catch(e){$('#adminContent').innerHTML=`<div class="panel empty">${esc(e.message)}</div>`}
}
const stat=(label,value,note)=>`<article class="stat-card"><span>${label}</span><strong>${value}</strong><small>${note}</small></article>`;
async function renderOverview(){
  await ensurePackages();
  const a=await api('/api/analytics'),m=await api('/api/members?page=1');
  $('#adminContent').innerHTML=`<div class="welcome-row"><div><h3>Good day, ${esc(currentUser?.name||'Admin')}.</h3><p>Ringkasan data membership tersimpan di sistem.</p></div><button class="btn btn-red btn-pill" id="quickAdd">＋ Add member</button></div><div class="stat-grid">${stat('TOTAL MEMBERS',a.total,'Semua data aktif arsip')}${stat('ACTIVE MEMBERS',a.active,'Status berdasarkan masa berlaku')}${stat('EXPIRED MEMBERS',a.expired,'Masa membership berakhir')}${stat('ENDING IN 7 DAYS',a.endingSoon,'Perlu tindak lanjut')}</div><div class="chart-grid"><section class="panel"><div class="panel-head"><h3>Recent registrations</h3><button class="small-btn" id="viewMembers">View all ↗</button></div>${memberTable(m.items.slice(0,5),false)}</section><section class="panel"><div class="panel-head"><h3>Membership distribution</h3><span class="muted">By package</span></div>${barChart(a.packages.map(x=>({label:x.name,value:x.count})))}</section></div>`;
  $('#quickAdd').onclick=()=>openMember();
  $('#viewMembers').onclick=()=>navigate('members');
}
function memberTable(items,actions=true){
  if(!items.length)return '<div class="empty">Belum ada data anggota yang cocok.</div>';
  return `<div class="table-wrap"><table><thead><tr><th>MEMBER</th><th>PHONE</th><th>PACKAGE</th><th>PERIOD</th><th>STATUS</th>${actions?'<th>ACTION</th>':''}</tr></thead><tbody>${items.map(m=>{const pkg=packages.find(p=>p.id===m.packageId)?.name||'—';return `<tr><td><b>${esc(m.name)}</b><br><small class="muted">${esc(m.id)}</small></td><td>${esc(m.phone)}</td><td>${esc(pkg)}</td><td>${esc(m.startDate)}<br><small class="muted">to ${esc(m.endDate)}</small></td><td><span class="pill ${m.status}">${m.status==='active'?'ACTIVE':m.status.toUpperCase()}</span></td>${actions?`<td><div class="table-actions"><button class="small-btn" data-edit="${esc(m.id)}">Edit</button><button class="small-btn danger" data-delete="${esc(m.id)}">Archive</button></div></td>`:''}</tr>`}).join('')}</tbody></table></div>`;
}
async function ensurePackages(){const d=await api('/api/packages');packages=d.items;return packages}
async function renderMembers(){
  await ensurePackages();
  const q=encodeURIComponent($('#memberSearch')?.value||''),st=$('#statusFilter')?.value||'',pkg=$('#packageFilter')?.value||'';
  const d=await api(`/api/members?q=${q}&status=${st}&package=${pkg}&page=${memberPage}`);
  $('#adminContent').innerHTML=`<div class="welcome-row"><div><h3>Member directory</h3><p>Kelola data anggota, masa membership, dan status keanggotaan.</p></div><button class="btn btn-red btn-pill" id="addMember">＋ Add member</button></div><section class="panel"><div class="toolbar"><input id="memberSearch" placeholder="Cari nama, ID, atau nomor telepon..." value="${esc($('#memberSearch')?.value||'')}"><select id="statusFilter"><option value="">Semua status</option><option value="active" ${st==='active'?'selected':''}>Aktif</option><option value="inactive" ${st==='inactive'?'selected':''}>Nonaktif</option><option value="expired" ${st==='expired'?'selected':''}>Kedaluwarsa</option></select><select id="packageFilter"><option value="">Semua paket</option>${packages.map(p=>`<option value="${p.id}" ${pkg===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>${memberTable(d.items)}<div class="pagination"><span>${d.total} anggota · halaman ${d.page}/${d.pages}</span><div><button class="small-btn" id="prevPage" ${d.page<=1?'disabled':''}>← Prev</button> <button class="small-btn" id="nextPage" ${d.page>=d.pages?'disabled':''}>Next →</button></div></div></section>`;
  $('#addMember').onclick=()=>openMember();
  $('#memberSearch').oninput=debounce(()=>{memberPage=1;renderMembers()},250);
  $('#statusFilter').onchange=()=>{memberPage=1;renderMembers()};
  $('#packageFilter').onchange=()=>{memberPage=1;renderMembers()};
  $('#prevPage').onclick=()=>{memberPage--;renderMembers()};
  $('#nextPage').onclick=()=>{memberPage++;renderMembers()};
  $$('[data-edit]').forEach(b=>b.onclick=()=>openMember(b.dataset.edit));
  $$('[data-delete]').forEach(b=>b.onclick=()=>archiveMember(b.dataset.delete));
}
function debounce(fn,ms){let t;return()=>{clearTimeout(t);t=setTimeout(fn,ms)}}
async function openMember(id){
  await ensurePackages();
  const f=$('#memberForm');f.reset();f.elements.editingId.value='';f.elements.status.value='active';
  f.elements.packageId.innerHTML=packages.filter(p=>p.active).map(p=>`<option value="${p.id}">${esc(p.name)} (${p.durationDays} hari)</option>`).join('');
  $('#memberError').textContent='';$('#memberFormTitle').textContent=id?'Edit member':'Add member';
  if(id){const m=await api('/api/members/'+encodeURIComponent(id));for(const k of ['name','phone','email','packageId','startDate','endDate','status','notes'])f.elements[k].value=m[k]||'';f.elements.editingId.value=id}
  modal('#memberModal');
}
$('#memberClose').onclick=$('#memberCancel').onclick=()=>modal('#memberModal',false);
$('#memberForm').onsubmit=async e=>{
  e.preventDefault();
  const f=e.target,d=Object.fromEntries(new FormData(f));
  const id=d.editingId;delete d.editingId;
  try{
    await api(id?'/api/members/'+encodeURIComponent(id):'/api/members',{method:id?'PUT':'POST',body:JSON.stringify(d)});
    modal('#memberModal',false);toast(id?'Data anggota diperbarui':'Anggota berhasil ditambahkan');navigate(currentPage);
  }catch(err){$('#memberError').textContent=err.message}
};
async function archiveMember(id){
  if(!confirm(`Arsipkan anggota ${id}? Data tidak dihapus permanen.`))return;
  try{await api('/api/members/'+encodeURIComponent(id),{method:'DELETE',body:'{}'});toast('Anggota berhasil diarsipkan');renderMembers()}catch(e){toast(e.message)}
}
async function renderPackages(){
  await ensurePackages();
  $('#adminContent').innerHTML=`<div class="welcome-row"><div><h3>Membership packages</h3><p>Atur durasi dan informasi paket. Nominal awal Rp0 berarti belum diverifikasi.</p></div><button class="btn btn-red btn-pill" id="addPackage">＋ Add package</button></div><div class="stat-grid">${stat('AVAILABLE PACKAGES',packages.filter(p=>p.active).length,'Paket yang aktif')}${stat('TOTAL PACKAGES',packages.length,'Termasuk paket nonaktif')}</div><section class="panel">${packages.length?`<div class="table-wrap"><table><thead><tr><th>PACKAGE</th><th>DURATION</th><th>PRICE</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>${packages.map(p=>`<tr><td><b>${esc(p.name)}</b><br><small class="muted">${esc(p.description)}</small></td><td>${p.durationDays} days</td><td>${p.price?new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(p.price):'Belum ditetapkan'}</td><td><span class="pill ${p.active?'':'inactive'}">${p.active?'ACTIVE':'INACTIVE'}</span></td><td><button class="small-btn" data-pedit="${p.id}">Edit</button> <button class="small-btn danger" data-pdel="${p.id}">Delete</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Belum ada paket membership.</div>'}</section>`;
  $('#addPackage').onclick=()=>openPackage();
  $$('[data-pedit]').forEach(b=>b.onclick=()=>openPackage(b.dataset.pedit));
  $$('[data-pdel]').forEach(b=>b.onclick=()=>deletePackage(b.dataset.pdel));
}
function openPackage(id){
  const f=$('#packageForm');f.reset();f.elements.id.value='';f.elements.active.checked=true;
  $('#packageError').textContent='';$('#packageFormTitle').textContent=id?'Edit package':'Add package';
  if(id){const p=packages.find(x=>x.id===id);for(const k of ['id','name','durationDays','price','description'])f.elements[k].value=p[k];f.elements.active.checked=p.active}
  modal('#packageModal');
}
$('#packageClose').onclick=$('#packageCancel').onclick=()=>modal('#packageModal',false);
$('#packageForm').onsubmit=async e=>{
  e.preventDefault();
  const f=e.target,d=Object.fromEntries(new FormData(f));
  d.active=f.elements.active.checked;d.durationDays=Number(d.durationDays);d.price=Number(d.price||0);
  const id=d.id;delete d.id;
  try{
    await api(id?'/api/packages/'+id:'/api/packages',{method:id?'PUT':'POST',body:JSON.stringify(d)});
    modal('#packageModal',false);toast('Paket tersimpan');navigate('packages');loadPublicPackages();
  }catch(err){$('#packageError').textContent=err.message}
};
async function deletePackage(id){
  if(!confirm('Hapus paket ini?'))return;
  try{await api('/api/packages/'+id,{method:'DELETE',body:'{}'});toast('Paket dihapus');renderPackages();loadPublicPackages()}catch(e){toast(e.message)}
}
function barChart(data){
  if(!data.length)return '<div class="empty">Belum ada data untuk divisualisasikan.</div>';
  const max=Math.max(1,...data.map(x=>x.value));
  return `<div class="bars">${data.map(x=>`<div class="bar-col"><b>${x.value}</b><div class="bar" style="height:${Math.max(4,x.value/max*130)}px"></div><small>${esc(x.label)}</small></div>`).join('')}</div>`;
}
async function renderAnalytics(){
  const a=await api('/api/analytics');
  $('#adminContent').innerHTML=`<div class="welcome-row"><div><h3>Membership insights</h3><p>Seluruh metrik dihitung dari database aplikasi (termasuk data demo sintetis).</p></div><span class="muted">Updated ${new Date().toLocaleString('id-ID')}</span></div><div class="stat-grid">${stat('TOTAL',a.total,'Anggota tersimpan')}${stat('ACTIVE',a.active,'Masa berlaku hari ini')}${stat('EXPIRED',a.expired,'Melewati tanggal akhir')}${stat('ENDING SOON',a.endingSoon,'Berakhir dalam 7 hari')}</div><div class="chart-grid"><section class="panel"><div class="panel-head"><h3>Distribution by package</h3></div>${barChart(a.packages.map(x=>({label:x.name,value:x.count})))}</section><section class="panel"><div class="panel-head"><h3>Monthly registrations</h3><span class="muted">6 months</span></div>${barChart(a.monthly.map(x=>({label:x.month.slice(5),value:x.count})))}</section></div><section class="panel"><div class="panel-head"><h3>Membership ending soon</h3></div>${memberTable(a.endingMembers,false)}</section><p class="placeholder-caption">Catatan: data demo adalah data sintetis untuk pengujian, bukan data aktual Power Gym.</p>`;
}
async function renderActivity(){
  const d=await api('/api/logs');
  $('#adminContent').innerHTML=`<div class="welcome-row"><div><h3>Recent activity</h3><p>Catatan aktivitas administratif &amp; pesan masuk terbaru.</p></div></div><section class="panel">${d.items.length?`<div class="table-wrap"><table><thead><tr><th>TIME</th><th>ACTIVITY</th><th>DETAIL</th><th>ACTOR</th></tr></thead><tbody>${d.items.map(x=>`<tr><td>${new Date(x.at).toLocaleString('id-ID')}</td><td><b>${esc(x.action)}</b></td><td>${esc(x.detail)}</td><td>${esc(x.user)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Belum ada aktivitas.</div>'}</section>`;
}
async function loadPublicPackages(){
  try{
    const d=await api('/api/public/packages');
    const el=$('#publicPackages');
    if(!el)return;
    if(!d.items.length){el.innerHTML='<div class="empty">Informasi paket belum tersedia. Silakan hubungi pengelola.</div>';return}
    el.innerHTML=d.items.map(p=>`<article class="package-chip-card"><span>MEMBERSHIP</span><h4>${esc(p.name)}</h4><p>Durasi ${p.durationDays} hari</p><strong>${p.price>0?new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(p.price):'Konfirmasi harga'}</strong><small class="muted">${esc(p.description||'')}</small></article>`).join('');
  }catch{}
}

// === CHATBOT GYM WIDGET ===
// Rule-based grounded FAQ assistant connected to GET /api/chat/config & POST /api/chat.
let chatConfig={
  welcomeMessage:'Halo! Saya Asisten Power Gym and Fitness. Saya bisa membantu menjawab pertanyaan umum seputar membership, biaya keanggotaan, jam operasional, dan prosedur pendaftaran. Ada yang ingin kamu tanyakan?',
  suggestions:['Info paket membership','Berapa biaya keanggotaan?','Jam operasional gym','Bagaimana prosedur pendaftaran?','Fasilitas gym','Kontak & lokasi gym'],
  disclaimer:'Jawaban otomatis berdasarkan informasi yang tersedia; konfirmasi langsung kepada pengelola Power Gym untuk informasi terbaru.'
};
let chatBusy=false;
const formatChatText=text=>esc(text).replace(/\n/g,'<br>');
const chatTime=()=>new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
function scrollChatBottom(){const box=$('#chatMessages');if(box)box.scrollTop=box.scrollHeight}
function appendChatMessage(role,text){
  const box=$('#chatMessages');
  if(!box)return;
  const cls=role==='user'?'user-msg':'bot-msg';
  box.insertAdjacentHTML('beforeend',`<div class="${cls}"><div class="chat-msg-body">${formatChatText(text)}</div><span class="chat-msg-time">${chatTime()}</span></div>`);
  scrollChatBottom();
}
function renderChatSuggestions(items=[]){
  const wrap=$('#chatSuggestions');
  if(!wrap)return;
  if(!items.length){wrap.innerHTML='';wrap.classList.add('hidden');return}
  wrap.classList.remove('hidden');
  wrap.innerHTML=items.map(label=>`<button type="button" class="chat-chip">${esc(label)}</button>`).join('');
  wrap.querySelectorAll('.chat-chip').forEach(btn=>{
    btn.onclick=()=>sendChatMessage(btn.textContent);
  });
}
function resetChat(){
  const box=$('#chatMessages');
  if(!box)return;
  box.innerHTML='';
  appendChatMessage('bot',chatConfig.welcomeMessage);
  renderChatSuggestions(chatConfig.suggestions);
}
function toggleChat(forceOpen){
  const panel=$('#chatPanel'),fab=$('#chatFab');
  const shouldOpen=typeof forceOpen==='boolean'?forceOpen:panel.classList.contains('hidden');
  panel.classList.toggle('hidden',!shouldOpen);
  fab.setAttribute('aria-expanded',String(shouldOpen));
  if(shouldOpen){
    scrollChatBottom();
    $('#chatForm input[name="message"]')?.focus();
  }
}
async function sendChatMessage(rawText){
  const q=String(rawText??'').trim();
  if(!q||chatBusy)return;
  const form=$('#chatForm'),input=form.elements.message,sendBtn=$('#chatSend'),box=$('#chatMessages');
  chatBusy=true;
  input.disabled=true;
  if(sendBtn)sendBtn.disabled=true;
  appendChatMessage('user',q);
  input.value='';
  const typingId='chat-typing-'+Date.now();
  box.insertAdjacentHTML('beforeend',`<div id="${typingId}" class="bot-msg chat-typing" aria-label="Mengetik jawaban"><span></span><span></span><span></span></div>`);
  scrollChatBottom();
  try{
    const d=await api('/api/chat',{method:'POST',body:JSON.stringify({message:q})});
    document.getElementById(typingId)?.remove();
    appendChatMessage('bot',d.answer);
    if(Array.isArray(d.suggestions))renderChatSuggestions(d.suggestions);
    if(d.disclaimer&&$('#chatNote'))$('#chatNote').textContent=d.disclaimer;
  }catch(err){
    document.getElementById(typingId)?.remove();
    appendChatMessage('bot',err.message||'Maaf, terjadi kendala saat memproses pertanyaan.');
  }finally{
    chatBusy=false;
    input.disabled=false;
    if(sendBtn)sendBtn.disabled=false;
    input.focus();
  }
}
async function initChatbot(){
  $('#chatFab').onclick=()=>toggleChat();
  $('#chatClose').onclick=()=>toggleChat(false);
  $('#chatReset').onclick=()=>resetChat();
  $('#chatForm').onsubmit=e=>{e.preventDefault();sendChatMessage(e.target.elements.message.value)};
  try{
    const cfg=await api('/api/chat/config');
    if(cfg.welcomeMessage)chatConfig.welcomeMessage=cfg.welcomeMessage;
    if(Array.isArray(cfg.suggestions)&&cfg.suggestions.length)chatConfig.suggestions=cfg.suggestions;
    if(cfg.disclaimer){chatConfig.disclaimer=cfg.disclaimer;if($('#chatNote'))$('#chatNote').textContent=cfg.disclaimer}
  }catch{}
  resetChat();
}

// Global keyboard shortcuts (Escape closes chatbot & lightbox; arrows navigate lightbox)
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(!$('#chatPanel').classList.contains('hidden'))toggleChat(false);
    if(!$('#lightboxModal').classList.contains('hidden'))modal('#lightboxModal',false);
  }
  if(!$('#lightboxModal').classList.contains('hidden')){
    if(e.key==='ArrowLeft')openLightbox(lightboxIdx-1);
    if(e.key==='ArrowRight')openLightbox(lightboxIdx+1);
  }
});

// === BOOTSTRAP ===
(async()=>{
  try{const d=await api('/api/me');csrf=d.csrf;currentUser=d.user}catch{}
  updateScrollUI();
  initRevealAndCounters();
  renderTestimonial(0);
  restartTestiAuto();
  loadPublicPackages();
  initChatbot();
})();
