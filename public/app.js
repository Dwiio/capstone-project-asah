'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const money = n => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(n||0));
const dateFmt = d => d ? new Date(`${d}T12:00:00`).toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'}) : '—';
const escapeHtml = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let photos = [
 ['gym-01-main-hall.jpg','Main Workout Hall & Cardio Zone','Area utama latihan dengan sirkulasi udara alami','cardio'],
 ['gym-02-cardio-machines.jpg','Cardio & Cable Crossover Zone','Area cardio dan rangkaian mesin latihan','cardio'],
 ['gym-03-cable-station.jpg','Multi-Station Cable & Rowing Machine','Mesin latihan punggung, dada, dan lengan','weights'],
 ['gym-04-heavy-pulley.jpg','Heavy-Duty Weight Stack & Attachments','Sistem katrol dan beban tumpuk','weights'],
 ['gym-05-smith-dumbbells.jpg','Smith Machine & Dumbbell Rack','Area beban bebas dan mesin latihan kaki','weights'],
 ['gym-06-squat-boxing.jpg','Power Rack, Barbell & Boxing Area','Area latihan intensif dan bench','weights'],
 ['gym-07-strength-machines.jpg','Strength Training Machines','Mesin isolasi otot tubuh bagian atas dan bawah','weights'],
 ['gym-08-training-atmosphere.jpg','Dedicated Strength & Conditioning Floor','Suasana latihan dengan pencahayaan alami','area'],
 ['gym-09-community-workout.jpg','Active Gym Community','Suasana latihan bersama member','area'],
 ['gym-10-locker-lounge.jpg','Locker Storage & Hydration Station','Loker penyimpanan dan area istirahat','area'],
 ['gym-11-exterior-front.jpg','Power Gym & Fitness — Front','Tampak depan gedung dan area parkir','area'],
 ['gym-12-exterior-building.jpg','Gym Building & Local Access','Tampak samping bangunan dan akses jalan','area']
].map(p=>({...{src:`/assets/images/gym/${p[0]}`},title:p[1],desc:p[2],category:p[3]}));
let slideIndex=0, lightboxIndex=0, csrf='', trendChart=null, packageChart=null, analyticsChart=null, toastTimer=null;
let cachedMembers=[];
let currentPackages=[];
const packageMeta={monthly:{suffix:'bulan'},'daily-treadmill':{suffix:'kunjungan'},'daily-no-treadmill':{suffix:'kunjungan'}};
const compactPrice=n=>`${Math.round(Number(n||0)/1000)}K`;
function applyPublicPackages(items){
  currentPackages=Array.isArray(items)?items:[];
  const byId=Object.fromEntries(currentPackages.map(p=>[p.id,p]));
  const cards=[['daily-no-treadmill','#publicPriceDailyNo','#publicPriceDailyNoFull'],['daily-treadmill','#publicPriceDailyYes','#publicPriceDailyYesFull'],['monthly','#publicPriceMonthly','#publicPriceMonthlyFull']];
  for(const [id,shortSelector,fullSelector] of cards){
    const pkg=byId[id]; if(!pkg)continue;
    const short=$(shortSelector),full=$(fullSelector);
    if(short)short.textContent=compactPrice(pkg.price);
    if(full)full.textContent=`${money(pkg.price)} / ${packageMeta[id].suffix}`;
    const link=document.querySelector(`[data-price-package="${id}"]`);
    if(link){const message=`Halo Admin Power Gym & Fitness, saya ingin mendaftar ${pkg.name} dengan harga ${money(pkg.price)}.`;link.href=`${link.href.split('?')[0]}?text=${encodeURIComponent(message)}`;}
  }
  const select=$('#memberPackage');
  if(select){const selected=select.value;select.innerHTML=currentPackages.map(pkg=>`<option value="${escapeHtml(pkg.id)}">${escapeHtml(pkg.name)} — ${money(pkg.price)}</option>`).join('');if(byId[selected])select.value=selected;}
  if(select?.value)updateEndDate();
}
async function loadPublicPackages(){try{const r=await api('/api/public/packages');applyPublicPackages(r.items)}catch{/* keep published fallback labels */}}

async function api(url, options={}) {
  const headers={...(options.headers||{})};
  if(options.body && !headers['Content-Type']) headers['Content-Type']='application/json';
  if(options.method && options.method!=='GET' && csrf) headers['X-CSRF-Token']=csrf;
  const response=await fetch(url,{...options,headers,credentials:'same-origin'});
  let data={}; try{data=await response.json()}catch{}
  if(!response.ok) throw new Error(data.error||`Permintaan gagal (${response.status})`);
  return data;
}
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2800)}
function showModal(id,show=true){$(id).classList.toggle('hidden',!show)}

