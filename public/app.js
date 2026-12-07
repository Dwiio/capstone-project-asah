'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const money = n => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(n||0));
const dateFmt = d => d ? new Date(`${d}T12:00:00`).toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'}) : '—';
const escapeHtml = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const photos = [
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
  const stage=$('#sliderStage');
  if(!sliderCards.length){
    stage.innerHTML=photos.map((p,i)=>`<button type="button" class="slide-card" data-photo="${i}" aria-label="Lihat ${escapeHtml(p.title)}">
      <img loading="lazy" src="${p.src}" alt="${escapeHtml(p.title)}">
      <span class="slide-overlay"><small></small><span class="slide-icon" aria-hidden="true">${p.category==='cardio'?'↗':p.category==='weights'?'✦':'⌂'}</span><b>${escapeHtml(p.title)}</b><span class="slide-description">${escapeHtml(p.desc)}</span><em><span class="slide-current">${String(i+1).padStart(2,'0')}</span> <i>/ 12</i></em></span>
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
  $('#slideCount').innerHTML=`${String(slideIndex+1).padStart(2,'0')} <i>/ 12</i>`;
  $('#sliderProgress').style.width=`${(slideIndex+1)/photos.length*100}%`;
  $('#sliderProgress').setAttribute('aria-valuenow',String(slideIndex+1));
}
function moveSlide(direction){slideIndex=(slideIndex+direction+photos.length)%photos.length;renderSlider();}
function moveToSlide(index){slideIndex=(index+photos.length)%photos.length;renderSlider();}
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
  const lightboxOpen=!$('#lightbox').classList.contains('hidden');
  if(lightboxOpen){if(e.key==='Escape'){showModal('#lightbox',false);resumeSlider()}if(e.key==='ArrowLeft')openLightbox(lightboxIndex-1);if(e.key==='ArrowRight')openLightbox(lightboxIndex+1);return;}
  if(e.key==='ArrowLeft')moveSlide(-1);if(e.key==='ArrowRight')moveSlide(1);
});
startSliderAutoPlay();
function renderGallery(filter='all'){$('#galleryGrid').innerHTML=photos.filter(p=>filter==='all'||p.category===filter).map(p=>{const idx=photos.indexOf(p);return `<figure class="gallery-tile" data-index="${idx}" tabindex="0"><img loading="lazy" src="${p.src}" alt="${escapeHtml(p.title)}"><figcaption><small>POWER GYM FACILITIES</small><b>${escapeHtml(p.title)}</b></figcaption></figure>`}).join('');$$('.gallery-tile').forEach(el=>{el.addEventListener('click',()=>openLightbox(Number(el.dataset.index)));el.addEventListener('keydown',e=>{if(e.key==='Enter')openLightbox(Number(el.dataset.index))})})}
$('#galleryFilters').addEventListener('click',e=>{const b=e.target.closest('button[data-filter]');if(!b)return;$$('#galleryFilters button').forEach(x=>x.classList.toggle('selected',x===b));renderGallery(b.dataset.filter)});
function openLightbox(idx){pauseSlider();lightboxIndex=(idx+photos.length)%photos.length;const p=photos[lightboxIndex];$('#lightboxImage').src=p.src;$('#lightboxImage').alt=p.title;$('#lightboxTitle').textContent=p.title;$('#lightboxDesc').textContent=p.desc;showModal('#lightbox')}
$('#lightboxClose').addEventListener('click',()=>{showModal('#lightbox',false);resumeSlider()});$('#lightboxPrev').addEventListener('click',()=>openLightbox(lightboxIndex-1));$('#lightboxNext').addEventListener('click',()=>openLightbox(lightboxIndex+1));$('#lightbox').addEventListener('click',e=>{if(e.target===$('#lightbox')){showModal('#lightbox',false);resumeSlider()}});
renderSlider();renderGallery();
const aboutPhoto=$('#aboutPhoto');
if(aboutPhoto){aboutPhoto.addEventListener('click',()=>openLightbox(10));aboutPhoto.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openLightbox(10)}})}
(async()=>{try{const r=await api('/api/public/packages');const byId=Object.fromEntries(r.items.map(p=>[p.id,p]));const setPrice=(id,shortId,fullId,suffix)=>{const p=byId[id];if(!p)return;$(shortId).textContent=`${Math.round(p.price/1000)}K`;$(fullId).textContent=`${money(p.price)} / ${suffix}`};setPrice('daily-no-treadmill','#publicPriceDailyNo','#publicPriceDailyNoFull','kunjungan');setPrice('daily-treadmill','#publicPriceDailyYes','#publicPriceDailyYesFull','kunjungan');setPrice('monthly','#publicPriceMonthly','#publicPriceMonthlyFull','bulan')}catch{/* landing page keeps the published default price labels */}})();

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
$('#profileBtn').addEventListener('click',()=>toast('Anda masuk sebagai Administrator.'));
$('#logoutBtn').addEventListener('click',async()=>{try{await api('/api/auth/logout',{method:'POST'})}catch{}csrf='';$('#adminView').classList.add('hidden');$('#publicView').classList.remove('hidden');window.scrollTo(0,0);toast('Anda telah logout.')});
$('#sidebarToggle').addEventListener('click',()=>{if(innerWidth<=760)$('#adminSidebar').classList.toggle('mobile-open');else $('#adminSidebar').classList.toggle('collapsed')});
$('#membershipToggle').addEventListener('click',()=>$('#membershipSub').classList.toggle('hidden'));
function navigate(page){const titles={dashboard:['Dashboard','Selamat datang di panel admin Power Gym & Fitness!'],members:['Data Member','Kelola dan cari data membership anggota.'],'member-form':['Tambah Member','Daftarkan member baru ke dalam sistem.'],renewals:['Perpanjangan','Perpanjang masa aktif membership.'],analytics:['Analytics','Analisis pertumbuhan dan distribusi membership.'],settings:['Pengaturan','Konfigurasi informasi dasar sistem.']};$$('.admin-page').forEach(x=>x.classList.add('hidden'));$(`#page-${page}`).classList.remove('hidden');$('#pageTitle').textContent=titles[page][0];$('#pageSubtitle').textContent=titles[page][1];$$('.side-link[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===page));$('#adminSidebar').classList.remove('mobile-open');if(page==='dashboard')loadDashboard();if(page==='members')loadMembers();if(page==='renewals')loadRenewals();if(page==='analytics')loadAnalytics();if(page==='settings')loadSettings()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(!b)return;const page=b.dataset.page;if(page==='member-form')resetMemberForm();navigate(page)});

// Dashboard data and charts
function makeLineChart(canvasId,labels,values){if(typeof Chart==='undefined')return null;const ctx=$(canvasId).getContext('2d');const gradient=ctx.createLinearGradient(0,0,0,240);gradient.addColorStop(0,'rgba(227,41,50,.28)');gradient.addColorStop(1,'rgba(227,41,50,0)');return new Chart(ctx,{type:'line',data:{labels,datasets:[{label:'Member',data:values,borderColor:'#e32932',backgroundColor:gradient,fill:true,tension:.35,pointRadius:values.length>50?0:3,pointHoverRadius:5,pointBackgroundColor:'#e32932',borderWidth:2}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{backgroundColor:'#c91f2a',titleColor:'#fff',bodyColor:'#fff',displayColors:false,callbacks:{label:c=>` ${c.parsed.y} Member`}}},scales:{x:{grid:{display:false},ticks:{color:'#aaa',maxTicksLimit:7,font:{size:9}}},y:{beginAtZero:true,grid:{color:'#f0f0f2'},ticks:{precision:0,color:'#aaa',font:{size:9}}}}}})}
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
function updateEndDate(){const pkg=$('#memberPackage').value;const days=pkg==='monthly'?30:1;const start=$('#memberStart').value||new Date().toISOString().slice(0,10);const d=new Date(`${start}T12:00:00`);d.setDate(d.getDate()+days-1);$('#memberEnd').value=d.toISOString().slice(0,10);$('#packageHint').textContent=`Biaya: ${money(pkg==='monthly'?150000:pkg==='daily-treadmill'?25000:15000)} · Masa aktif: ${days} hari.`}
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
async function loadSettings(){try{const [s,p]=await Promise.all([api('/api/settings'),api('/api/public/packages')]);$('#settingGymName').value=s.gymName;$('#settingWhatsapp').value=s.whatsapp;const byId=Object.fromEntries(p.items.map(x=>[x.id,x]));$('#priceMonthly').value=byId.monthly.price;$('#priceDailyTreadmill').value=byId['daily-treadmill'].price;$('#priceDailyNoTreadmill').value=byId['daily-no-treadmill'].price}catch(e){toast(e.message)}}
$('#settingsForm').addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/settings',{method:'PUT',body:JSON.stringify({gymName:$('#settingGymName').value,whatsapp:$('#settingWhatsapp').value})});for(const [id,price] of [['monthly',$('#priceMonthly').value],['daily-treadmill',$('#priceDailyTreadmill').value],['daily-no-treadmill',$('#priceDailyNoTreadmill').value]])await api('/api/packages/'+id,{method:'PUT',body:JSON.stringify({price:Number(price)})});$('#settingsMessage').textContent='Pengaturan berhasil disimpan.';toast('Pengaturan berhasil diperbarui.')}catch(err){$('#settingsMessage').textContent=err.message}});

// Recover an existing authenticated admin session on page reload
(async()=>{try{const me=await api('/api/me');csrf=me.csrf;enterAdmin()}catch{/* public landing page remains available */}})();