// Public navigation and hero gallery
$('#mobileMenu').addEventListener('click',()=>$('#mainNav').classList.toggle('open'));
$$('#mainNav a').forEach(a=>a.addEventListener('click',()=>$('#mainNav').classList.remove('open')));
window.addEventListener('scroll',()=>$('#siteHeader').classList.toggle('scrolled',window.scrollY>20),{passive:true});
// Stable 12-card coverflow: each photo keeps its own DOM node so CSS transforms
// animate the actual cards instead of swapping images in five fixed slots.
const sliderPositions = ['far-left','left','center','right','far-right'];
let sliderCards=[], dragStartX=null, dragMoved=false, sliderAutoPlay=null, sliderPaused=false;
function circularOffset(index){
  const n=photos.length;
  return ((index-slideIndex+n/2)%n+n)%n-n/2;
}
function renderSlider(initial=false){
  if(!photos.length){$('#sliderStage').innerHTML='';$('#slideCount').textContent='00 / 00';return;}
  const stage=$('#sliderStage');
  if(!sliderCards.length){
    stage.innerHTML=photos.map((p,i)=>`<button type="button" class="slide-card" data-photo="${i}" aria-label="Lihat ${escapeHtml(p.title)}">
      <img loading="lazy" src="${p.src}" alt="${escapeHtml(p.title)}">
      <span class="slide-overlay"><small></small><span class="slide-icon" aria-hidden="true">${p.category==='cardio'?'↗':p.category==='weights'?'✦':'⌂'}</span><b>${escapeHtml(p.title)}</b><span class="slide-description">${escapeHtml(p.desc)}</span><em><span class="slide-current">${String(i+1).padStart(2,'0')}</span> <i>/ ${photos.length}</i></em></span>
    </button>`).join('');
    sliderCards=[...stage.querySelectorAll('.slide-card')];
    sliderCards.forEach(card=>card.addEventListener('click',()=>{
      if(dragMoved){dragMoved=false;return;}
      const idx=Number(card.dataset.photo);
      if(idx===slideIndex)openLightbox(idx);else moveToSlide(idx);
    }));
    // Prevent a first-paint jump; transitions are enabled only after layout settles.
    requestAnimationFrame(()=>requestAnimationFrame(()=>stage.classList.add('is-ready')));
  }
  sliderCards.forEach((card,i)=>{
    const offset=circularOffset(i);
    let position;
    if(offset===0)position='center';
    else if(offset===-1)position='left';
    else if(offset===1)position='right';
    else if(offset===-2)position='far-left';
    else if(offset===2)position='far-right';
    else position=offset<0?'hidden-left':'hidden-right';
    card.className=`slide-card pos-${position}`;
    card.setAttribute('aria-hidden',position==='hidden-left'||position==='hidden-right'?'true':'false');
    card.tabIndex=(position==='center'||position==='left'||position==='right')?0:-1;
    card.querySelector('.slide-overlay small').textContent=position==='center'?'FEATURED FACILITY':photos[i].category.toUpperCase()+' AREA';
  });
  $('#slideCount').innerHTML=`${String(slideIndex+1).padStart(2,'0')} <i>/ ${photos.length}</i>`;
  $('#sliderProgress').style.width=`${(slideIndex+1)/photos.length*100}%`;
  $('#sliderProgress').setAttribute('aria-valuenow',String(slideIndex+1));
}
function moveSlide(direction){if(!photos.length)return;slideIndex=(slideIndex+direction+photos.length)%photos.length;renderSlider();}
function moveToSlide(index){if(!photos.length)return;slideIndex=(index+photos.length)%photos.length;renderSlider();}
$('#slidePrev').addEventListener('click',()=>moveSlide(-1));
$('#slideNext').addEventListener('click',()=>moveSlide(1));
const sliderStage=$('#sliderStage');
function pauseSlider(){sliderPaused=true;clearInterval(sliderAutoPlay)}
function startSliderAutoPlay(){clearInterval(sliderAutoPlay);if(sliderPaused||!$('#lightbox').classList.contains('hidden'))return;sliderAutoPlay=setInterval(()=>moveSlide(1),5600)}
function resumeSlider(){sliderPaused=false;startSliderAutoPlay()}
sliderStage.addEventListener('pointerdown',e=>{dragStartX=e.clientX;dragMoved=false;pauseSlider();sliderStage.setPointerCapture?.(e.pointerId)});
sliderStage.addEventListener('pointerup',e=>{if(dragStartX===null)return;const delta=e.clientX-dragStartX;if(Math.abs(delta)>42){dragMoved=true;moveSlide(delta<0?1:-1)}dragStartX=null;if(!sliderStage.matches(':hover'))resumeSlider();else startSliderAutoPlay()});
sliderStage.addEventListener('pointercancel',()=>{dragStartX=null;resumeSlider()});
sliderStage.addEventListener('mouseenter',pauseSlider);sliderStage.addEventListener('mouseleave',resumeSlider);
sliderStage.addEventListener('focusin',pauseSlider);sliderStage.addEventListener('focusout',e=>{if(!sliderStage.contains(e.relatedTarget))resumeSlider()});
window.addEventListener('keydown',e=>{
  if($('#equipmentLightbox')&&!$('#equipmentLightbox').classList.contains('hidden'))return;
  const lightboxOpen=!$('#lightbox').classList.contains('hidden');
  if(lightboxOpen){if(e.key==='Escape'){showModal('#lightbox',false);resumeSlider()}if(e.key==='ArrowLeft')openLightbox(lightboxIndex-1);if(e.key==='ArrowRight')openLightbox(lightboxIndex+1);return;}
  if(e.key==='ArrowLeft')moveSlide(-1);if(e.key==='ArrowRight')moveSlide(1);
});
startSliderAutoPlay();
function renderGallery(filter='all'){$('#galleryGrid').innerHTML=photos.filter(p=>filter==='all'||p.category===filter).map(p=>{const idx=photos.indexOf(p);return `<figure class="gallery-tile" data-index="${idx}" tabindex="0"><img loading="lazy" src="${p.src}" alt="${escapeHtml(p.title)}"><figcaption><small>POWER GYM FACILITIES</small><b>${escapeHtml(p.title)}</b></figcaption></figure>`}).join('');$$('.gallery-tile').forEach(el=>{el.addEventListener('click',()=>openLightbox(Number(el.dataset.index)));el.addEventListener('keydown',e=>{if(e.key==='Enter')openLightbox(Number(el.dataset.index))})})}
$('#galleryFilters').addEventListener('click',e=>{const b=e.target.closest('button[data-filter]');if(!b)return;$$('#galleryFilters button').forEach(x=>x.classList.toggle('selected',x===b));renderGallery(b.dataset.filter)});
function openLightbox(idx){if(!photos.length)return;pauseSlider();lightboxIndex=(idx+photos.length)%photos.length;const p=photos[lightboxIndex];$('#lightboxImage').src=p.src;$('#lightboxImage').alt=p.title;$('#lightboxTitle').textContent=p.title;$('#lightboxDesc').textContent=p.desc;showModal('#lightbox')}
$('#lightboxClose').addEventListener('click',()=>{showModal('#lightbox',false);resumeSlider()});$('#lightboxPrev').addEventListener('click',()=>openLightbox(lightboxIndex-1));$('#lightboxNext').addEventListener('click',()=>openLightbox(lightboxIndex+1));$('#lightbox').addEventListener('click',e=>{if(e.target===$('#lightbox')){showModal('#lightbox',false);resumeSlider()}});
renderSlider();renderGallery();
const aboutPhoto=$('#aboutPhoto');
function openAboutPhoto(){const idx=Math.max(0,photos.findIndex(p=>p.featured==='about'));openLightbox(idx)}
if(aboutPhoto){aboutPhoto.addEventListener('click',openAboutPhoto);aboutPhoto.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openAboutPhoto()}})}
async function loadPublicPhotos(){try{const r=await api('/api/public/photos');if(Array.isArray(r.items)){photos=r.items.map(p=>({...p,desc:p.description||'',category:p.category||'gallery'}));slideIndex=0;sliderCards=[];$('#sliderStage').innerHTML='';renderSlider(true);const hero=photos.find(p=>p.featured==='hero')||photos[0];if(hero)$('#heroPhoto').style.backgroundImage=`url('${hero.src}')`;else $('#heroPhoto').style.backgroundImage='none';const about=photos.find(p=>p.featured==='about')||photos.find(p=>p.src.includes('gym-11'))||photos[0];const aboutImg=$('#aboutPhoto img');if(about){aboutImg.src=about.src;aboutImg.alt=about.title;aboutImg.hidden=false;$('#aboutPhoto').setAttribute('aria-label',`Buka foto ${about.title}`)}else aboutImg.hidden=true;const filters=[...new Set(photos.map(p=>p.category))];const labels={cardio:'Cardio & Treadmill',weights:'Area Beban',area:'Fasilitas Utama',gallery:'Galeri'};$('#galleryFilters').innerHTML=`<button class="selected" data-filter="all">Semua (${photos.length})</button>`+filters.map(c=>`<button data-filter="${c}">${labels[c]||c}</button>`).join('');renderGallery()}if(r.settings)applyPublicSettings(r.settings)}catch{/* published defaults remain visible when API is offline */}}
function applyPublicSettings(settings){
  if(!settings||typeof settings!=='object')return;
  const intl=settings.whatsappUrl||'https://wa.me/6282220348804';
  document.querySelectorAll('a[href*="wa.me/"]').forEach(a=>{try{const current=new URL(a.href,location.origin);const next=new URL(intl);next.search=current.search;a.href=next.toString()}catch{/* keep existing safe link */}});
  const number=settings.whatsapp||'082220348804';
  const bar=$('.admin-wa-bar b');if(bar)bar.textContent=number;
  const join=$('.join-inner p');if(join)join.textContent=`${number} · Sembego, Maguwoharjo, Sleman, Yogyakarta`;
  const wa=$('.location-actions .btn-dark-outline');if(wa)wa.textContent=`Chat Admin (${number})`;
  const footer=$('.site-footer .footer-main>div:nth-child(3) a');if(footer)footer.textContent=number;
  // Publish the saved Admin operating hours to the landing-page hours strip.
  const morning=settings.morningHours||(settings.morningStart&&settings.morningEnd?`${settings.morningStart.replace(':','.')} – ${settings.morningEnd.replace(':','.')} WIB`:null);
  const evening=settings.eveningHours||(settings.eveningStart&&settings.eveningEnd?`${settings.eveningStart.replace(':','.')} – ${settings.eveningEnd.replace(':','.')} WIB`:null);
  const morningEl=$('#publicMorningHours');if(morningEl&&morning)morningEl.textContent=morning;
  const eveningEl=$('#publicEveningHours');if(eveningEl&&evening)eveningEl.textContent=evening;
}
loadPublicPhotos();
loadPublicPackages();

// Public chatbot — rule-based and grounded in verified gym information
function addChat(text,who){const div=document.createElement('div');div.className=`chat-bubble ${who}`;div.textContent=text;$('#chatMessages').append(div);$('#chatMessages').scrollTop=$('#chatMessages').scrollHeight}
async function askChat(question){if(!question.trim())return;addChat(question,'user');try{const r=await api('/api/chat',{method:'POST',body:JSON.stringify({message:question})});addChat(r.answer,'bot')}catch{addChat('Maaf, layanan chatbot sedang tidak tersedia. Silakan hubungi admin melalui WhatsApp.','bot')}}
$('#chatForm').addEventListener('submit',e=>{e.preventDefault();const q=$('#chatInput').value.trim();$('#chatInput').value='';askChat(q)});
$$('.quick-replies button').forEach(b=>b.addEventListener('click',()=>askChat(b.dataset.question)));

// Login and admin shell
$$('[data-login]').forEach(b=>b.addEventListener('click',()=>showModal('#loginModal')));
$$('[data-close-login]').forEach(b=>b.addEventListener('click',()=>showModal('#loginModal',false)));
$('#loginModal').addEventListener('click',e=>{if(e.target===$('#loginModal'))showModal('#loginModal',false)});
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();$('#loginError').textContent='';const f=new FormData(e.target);try{const r=await api('/api/auth/login',{method:'POST',body:JSON.stringify({username:f.get('username'),password:f.get('password')})});csrf=r.csrf;showModal('#loginModal',false);e.target.reset();enterAdmin()}catch(err){$('#loginError').textContent=err.message}});
async function enterAdmin(){try{const me=await api('/api/me');csrf=me.csrf;$('#publicView').classList.add('hidden');$('#adminView').classList.remove('hidden');$('#todayLabel').textContent=new Date().toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short',year:'numeric'});navigate('dashboard');window.scrollTo(0,0)}catch(e){toast(e.message)}}
const THEME_KEY='power-gym-admin-theme';function setAdminTheme(theme){const light=theme==='light';$('#adminView').classList.toggle('theme-light',light);const btn=$('#themeToggle');if(btn){btn.innerHTML=light?'☾ <span>Dark</span>':'☀ <span>Light</span>';btn.setAttribute('aria-label',light?'Aktifkan mode gelap':'Aktifkan mode cerah');btn.title=light?'Mode gelap':'Mode cerah'}if(typeof Chart!=='undefined'){const tick=light?'#667085':'#CBD5E1',grid=light?'#E5E9EF':'rgba(203,213,225,.16)';[trendChart,analyticsChart].filter(Boolean).forEach(chart=>{for(const axis of Object.values(chart.options.scales||{})){axis.ticks={...(axis.ticks||{}),color:tick};axis.grid={...(axis.grid||{}),color:grid}}chart.update('none')})}try{localStorage.setItem(THEME_KEY,light?'light':'dark')}catch{}}$('#themeToggle').addEventListener('click',()=>setAdminTheme($('#adminView').classList.contains('theme-light')?'dark':'light'));try{setAdminTheme(localStorage.getItem(THEME_KEY)==='light'?'light':'dark')}catch{setAdminTheme('dark')}
$('#profileBtn').addEventListener('click',()=>toast('Anda masuk sebagai Administrator.'));
$('#logoutBtn').addEventListener('click',async()=>{try{await api('/api/auth/logout',{method:'POST'})}catch{}csrf='';$('#adminView').classList.add('hidden');$('#publicView').classList.remove('hidden');window.scrollTo(0,0);toast('Anda telah logout.')});
const adminSidebar=$('#adminSidebar'), sidebarToggle=$('#sidebarToggle'), sidebarBackdrop=$('#sidebarBackdrop');
const mobileSidebar=()=>window.matchMedia('(max-width: 768px)').matches;
function closeMobileSidebar(){adminSidebar.classList.remove('mobile-open');sidebarBackdrop.classList.remove('visible');sidebarToggle.setAttribute('aria-expanded','false');sidebarToggle.setAttribute('aria-label','Buka menu');document.body.classList.remove('sidebar-open')}
function toggleSidebar(){if(mobileSidebar()){const opening=!adminSidebar.classList.contains('mobile-open');adminSidebar.classList.toggle('mobile-open',opening);sidebarBackdrop.classList.toggle('visible',opening);sidebarToggle.setAttribute('aria-expanded',String(opening));sidebarToggle.setAttribute('aria-label',opening?'Tutup menu':'Buka menu');document.body.classList.toggle('sidebar-open',opening)}else{const collapsed=adminSidebar.classList.toggle('collapsed');if(collapsed){$('#membershipSub').classList.add('hidden');$('#membershipToggle').setAttribute('aria-expanded','false')}sidebarToggle.setAttribute('aria-expanded',String(!collapsed))}}
sidebarToggle.addEventListener('click',toggleSidebar);
$('#sidebarClose').addEventListener('click',closeMobileSidebar);
sidebarBackdrop.addEventListener('click',closeMobileSidebar);
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMobileSidebar()});
window.addEventListener('resize',()=>{if(!mobileSidebar())closeMobileSidebar()});
$('#membershipToggle').addEventListener('click',()=>{if(adminSidebar.classList.contains('collapsed')&&!mobileSidebar())return;const submenu=$('#membershipSub');submenu.classList.toggle('hidden');$('#membershipToggle').setAttribute('aria-expanded',String(!submenu.classList.contains('hidden')))});
// Tooltips keep icon-only desktop navigation understandable while collapsed.
$$('.side-link').forEach(link=>{const label=link.querySelector('.side-text')?.textContent?.trim()||link.textContent.trim();link.title=label});
$$('.side-submenu button').forEach(link=>link.title=link.textContent.trim());
function navigate(page){const titles={dashboard:['Dashboard','Selamat datang di panel admin Power Gym & Fitness!'],members:['Data Member','Kelola dan cari data membership anggota.'],'member-form':['Tambah Member','Daftarkan member baru ke dalam sistem.'],renewals:['Perpanjangan','Perpanjang masa aktif membership.'],analytics:['Analytics','Analisis pertumbuhan dan distribusi membership.'],settings:['Pengaturan','Konfigurasi informasi dasar sistem.']};$$('.admin-page').forEach(x=>x.classList.add('hidden'));$(`#page-${page}`).classList.remove('hidden');$('#pageTitle').textContent=titles[page][0];$('#pageSubtitle').textContent=titles[page][1];$$('.side-link[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===page));closeMobileSidebar();if(page==='dashboard')loadDashboard();if(page==='members')loadMembers();if(page==='renewals')loadRenewals();if(page==='analytics')loadAnalytics();if(page==='settings')loadSettings()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(!b)return;const page=b.dataset.page;if(page==='member-form')resetMemberForm();navigate(page)});

// Dashboard data and charts
function makeLineChart(canvasId,labels,values){if(typeof Chart==='undefined')return null;const ctx=$(canvasId).getContext('2d');const gradient=ctx.createLinearGradient(0,0,0,240);gradient.addColorStop(0,'rgba(227,41,50,.28)');gradient.addColorStop(1,'rgba(227,41,50,0)');return new Chart(ctx,{type:'line',data:{labels,datasets:[{label:'Member',data:values,borderColor:'#e32932',backgroundColor:gradient,fill:true,tension:.35,pointRadius:values.length>50?0:3,pointHoverRadius:5,pointBackgroundColor:'#e32932',borderWidth:2}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{backgroundColor:'#c91f2a',titleColor:'#fff',bodyColor:'#fff',displayColors:false,callbacks:{label:c=>` ${c.parsed.y} Member`}}},scales:{x:{grid:{display:false},ticks:{color:$('#adminView').classList.contains('theme-light')?'#667085':'#CBD5E1',maxTicksLimit:7,font:{size:9}}},y:{beginAtZero:true,grid:{color:$('#adminView').classList.contains('theme-light')?'#E5E9EF':'rgba(203,213,225,.16)'},ticks:{precision:0,color:$('#adminView').classList.contains('theme-light')?'#667085':'#CBD5E1',font:{size:9}}}}}})}
async function loadDashboard(){try{const [a,m]=await Promise.all([api('/api/analytics/summary?period='+($('#trendPeriod')?.value||'30')),api('/api/members')]);$('#kpiToday').textContent=a.today;$('#kpiWeek').textContent=a.week;$('#kpiMonth').textContent=a.month;$('#kpiTotal').textContent=a.total;$('#donutTotal').textContent=a.total;renderRecent(m.items.slice(0,6));renderPackageChart(a);if(trendChart)trendChart.destroy();trendChart=makeLineChart('#trendChart',a.trend.map(x=>x.label||x.date.slice(5)),a.trend.map(x=>x.count))}catch(e){toast(e.message)}}
function renderPackageChart(a){const colors=['#e32932','#17171b','#bfc0c5'];if(typeof Chart!=='undefined'){if(packageChart)packageChart.destroy();packageChart=new Chart($('#packageChart'),{type:'doughnut',data:{labels:a.distribution.map(x=>x.name),datasets:[{data:a.distribution.map(x=>x.count),backgroundColor:colors,borderWidth:0,hoverOffset:5}]},options:{responsive:true,maintainAspectRatio:false,cutout:'76%',plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>`${c.label}: ${c.raw} member`}}}}})}$('#packageLegend').innerHTML=a.distribution.map((x,i)=>`<div class="legend-item"><i style="background:${colors[i]}"></i><span>${escapeHtml(x.name)}</span><b>${x.count} · ${x.percentage}%</b></div>`).join('')}
function statusBadge(s){const labels={active:'Aktif',ending:'Akan Habis',expired:'Expired'};return `<span class="status-badge ${s}">● ${labels[s]||s}</span>`}
function renderRecent(items){$('#recentRows').innerHTML=items.length?items.map((m,i)=>`<tr><td>${i+1}</td><td><strong>${escapeHtml(m.name)}</strong></td><td>${escapeHtml(m.id)}</td><td>${escapeHtml(m.packageName)}</td><td>${money(m.price)}</td><td>${dateFmt(m.registeredAt)}</td><td>${statusBadge(m.status)}</td></tr>`).join(''):'<tr><td colspan="7">Belum ada data member.</td></tr>'}
$('#trendPeriod').addEventListener('change',loadDashboard);

// Member list, search and filters
async function loadMembers(){const params=new URLSearchParams({search:$('#memberSearch').value,status:$('#statusFilter').value,type:$('#typeFilter').value});try{const r=await api('/api/members?'+params);cachedMembers=r.items;$('#memberRows').innerHTML=r.items.map((m,i)=>`<tr><td>${i+1}</td><td><strong>${escapeHtml(m.name)}</strong></td><td>${escapeHtml(m.id)}</td><td>${escapeHtml(m.packageName)}</td><td>${money(m.price)}</td><td>${dateFmt(m.endDate)}</td><td>${statusBadge(m.status)}</td><td><div class="member-actions"><button data-action="detail" data-id="${m.id}">Detail</button><button data-action="edit" data-id="${m.id}">Edit</button><button data-action="renew30" data-id="${m.id}">+30d</button><button data-action="delete" data-id="${m.id}">Hapus</button></div></td></tr>`).join('');$('#memberEmpty').classList.toggle('hidden',r.items.length>0)}catch(e){toast(e.message)}}
let searchTimer;['memberSearch','statusFilter','typeFilter'].forEach(id=>$('#'+id).addEventListener(id==='memberSearch'?'input':'change',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(loadMembers,180)}));
$('#memberRows').addEventListener('click',async e=>{const b=e.target.closest('button[data-action]');if(!b)return;const id=b.dataset.id;const m=cachedMembers.find(x=>x.id===id);if(!m)return;switch(b.dataset.action){case'detail':alert(`Nama: ${m.name}\nID: ${m.id}\nPaket: ${m.packageName}\nBiaya: ${money(m.price)}\nDaftar: ${dateFmt(m.registeredAt)}\nBerakhir: ${dateFmt(m.endDate)}\nStatus: ${m.status}\nCatatan: ${m.notes||'-'}`);break;case'edit':fillMemberForm(m);navigate('member-form');break;case'renew30':await renewMember(id,30);break;case'delete':if(confirm(`Hapus data member ${m.name} (${m.id})? Tindakan ini tidak dapat dibatalkan.`)){try{await api('/api/members/'+encodeURIComponent(id),{method:'DELETE'});toast('Member berhasil dihapus.');loadMembers()}catch(err){toast(err.message)}}break;}});
async function renewMember(id,days){if(!confirm(`Perpanjang membership ${id} selama ${days} hari?`))return;try{await api(`/api/members/${encodeURIComponent(id)}/renew`,{method:'POST',body:JSON.stringify({days})});toast(`Membership berhasil diperpanjang +${days} hari.`);loadMembers();loadRenewals()}catch(e){toast(e.message)}}

// Add/edit member form with automatic end date based on package
function resetMemberForm(){const f=$('#memberForm');f.reset();$('#editMemberId').value='';$('#memberFormTitle').innerHTML='Tambah <em>Member</em>';$('#memberStart').value=new Date().toISOString().slice(0,10);$('#memberPackage').value='monthly';updateEndDate();$('#memberFormError').textContent=''}
function updateEndDate(){const pkg=$('#memberPackage').value;const days=pkg==='monthly'?30:1;const start=$('#memberStart').value||new Date().toISOString().slice(0,10);const d=new Date(`${start}T12:00:00`);d.setDate(d.getDate()+days-1);$('#memberEnd').value=d.toISOString().slice(0,10);const price=currentPackages.find(p=>p.id===pkg)?.price??(pkg==='monthly'?150000:pkg==='daily-treadmill'?25000:15000);$('#packageHint').textContent=`Biaya: ${money(price)} · Masa aktif: ${days} hari.`}
$('#memberPackage').addEventListener('change',updateEndDate);$('#memberStart').addEventListener('change',updateEndDate);
function fillMemberForm(m){$('#editMemberId').value=m.id;$('#memberFormTitle').innerHTML='Edit <em>Member</em>';$('#memberName').value=m.name;$('#memberGender').value=m.gender||'Tidak disebutkan';$('#memberPackage').value=m.packageId;$('#memberStart').value=m.startDate;$('#memberEnd').value=m.endDate;$('#memberNotes').value=m.notes||'';$('#memberFormError').textContent='';}
$('#memberForm').addEventListener('submit',async e=>{e.preventDefault();$('#memberFormError').textContent='';const id=$('#editMemberId').value;const payload={name:$('#memberName').value.trim(),gender:$('#memberGender').value,packageId:$('#memberPackage').value,startDate:$('#memberStart').value,endDate:$('#memberEnd').value,notes:$('#memberNotes').value};if(!payload.name){$('#memberFormError').textContent='Nama lengkap wajib diisi.';return}if(!payload.startDate||!payload.endDate||payload.endDate<payload.startDate){$('#memberFormError').textContent='Periksa tanggal daftar dan tanggal berakhir.';return}try{const r=await api(id?`/api/members/${encodeURIComponent(id)}`:'/api/members',{method:id?'PUT':'POST',body:JSON.stringify(payload)});toast(id?'Data member berhasil diperbarui.':`Member berhasil ditambahkan: ${r.id}`);navigate('members')}catch(err){$('#memberFormError').textContent=err.message}});

// Renewal page
async function loadRenewals(){try{const r=await api('/api/members');const q=($('#renewSearch').value||'').toLowerCase();const rows=r.items.filter(m=>m.name.toLowerCase().includes(q)||m.id.toLowerCase().includes(q));$('#renewRows').innerHTML=rows.map(m=>`<tr><td><strong>${escapeHtml(m.name)}</strong></td><td>${escapeHtml(m.id)}</td><td>${escapeHtml(m.packageName)}</td><td>${dateFmt(m.endDate)}</td><td>${statusBadge(m.status)}</td><td><div class="member-actions"><button data-renew="1" data-id="${m.id}" data-days="1">+1 Hari</button><button data-renew="1" data-id="${m.id}" data-days="30">+30 Hari</button></div></td></tr>`).join('')}catch(e){toast(e.message)}}
$('#renewSearch').addEventListener('input',loadRenewals);$('#renewRows').addEventListener('click',e=>{const b=e.target.closest('[data-renew]');if(b)renewMember(b.dataset.id,Number(b.dataset.days))});

// Analytics page
async function loadAnalytics(){try{const period=$('#analyticsPeriod').value;const params=new URLSearchParams({period});if(period==='custom'){const from=$('#analyticsFrom').value,to=$('#analyticsTo').value;if(!from||!to||from>to){toast('Pilih tanggal awal dan akhir yang valid.');return}params.set('from',from);params.set('to',to)}const a=await api('/api/analytics/summary?'+params);$('#anaActive').textContent=a.active;$('#anaEnding').textContent=a.ending;$('#anaExpired').textContent=a.expired;$('#anaTotal').textContent=a.total;if(analyticsChart)analyticsChart.destroy();analyticsChart=makeLineChart('#analyticsChart',a.trend.map(x=>x.label||x.date),a.trend.map(x=>x.count))}catch(e){toast(e.message)}}
$('#analyticsPeriod').addEventListener('change',()=>{const custom=$('#analyticsPeriod').value==='custom';$('#analyticsCustomRange').classList.toggle('hidden',!custom);if(!custom)loadAnalytics()});$('#applyAnalyticsRange').addEventListener('click',loadAnalytics);
$('#exportMembersCsv').addEventListener('click',()=>{const period=$('#analyticsPeriod').value;const params=new URLSearchParams();if(period==='custom'){const from=$('#analyticsFrom').value,to=$('#analyticsTo').value;if(!from||!to||from>to){toast('Pilih tanggal awal dan akhir yang valid sebelum mengunduh laporan.');return}params.set('from',from);params.set('to',to)}else params.set('period',period);window.location.href='/api/reports/members.csv?'+params.toString()});
async function loadSettings(){try{const [s,g]=await Promise.all([api('/api/settings'),api('/api/photos')]);$('#settingWhatsapp').value=s.whatsapp||'0822203488804';$('#settingMorningStart').value=s.morningStart||'07:00';$('#settingMorningEnd').value=s.morningEnd||'11:00';$('#settingEveningStart').value=s.eveningStart||'15:00';$('#settingEveningEnd').value=s.eveningEnd||'21:00';const prices=s.prices||{};$('#priceMonthly').value=prices.monthlyWithTreadmill??150000;$('#priceDailyTreadmill').value=prices.dailyWithTreadmill??25000;$('#priceDailyNoTreadmill').value=prices.dailyNoTreadmill??15000;renderAdminPhotos(g.items)}catch(e){toast(e.message)}}
$('#settingsForm').addEventListener('submit',async e=>{e.preventDefault();try{const s=await api('/api/settings',{method:'PUT',body:JSON.stringify({adminPassword:$('#settingAdminPassword').value,whatsapp:$('#settingWhatsapp').value,morningStart:$('#settingMorningStart').value,morningEnd:$('#settingMorningEnd').value,eveningStart:$('#settingEveningStart').value,eveningEnd:$('#settingEveningEnd').value,prices:{monthlyWithTreadmill:Number($('#priceMonthly').value),dailyWithTreadmill:Number($('#priceDailyTreadmill').value),dailyNoTreadmill:Number($('#priceDailyNoTreadmill').value)}})});applyPublicSettings(s);applyPublicPackages(s.packages||[]);$('#settingsMessage').textContent=s.passwordUpdated?'Pengaturan dan password admin berhasil diperbarui.':'Pengaturan berhasil disimpan.';$('#settingAdminPassword').value='';toast(s.passwordUpdated?'Pengaturan tersimpan. Password admin berhasil diperbarui.':'Jam operasional, kontak, dan harga berhasil diperbarui.')}catch(err){$('#settingsMessage').textContent=err.message}});
function renderAdminPhotos(items){$('#adminPhotoGrid').innerHTML=items.map(p=>`<article class="admin-photo-card"><img src="${escapeHtml(p.src)}" alt="${escapeHtml(p.title)}"><div class="admin-photo-info"><b>${escapeHtml(p.title)}</b><span>${escapeHtml(({area:'Fasilitas Utama',weights:'Area Beban',cardio:'Cardio & Treadmill',gallery:'Galeri'})[p.category]||p.category)}${p.featured?` · Foto utama ${p.featured==='hero'?'Hero':'About'}`:''}</span><p>${escapeHtml(p.description||'')}</p><div class="admin-photo-actions"><button data-photo-action="edit" data-id="${p.id}">Edit</button><button data-photo-action="hero" data-id="${p.id}">Foto Hero</button><button data-photo-action="about" data-id="${p.id}">Foto About</button><button class="danger" data-photo-action="delete" data-id="${p.id}">Hapus</button></div></div></article>`).join('')||'<p class="empty-state">Belum ada foto. Tambahkan foto fasilitas pertama.</p>';}
async function refreshAdminPhotos(){const r=await api('/api/photos');renderAdminPhotos(r.items);await loadPublicPhotos()}
function resetPhotoForm(){ $('#photoForm').reset();$('#photoEditId').value='';$('#savePhotoBtn').textContent='＋ Simpan Foto';$('#cancelPhotoEdit').classList.add('hidden'); }
$('#cancelPhotoEdit').addEventListener('click',resetPhotoForm);
$('#toggleAdminPassword').addEventListener('click',()=>{const input=$('#settingAdminPassword');const visible=input.type==='password';input.type=visible?'text':'password';$('#toggleAdminPassword .eye-open').classList.toggle('hidden',visible);$('#toggleAdminPassword .eye-closed').classList.toggle('hidden',!visible);$('#toggleAdminPassword').setAttribute('aria-label',visible?'Sembunyikan password':'Tampilkan password');$('#toggleAdminPassword').title=visible?'Sembunyikan password':'Tampilkan password'});
$('#photoForm').addEventListener('submit',async e=>{e.preventDefault();const id=$('#photoEditId').value;const file=$('#photoFile').files[0];const payload={title:$('#photoTitle').value.trim(),category:$('#photoCategory').value,description:$('#photoDescription').value,src:$('#photoUrl').value.trim()};if(file){if(!/^image\/(png|jpeg|webp)$/.test(file.type)){toast('Pilih file PNG, JPG, atau WEBP.');return}if(file.size>5*1024*1024){toast('Ukuran file maksimal 5 MB.');return}payload.dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)})}try{await api(id?`/api/photos/${encodeURIComponent(id)}`:'/api/photos',{method:id?'PUT':'POST',body:JSON.stringify(payload)});toast(id?'Foto berhasil diperbarui.':'Foto berhasil ditambahkan.');$('#photoFormMessage').textContent='Tersimpan dan ditampilkan pada website.';resetPhotoForm();await refreshAdminPhotos()}catch(err){$('#photoFormMessage').textContent=err.message;toast(err.message)}});
$('#adminPhotoGrid').addEventListener('click',async e=>{const b=e.target.closest('button[data-photo-action]');if(!b)return;const id=b.dataset.id;try{const r=await api('/api/photos');const photo=r.items.find(x=>x.id===id);if(!photo)return;if(b.dataset.photoAction==='edit'){ $('#photoEditId').value=id;$('#photoTitle').value=photo.title;$('#photoCategory').value=photo.category;$('#photoDescription').value=photo.description||'';$('#photoUrl').value=photo.src.startsWith('http')?photo.src:'';$('#photoFile').value='';$('#savePhotoBtn').textContent='Simpan Perubahan';$('#cancelPhotoEdit').classList.remove('hidden');$('#photoTitle').focus();return;}if(b.dataset.photoAction==='delete'){if(!confirm(`Hapus foto "${photo.title}" dari website?`))return;await api(`/api/photos/${encodeURIComponent(id)}`,{method:'DELETE'});toast('Foto berhasil dihapus.')}else{await api(`/api/photos/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify({featured:b.dataset.photoAction})});toast(`Foto ${b.dataset.photoAction==='hero'?'Hero':'About'} diperbarui.`)}await refreshAdminPhotos()}catch(err){toast(err.message)}});
// Recover an existing authenticated admin session on page reload
(async()=>{try{const me=await api('/api/me');csrf=me.csrf;enterAdmin()}catch{/* public landing page remains available */}})();


// ===== Equipment Gallery: independent dataset, filters and detail lightbox =====
(async function initEquipmentGallery(){
  const grid=$('#equipmentGrid');
  if(!grid)return;
  const filterBar=$('#equipmentFilters');
  const searchInput=$('#equipmentSearch');
  const results=$('#equipmentResults');
  const modal=$('#equipmentLightbox');
  let equipment=[];
  let visible=[];
  let activeCategory='all';
  let activeIndex=0;
  const categoryNames=['Chest','Back','Legs','Shoulders & Arms','Core & Abs','Full Body & Free Weights','Cardio'];
  const esc=s=>escapeHtml(s);
  function updateFilterCounts(){
    const counts=Object.fromEntries(categoryNames.map(name=>[name,equipment.filter(item=>item.category===name).length]));
    filterBar.innerHTML=`<button class="${activeCategory==='all'?'selected':''}" type="button" data-category="all">All (${equipment.length})</button>`+
      categoryNames.map(name=>`<button class="${activeCategory===name?'selected':''}" type="button" data-category="${esc(name)}">${esc(name)} (${counts[name]||0})</button>`).join('');
  }
  function render(){
    const term=(searchInput.value||'').trim().toLocaleLowerCase('id-ID');
    visible=equipment.filter(item=>(activeCategory==='all'||item.category===activeCategory)&&
      (!term||item.name.toLocaleLowerCase('id-ID').includes(term)||item.description.toLocaleLowerCase('id-ID').includes(term)));
    results.textContent=`Menampilkan ${visible.length} dari ${equipment.length} peralatan`;
    grid.innerHTML=visible.length?visible.map((item,index)=>`<article class="equipment-card" role="button" tabindex="0" data-index="${index}" aria-label="Lihat detail ${esc(item.name)}">
      <div class="equipment-card-image"><img src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy" decoding="async"></div>
      <div class="equipment-card-body"><span class="equipment-category">${esc(item.category)}</span><h3>${esc(item.name)}</h3><p>${esc(item.description)}</p></div>
    </article>`).join(''):'<div class="equipment-empty">Alat tidak ditemukan. Coba kata kunci atau kategori lain.</div>';
  }
  function showDetail(index){
    if(!visible.length)return;
    activeIndex=(index+visible.length)%visible.length;
    const item=visible[activeIndex];
    $('#equipmentModalImage').src=item.image;
    $('#equipmentModalImage').alt=item.name;
    $('#equipmentModalCategory').textContent=item.category;
    $('#equipmentModalTitle').textContent=item.name;
    $('#equipmentModalDescription').textContent=item.description;
    $('#equipmentModalCount').textContent=`${item.id.toUpperCase()} · ${activeIndex+1} / ${visible.length}`;
    modal.classList.remove('hidden');
    document.body.classList.add('equipment-modal-open');
    $('#equipmentModalClose').focus();
  }
  function closeDetail(){
    modal.classList.add('hidden');
    document.body.classList.remove('equipment-modal-open');
  }
  try{
    const response=await fetch('/assets/data/equipment.json',{cache:'no-cache'});
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    equipment=await response.json();
    if(!Array.isArray(equipment)||equipment.length!==40)throw new Error('Data galeri tidak berisi tepat 40 item.');
    updateFilterCounts();
    render();
  }catch(error){
    console.error('Gagal memuat Equipment Gallery:',error);
    results.textContent='Galeri peralatan belum dapat dimuat. Silakan muat ulang halaman.';
    grid.innerHTML='<div class="equipment-empty">Data peralatan tidak dapat dimuat saat ini.</div>';
    return;
  }
  filterBar.addEventListener('click',event=>{
    const button=event.target.closest('button[data-category]');
    if(!button)return;
    activeCategory=button.dataset.category;
    updateFilterCounts();
    render();
  });
  searchInput.addEventListener('input',render);
  grid.addEventListener('click',event=>{
    const card=event.target.closest('.equipment-card');
    if(card)showDetail(Number(card.dataset.index));
  });
  grid.addEventListener('keydown',event=>{
    if((event.key==='Enter'||event.key===' ')&&event.target.closest('.equipment-card')){
      event.preventDefault();showDetail(Number(event.target.closest('.equipment-card').dataset.index));
    }
  });
  $('#equipmentModalClose').addEventListener('click',closeDetail);
  $('#equipmentModalPrev').addEventListener('click',()=>showDetail(activeIndex-1));
  $('#equipmentModalNext').addEventListener('click',()=>showDetail(activeIndex+1));
  modal.addEventListener('click',event=>{if(event.target===modal)closeDetail()});
  window.addEventListener('keydown',event=>{
    if(modal.classList.contains('hidden'))return;
    if(event.key==='Escape'){event.preventDefault();closeDetail()}
    if(event.key==='ArrowLeft'){event.preventDefault();showDetail(activeIndex-1)}
    if(event.key==='ArrowRight'){event.preventDefault();showDetail(activeIndex+1)}
  });
})();
