'use strict';
const $=(s,r=document)=>r.querySelector(s);
const N=v=>'<span class="num">'+v+'</span>';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const DAYS=['السبت','الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'];
const DS=['سبت','أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة'];
const dayIdx=d=>(d.getDay()+1)%7; // Sat=0
const ymd=d=>{d=d||new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const ic={
 home:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
 ex:'<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>',
 cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>',
 steps:'<path d="M8 4c2 0 3 2 3 4s-1 3-3 3-3-1-3-3 1-4 3-4zM16 12c2 0 3 2 3 4s-1 4-3 4-3-1-3-3 1-5 3-5z"/>',
 prog:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
 more:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'};
const svg=k=>'<svg viewBox="0 0 24 24">'+ic[k]+'</svg>';

/* ---------- storage (IndexedDB) ---------- */
let db;
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('balancefit-web',1);
 r.onupgradeneeded=()=>{r.result.createObjectStore('kv');r.result.createObjectStore('photos',{keyPath:'id'})};
 r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)})}
const tx=(st,m)=>db.transaction(st,m).objectStore(st);
const rq=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const kvGet=k=>db?rq(tx('kv','readonly').get(k)):Promise.resolve(null);
const kvSet=(k,v)=>db?rq(tx('kv','readwrite').put(v,k)):Promise.resolve();
const phAll=()=>db?rq(tx('photos','readonly').getAll()):Promise.resolve([]);
const phPut=p=>rq(tx('photos','readwrite').put(p));
const phDel=id=>rq(tx('photos','readwrite').delete(id));
let S; // state
const blank=()=>({v:1,profile:null,theme:'dark',plan:{},sessions:[],body:[],steps:{},prs:{},sets:{goal:8000,calib:1}});
const save=()=>kvSet('state',S);
let LIB=[],LIBMAP={};

/* ---------- helpers ---------- */
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2200)}
function applyTheme(){document.documentElement.classList.toggle('light',S.theme==='light');
 $('meta[name=theme-color]').content=S.theme==='light'?'#F3F7F4':'#0A0D0C'}
const kg=()=>(S.profile&&+S.profile.weight)||70;
const stepKcal=n=>Math.round(n*0.04*kg()/70);
const stepKm=n=>{const h=(S.profile&&+S.profile.height)||170;return (n*h*0.415/100000).toFixed(2)};
function ring(p,txt){p=Math.max(0,Math.min(1,p));const c=2*Math.PI*40;
 return `<div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="var(--s2)" stroke-width="10"/><circle cx="50" cy="50" r="40" fill="none" stroke="var(--g)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-p)}"/></svg><div class="c">${txt}</div></div>`}
function sheet(html){const s=document.createElement('div');s.className='sheet';s.innerHTML='<div>'+html+'</div>';
 s.addEventListener('click',e=>{if(e.target===s)s.remove()});document.body.appendChild(s);return s}
const imgSrc=(e,k)=>`ex/${e[0]}_${k}.webp`;
const todaySteps=()=>(S.steps[ymd()]||{auto:0,manual:0});
const totalSteps=d=>{const x=S.steps[d];return x?x.auto+x.manual:0};

/* ---------- views ---------- */
const V={};
function nav(cur){return `<div class="tabs"><div>${[['home','الرئيسية','home'],['lib','التمارين','ex'],['plan','الجدول','cal'],['steps','الخطوات','steps'],['prog','التقدم','prog'],['more','المزيد','more']]
 .map(t=>`<a href="#/${t[0]}" class="${cur===t[0]?'on':''}">${svg(t[2])}<span>${t[1]}</span></a>`).join('')}</div></div>`}
function page(cur,h){$('#app').innerHTML=h+nav(cur);}

V.onboard=()=>{
 $('#app').innerHTML=`<div style="padding-top:30px;text-align:center"><img src="icon-192.png" width="84" height="84" style="border-radius:20px"><h1 style="margin-top:12px">BALANCE FIT</h1><p class="sub">تمارينك وتقدمك في مكان واحد</p></div>
 <div class="card" style="margin-top:22px"><label>اسمك</label><input type="text" id="n" placeholder="الاسم">
 <div class="grid2"><div><label>الوزن (كجم)</label><input type="number" id="w" inputmode="decimal" value="70"></div><div><label>الطول (سم)</label><input type="number" id="h" inputmode="decimal" value="170"></div></div>
 <label>هدف الخطوات اليومي</label><input type="number" id="g" inputmode="numeric" value="8000"></div>
 <div class="note">كل بياناتك بتتحفظ على جهازك فقط. مفيش حساب ولا إرسال بيانات.</div>
 <button class="btn b" id="go">ابدأ</button>`;
 $('#go').onclick=async()=>{S.profile={name:$('#n').value.trim()||'بطل',weight:+$('#w').value||70,height:+$('#h').value||170};
  S.sets.goal=+$('#g').value||8000;S.body.push({d:ymd(),weight:S.profile.weight});await save();
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
  location.hash='#/home'}};

V.home=()=>{
 const t=new Date(),di=dayIdx(t),pl=S.plan[di]||[],st=totalSteps(ymd()),g=S.sets.goal;
 const done=S.sessions.some(s=>s.d===ymd());
 const wk=S.sessions.filter(s=>(t-new Date(s.d))/864e5<7).length;
 page('home',`<div class="row"><div><div class="sub">أهلاً</div><h1>${esc(S.profile.name)}</h1></div></div>
 <div class="hero" style="margin-top:14px"><div class="sub">${DAYS[di]}</div><h2>${pl.length?'تمرين اليوم: '+N(pl.length)+' تمارين':'يوم راحة'}</h2>
 <p class="sub">${done?'خلصت تمرين النهارده ✓':pl.length?'جاهز تبدأ؟':'ضيف تمارين من الجدول لو عايز.'}</p>
 <div style="margin-top:14px">${pl.length?`<a class="btn w" href="#/session">${done?'تمرين تاني':'ابدأ التمرين'}</a>`:`<a class="btn w" href="#/plan">افتح الجدول</a>`}</div></div>
 <div class="grid3"><div class="stat">${ring(st/g,N(st))}<span class="sub">خطوة</span></div>
 <div class="stat"><b>${N(stepKcal(st))}</b><span class="sub">سعرة من الخطوات</span></div>
 <div class="stat"><b>${N(wk)}</b><span class="sub">تمارين الأسبوع</span></div></div>
 ${done?'':''}<h2>آخر وزن</h2><div class="card row"><b style="font-size:22px">${N((S.body.slice(-1)[0]||{}).weight||'-')} كجم</b><span class="sp"></span><a class="btn s sm" href="#/body">القياسات</a></div>`)};

V.lib=(q)=>{
 q=q||{m:'',t:''};
 const ms=[...new Set(LIB.map(e=>e[3]))].filter(Boolean);
 const list=LIB.filter(e=>(!q.m||e[3]===q.m)&&(!q.t||(e[1]+' '+e[2]).toLowerCase().includes(q.t.toLowerCase()))).slice(0,60);
 page('lib',`<h1>التمارين</h1><p class="sub">${N(LIB.length)} تمرين</p>
 <input type="text" id="q" placeholder="ابحث بالعربي أو الإنجليزي" value="${esc(q.t)}" style="margin:10px 0">
 <div class="chips"><button class="chip ${q.m?'':'on'}" data-m="">الكل</button>${ms.map(m=>`<button class="chip ${q.m===m?'on':''}" data-m="${esc(m)}">${esc(m)}</button>`).join('')}</div>
 <div id="l">${list.map(e=>`<button class="ex" data-i="${esc(e[0])}"><img loading="lazy" src="${imgSrc(e,0)}" alt=""><div><div class="t">${esc(e[2]||e[1])}</div><div class="sub">${esc(e[1])}</div><div class="sub">${esc(e[3])} · ${esc(e[5])}</div></div></button>`).join('')||'<div class="empty">مفيش نتائج</div>'}</div>`);
 $('#q').oninput=e=>{clearTimeout(V._t);V._t=setTimeout(()=>{q.t=e.target.value;V.lib(q);const i=$('#q');i.focus();i.setSelectionRange(99,99)},250)};
 document.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{q.m=c.dataset.m;V.lib(q)});
 document.querySelectorAll('.ex').forEach(b=>b.onclick=()=>exSheet(LIBMAP[b.dataset.i]))};

function exSheet(e,addDay){
 const pr=S.prs[e[0]];
 const s=sheet(`<h2 style="margin-top:4px">${esc(e[2]||e[1])}</h2><p class="sub">${esc(e[1])}</p>
 <div class="grid2" style="margin:10px 0"><img class="big" src="${imgSrc(e,0)}" alt=""><img class="big" src="${imgSrc(e,1)}" alt=""></div>
 <div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:8px"><span class="chip">${esc(e[3])}</span>${e[4]?`<span class="chip">${esc(e[4])}</span>`:''}<span class="chip">${esc(e[5])}</span><span class="chip">${esc(e[7])}</span></div>
 ${pr?`<div class="note">أفضل أداء: ${N(pr.w+' كجم × '+pr.r)}</div>`:''}
 <div style="direction:ltr;text-align:left;font-size:14px;color:var(--lo);margin-bottom:12px">${esc(e[8])}</div>
 <label>أضف للجدول</label><div class="days" id="dd">${DS.map((d,i)=>`<button data-i="${i}">${d}</button>`).join('')}</div>`);
 s.querySelectorAll('#dd button').forEach(b=>b.onclick=async()=>{const i=b.dataset.i;S.plan[i]=S.plan[i]||[];
  if(!S.plan[i].includes(e[0]))S.plan[i].push(e[0]);await save();toast('اتضاف يوم '+DAYS[i])})}

let planDay=null;
V.plan=()=>{
 if(planDay===null)planDay=dayIdx(new Date());
 const pl=S.plan[planDay]||[];
 page('plan',`<h1>الجدول</h1><p class="sub">اختار اليوم وضيف التمارين</p>
 <div class="days" style="margin-top:12px">${DS.map((d,i)=>`<button data-i="${i}" class="${planDay==i?'on':''} ${(S.plan[i]||[]).length?'has':''}">${d}</button>`).join('')}</div>
 <h2>${DAYS[planDay]}</h2>
 ${pl.map((id,k)=>{const e=LIBMAP[id];return e?`<div class="ex"><img src="${imgSrc(e,0)}" alt=""><div class="t">${esc(e[2]||e[1])}</div><span class="sp"></span><button class="btn s sm" data-r="${k}">حذف</button></div>`:''}).join('')||'<div class="empty">اليوم فاضي</div>'}
 <a class="btn b" href="#/lib" style="margin-top:8px">+ من مكتبة التمارين</a>`);
 document.querySelectorAll('.days button').forEach(b=>b.onclick=()=>{planDay=+b.dataset.i;V.plan()});
 document.querySelectorAll('[data-r]').forEach(b=>b.onclick=async()=>{S.plan[planDay].splice(+b.dataset.r,1);await save();V.plan()})};

let sess=null;
V.session=()=>{
 const pl=S.plan[dayIdx(new Date())]||[];
 if(!pl.length){location.hash='#/plan';return}
 if(!sess)sess={d:ymd(),t0:Date.now(),ex:pl.map(id=>({id,sets:[{w:'',r:'',ok:false},{w:'',r:'',ok:false},{w:'',r:'',ok:false}]}))};
 page('home',`<div class="row"><h1>التمرين</h1><span class="sp"></span><button class="btn s sm" id="cx">إلغاء</button></div>
 ${sess.ex.map((x,i)=>{const e=LIBMAP[x.id];if(!e)return'';const pr=S.prs[x.id];
 return `<div class="card"><div class="row"><img src="${imgSrc(e,0)}" width="52" height="52" style="border-radius:10px;background:#fff"><div><b>${esc(e[2]||e[1])}</b>${pr?`<div class="sub">آخر أفضل: ${N(pr.w+'×'+pr.r)}</div>`:''}</div></div>
 <div style="margin-top:10px"><div class="set sub"><span>#</span><span>كجم</span><span>تكرار</span><span></span></div>
 ${x.sets.map((s,j)=>`<div class="set"><span class="num">${j+1}</span><input type="number" inputmode="decimal" data-a="${i}.${j}.w" value="${s.w}"><input type="number" inputmode="numeric" data-a="${i}.${j}.r" value="${s.r}"><button class="chk ${s.ok?'on':''}" data-c="${i}.${j}">✓</button></div>`).join('')}
 <button class="btn s sm" data-add="${i}">+ مجموعة</button></div></div>`}).join('')}
 <button class="btn b" id="fin">إنهاء وحفظ</button>`);
 document.querySelectorAll('[data-a]').forEach(inp=>inp.oninput=()=>{const[i,j,k]=inp.dataset.a.split('.');sess.ex[i].sets[j][k]=inp.value});
 document.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const[i,j]=b.dataset.c.split('.');const s=sess.ex[i].sets[j];s.ok=!s.ok;b.classList.toggle('on',s.ok)});
 document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{sess.ex[b.dataset.add].sets.push({w:'',r:'',ok:false});V.session()});
 $('#cx').onclick=()=>{if(confirm('إلغاء التمرين؟')){sess=null;location.hash='#/home'}};
 $('#fin').onclick=async()=>{const done=sess.ex.map(x=>({id:x.id,sets:x.sets.filter(s=>s.ok&&+s.r>0).map(s=>({w:+s.w||0,r:+s.r}))})).filter(x=>x.sets.length);
  if(!done.length){toast('علّم مجموعة واحدة على الأقل ✓');return}
  done.forEach(x=>x.sets.forEach(s=>{const p=S.prs[x.id];if(!p||s.w*(1+s.r/30)>p.w*(1+p.r/30))S.prs[x.id]={w:s.w,r:s.r}}));
  S.sessions.push({d:sess.d,min:Math.max(1,Math.round((Date.now()-sess.t0)/6e4)),ex:done});sess=null;await save();toast('اتحفظ التمرين');location.hash='#/prog'}};

/* ---- steps ---- */
const MO={on:false,last:0,lp:9.8,prev:0,up:false,wl:null,perm:'',cnt:0};
function motion(e){
 const a=e.accelerationIncludingGravity;if(!a)return;
 const m=Math.sqrt((a.x||0)**2+(a.y||0)**2+(a.z||0)**2);
 MO.lp=MO.lp*0.8+m*0.2; // smoothed
 const base=9.8, dev=MO.lp-base, now=Date.now();
 if(dev>1.0&&!MO.up&&now-MO.last>320){MO.up=true;MO.last=now;
  const t=ymd();S.steps[t]=S.steps[t]||{auto:0,manual:0};S.steps[t].auto++;MO.cnt++;
  if(MO.cnt%10===0)save();updateSteps()}
 if(dev<0.4)MO.up=false}
async function startSteps(){
 try{if(typeof DeviceMotionEvent!=='undefined'&&DeviceMotionEvent.requestPermission){const r=await DeviceMotionEvent.requestPermission();if(r!=='granted'){MO.perm='denied';V.steps();return}}
 }catch(e){MO.perm='denied';V.steps();return}
 window.addEventListener('devicemotion',motion);MO.on=true;MO.perm='ok';
 try{if(navigator.wakeLock)MO.wl=await navigator.wakeLock.request('screen')}catch(e){}
 V.steps()}
function stopSteps(){window.removeEventListener('devicemotion',motion);MO.on=false;try{MO.wl&&MO.wl.release()}catch(e){}MO.wl=null;save();V.steps()}
document.addEventListener('visibilitychange',()=>{if(document.hidden){save()}else if(MO.on&&navigator.wakeLock){navigator.wakeLock.request('screen').then(w=>MO.wl=w).catch(()=>{})}});
function updateSteps(){const e=$('#sc');if(e){const n=totalSteps(ymd());e.innerHTML=N(n);const k=$('#sk');if(k)k.innerHTML=N(stepKcal(n))+' سعرة · '+N(stepKm(n))+' كم'}}
V.steps=()=>{
 const n=totalSteps(ymd()),g=S.sets.goal,td=S.steps[ymd()]||{auto:0,manual:0};
 const days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return[ymd(d),totalSteps(ymd(d))]});
 const mx=Math.max(g,...days.map(x=>x[1]));
 page('steps',`<h1>الخطوات</h1>
 <div class="card" style="text-align:center">${ring(n/g,'')}<div style="font-size:38px;font-weight:700;margin-top:-4px" id="sc">${N(n)}</div><div class="sub">من ${N(g)} خطوة</div><div class="sub" id="sk">${N(stepKcal(n))} سعرة · ${N(stepKm(n))} كم</div>
 <div style="margin-top:12px">${MO.on?'<button class="btn d" id="st">إيقاف العد</button>':'<button class="btn" id="sa">ابدأ عد الخطوات</button>'}</div>
 ${MO.perm==='denied'?'<div class="warn">الإذن اترفض. افتح إعدادات سفاري وفعّل الحركة والاتجاه.</div>':''}</div>
 <div class="warn"><b>حدود مهمة (بنقولها بصراحة):</b><br>آيفون مبيسمحش لتطبيقات الويب تقرأ عداد الخطوات بتاع الجهاز. العد هنا بيتم من حساس الحركة، وبيشتغل <b>بس والتطبيق مفتوح والشاشة منورة</b>. لو قفلت الشاشة أو خرجت من التطبيق العد بيقف. الرقم تقريبي، وممكن يختلف عن تطبيق Health.</div>
 <div class="card"><div class="sub">النهارده: ${N(td.auto)} تلقائي + ${N(td.manual)} يدوي</div>
 <label>أضف خطوات يدوي (مثلاً من تطبيق Health)</label><div class="row"><input type="number" inputmode="numeric" id="mn" placeholder="عدد الخطوات"><button class="btn" id="ma">أضف</button></div>
 <button class="btn s sm" id="mr" style="margin-top:8px">اضبط إجمالي اليوم بنفسي</button></div>
 <h2>آخر ٧ أيام</h2><div class="card"><div class="bar">${days.map(d=>`<i class="${d[0]===ymd()?'today':''}" style="height:${Math.max(2,d[1]/mx*100)}%"></i>`).join('')}</div>
 <div class="row sub" style="justify-content:space-between;margin-top:6px">${days.map(d=>`<span class="num" style="font-size:11px">${d[1]||'-'}</span>`).join('')}</div></div>`);
 const sa=$('#sa');if(sa)sa.onclick=startSteps;const st=$('#st');if(st)st.onclick=stopSteps;
 $('#ma').onclick=async()=>{const v=+$('#mn').value;if(!v)return;const t=ymd();S.steps[t]=S.steps[t]||{auto:0,manual:0};S.steps[t].manual+=v;await save();V.steps()};
 $('#mr').onclick=async()=>{const v=prompt('إجمالي خطوات النهارده؟');if(v===null||isNaN(+v))return;const t=ymd();S.steps[t]={auto:0,manual:Math.max(0,Math.round(+v))};await save();V.steps()}};

/* ---- progress ---- */
V.prog=()=>{
 const ss=S.sessions.slice().reverse();
 const wk=[...Array(8)].map((_,i)=>{const e=new Date();e.setDate(e.getDate()-i*7);const s=new Date(e);s.setDate(s.getDate()-7);return S.sessions.filter(x=>{const d=new Date(x.d);return d>s&&d<=e}).length}).reverse();
 const mx=Math.max(1,...wk);
 const vol=s=>s.ex.reduce((a,x)=>a+x.sets.reduce((b,y)=>b+y.w*y.r,0),0);
 const prs=Object.entries(S.prs).map(([id,p])=>[LIBMAP[id],p]).filter(x=>x[0]);
 page('prog',`<h1>التقدم</h1><div class="grid3" style="margin:12px 0"><div class="stat"><b>${N(S.sessions.length)}</b><span class="sub">تمرين</span></div><div class="stat"><b>${N(Math.round(S.sessions.reduce((a,s)=>a+vol(s),0)/1000))}</b><span class="sub">طن حمل</span></div><div class="stat"><b>${N(prs.length)}</b><span class="sub">أرقام قياسية</span></div></div>
 <h2>تمارين كل أسبوع (آخر ٨)</h2><div class="card"><div class="bar">${wk.map(v=>`<i style="height:${Math.max(3,v/mx*100)}%"></i>`).join('')}</div><div class="row sub" style="justify-content:space-between;margin-top:6px">${wk.map(v=>`<span class="num">${v}</span>`).join('')}</div></div>
 <h2>آخر التمارين</h2>${ss.slice(0,10).map(s=>`<div class="card row"><div><b>${N(s.d)}</b><div class="sub">${N(s.ex.length)} تمارين · ${N(s.min)} دقيقة</div></div><span class="sp"></span><b>${N(vol(s))} كجم</b></div>`).join('')||'<div class="empty">لسه مفيش تمارين متسجلة</div>'}
 <h2>الأرقام القياسية</h2>${prs.slice(0,15).map(([e,p])=>`<div class="card row"><span>${esc(e[2]||e[1])}</span><span class="sp"></span><b>${N(p.w+' كجم × '+p.r)}</b></div>`).join('')||'<div class="empty">هتظهر بعد أول تمرين</div>'}`)};

/* ---- body ---- */
V.body=async()=>{
 const ph=(await phAll()).sort((a,b)=>b.d.localeCompare(a.d));
 const rows=S.body.slice().reverse();
 page('more',`<div class="row"><h1>القياسات والصور</h1></div>
 <div class="card"><div class="grid2"><div><label>الوزن (كجم)</label><input type="number" id="bw" inputmode="decimal"></div><div><label>الوسط (سم)</label><input type="number" id="bt" inputmode="decimal"></div></div><button class="btn b" id="bs" style="margin-top:12px">سجّل</button></div>
 ${S.body.length>1?`<div class="card"><div class="bar">${(()=>{const w=S.body.slice(-14).map(x=>x.weight).filter(Boolean);const lo=Math.min(...w)-1,hi=Math.max(...w)+1;return w.map(v=>`<i style="height:${(v-lo)/(hi-lo)*100}%"></i>`).join('')})()}</div><div class="sub" style="margin-top:6px">تطور الوزن</div></div>`:''}
 <table class="tbl">${rows.slice(0,12).map(r=>`<tr><td class="num">${r.d}</td><td>${r.weight?N(r.weight)+' كجم':'-'}</td><td>${r.waist?N(r.waist)+' سم':'-'}</td></tr>`).join('')}</table>
 <h2>صور التقدم</h2><label class="btn s b" style="margin:0">+ أضف صورة<input type="file" accept="image/*" id="pf" hidden></label>
 <div class="grid3" style="margin-top:12px">${ph.map(p=>`<div data-p="${p.id}"><img class="photo" src="${p.data}"><div class="sub num" style="font-size:12px">${p.d}</div></div>`).join('')}</div>`);
 $('#bs').onclick=async()=>{const w=+$('#bw').value,t=+$('#bt').value;if(!w&&!t)return;const d=ymd();S.body=S.body.filter(x=>x.d!==d);S.body.push({d,weight:w||(S.body.slice(-1)[0]||{}).weight,waist:t||undefined});S.body.sort((a,b)=>a.d.localeCompare(b.d));if(w)S.profile.weight=w;await save();V.body()};
 $('#pf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const du=await shrink(f);if(!du)throw 0;await phPut({id:Date.now()+'',d:ymd(),data:du});V.body()}catch(x){toast('مقدرتش أحفظ الصورة')}};
 document.querySelectorAll('[data-p]').forEach(el=>el.onclick=()=>{if(confirm('حذف الصورة؟'))phDel(el.dataset.p).then(V.body)})};
function toURL(f){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(f)})}
function shrink(f){return new Promise(async res=>{let src;try{src=await toURL(f)}catch(e){return res(null)}
 const i=new Image();i.onload=()=>{try{const s=Math.min(1,1600/Math.max(i.width,i.height));const c=document.createElement('canvas');c.width=Math.round(i.width*s);c.height=Math.round(i.height*s);c.getContext('2d').drawImage(i,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.9))}catch(e){res(src)}};i.onerror=()=>res(src);i.src=src})}

/* ---- more / settings ---- */
V.more=()=>{
 const standalone=navigator.standalone||matchMedia('(display-mode: standalone)').matches;
 page('more',`<h1>المزيد</h1>
 <div class="card"><a class="btn s b" href="#/body">القياسات والصور</a></div>
 <div class="card row"><div><b>جولة تعريفية</b><div class="sub">تعلّم التطبيق خطوة خطوة</div></div><span class="sp"></span><button class="btn sm" id="rt">ابدأ الجولة</button></div>
 <h2>الملف الشخصي</h2><div class="card"><label>الاسم</label><input type="text" id="pn" value="${esc(S.profile.name)}">
 <div class="grid2"><div><label>الوزن</label><input type="number" id="pw" value="${S.profile.weight}"></div><div><label>الطول</label><input type="number" id="ph" value="${S.profile.height}"></div></div>
 <label>هدف الخطوات</label><input type="number" id="pg" value="${S.sets.goal}"><button class="btn b" id="ps" style="margin-top:12px">حفظ</button></div>
 <h2>المظهر</h2><div class="card row"><span>الوضع الفاتح</span><span class="sp"></span><button class="btn s sm" id="th">${S.theme==='light'?'مفعّل':'غير مفعّل'}</button></div>
 <h2>نسخة احتياطية</h2><div class="card" id="bkcard"><p class="sub">بياناتك على الجهاز بس. لو مسحت التطبيق أو بيانات سفاري هتضيع، فاحفظ نسخة من وقت لوقت (الصور مش داخلة).</p>
 <div class="row" style="margin-top:10px"><button class="btn" id="ex">تصدير</button><label class="btn s" style="margin:0">استيراد<input type="file" accept=".json" id="im" hidden></label></div></div>
 ${standalone?'':'<div class="warn">أنت فاتح من سفاري. علشان البيانات تتحفظ بشكل ثابت: Share ← Add to Home Screen.</div>'}
 <div class="sub" style="text-align:center;margin-top:18px">B Fit للآيفون · نسخة الويب ${N('1.0')}</div>`);
 $('#rt').onclick=()=>{S.tourDone=false;startTour()};
 $('#ps').onclick=async()=>{S.profile.name=$('#pn').value.trim()||S.profile.name;S.profile.weight=+$('#pw').value||70;S.profile.height=+$('#ph').value||170;S.sets.goal=+$('#pg').value||8000;await save();toast('اتحفظ')};
 $('#th').onclick=async()=>{S.theme=S.theme==='light'?'dark':'light';applyTheme();await save();V.more()};
 $('#ex').onclick=()=>{const b=new Blob([JSON.stringify(S)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='bfit-backup-'+ymd()+'.json';a.click()};
 $('#im').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const j=JSON.parse(await f.text());if(!j||j.v!==1||!j.sessions)throw 0;if(!confirm('هيستبدل بياناتك الحالية. متأكد؟'))return;S=Object.assign(blank(),j);await save();applyTheme();toast('تم الاستيراد');location.hash='#/home'}catch(x){toast('الملف مش صالح')}}};


/* ---------- guided tour ---------- */
const TOUR=[
 {r:'home',t:'أهلاً بيك في B Fit',b:'هنمشي سوا خطوة خطوة ونشوف التطبيق بيشتغل إزاي. هياخد دقيقتين بس.'},
 {r:'home',s:'.hero',t:'ملخص يومك',b:'هنا بتلاقي تمرين النهارده. لما تجهّز جدولك، زر «ابدأ التمرين» بيفتح الجلسة على طول.'},
 {r:'home',s:'.grid3',t:'أرقامك النهارده',b:'خطواتك، السعرات اللي حرقتها من المشي، وعدد تمارين الأسبوع. بتتحدّث لوحدها.'},
 {r:'lib',s:'#q',t:'مكتبة التمارين',b:'٨٣٠ تمرين بالعربي والإنجليزي. اكتب اسم التمرين، أو اختار العضلة من الأزرار اللي تحت.'},
 {r:'lib',s:'#l .ex',t:'اضغط على أي تمرين',b:'هتشوف صورتين بيوضّحوا الحركة وشرحها، ومن هناك تقدر تضيفه ليوم في جدولك.'},
 {r:'plan',s:'.days',t:'جدولك الأسبوعي',b:'اختار اليوم من الصف ده، وتحته هتشوف تمارينه. الأيام اللي فيها تمارين عليها إطار أخضر.'},
 {r:'plan',s:'.card, .empty, .ex',t:'ضيف تمارينك',b:'من مكتبة التمارين اضغط على التمرين واختار اليوم. تقدر تحذف أي تمرين من هنا.',alt:'#app a.btn[href="#/lib"]'},
 {r:'home',s:'.hero .btn',t:'ابدأ التمرين',b:'لما يكون عندك تمارين النهارده، اضغط هنا. هتكتب الوزن والتكرار لكل مجموعة وتعلّم عليها ✓، وفي الآخر اضغط «إنهاء وحفظ».'},
 {r:'steps',s:'.card',t:'عدّاد الخطوات',b:'اضغط «ابدأ عد الخطوات» وسيب التطبيق مفتوح والشاشة منورة. على الآيفون ده الحل الوحيد، فالعدّ بيقف لو قفلت الشاشة.',pos:'bottom'},
 {r:'steps',s:'.warn',t:'كلام صريح',b:'الآيفون مبيدّيش التطبيقات عدّاد الخطوات بتاعه. لو عايز رقم دقيق، اكتب خطواتك بإيدك من تطبيق Health.'},
 {r:'prog',s:'.grid3',t:'تقدّمك',b:'عدد تمارينك، الحمل الكلي، وأرقامك القياسية. كل ما تتمرن أكتر، الرسوم هنا بتتحسّن.'},
 {r:'more',s:'#bkcard',t:'احفظ بياناتك',b:'كل بياناتك على موبايلك بس. اضغط «تصدير» من وقت لوقت واحتفظ بالملف، وتقدر تستورده تاني.'},
 {r:'more',s:'#rt',t:'تعيد الجولة وقت ما تحب',b:'الزر ده بيرجّعك للجولة دي. وعشان التطبيق يفضل معاك: من سفاري اضغط مشاركة ثم «إضافة إلى الشاشة الرئيسية».'},
 {r:'home',t:'جاهز تبدأ',b:'ابدأ بإنك تضيف تمارين لجدولك. بالتوفيق!'}
];
let TR={on:false,i:0};
function tourClose(done){TR.on=false;document.querySelectorAll('.tour').forEach(e=>e.remove());if(done){S.tourDone=true;save()}}
function startTour(){if(TR.on)return;TR={on:true,i:0};tourShow()}
function tourShow(){
 const st=TOUR[TR.i];
 const cur=(location.hash||'#/home').slice(2)||'home';
 if(cur!==st.r){location.hash='#/'+st.r}
 let tries=0;
 const go=()=>{
  if(!TR.on)return;
  let el=null;if(st.s){el=document.querySelector(st.s);if(!el&&st.alt)el=document.querySelector(st.alt)}
  if(st.s&&!el&&tries++<12){setTimeout(go,120);return}
  if(el)el.scrollIntoView({block:'center'});
  setTimeout(()=>tourDraw(el,st),el?220:0)};
 setTimeout(go,60)}
function tourDraw(el,st){
 document.querySelectorAll('.tour').forEach(e=>e.remove());
 const W=innerWidth,H=innerHeight,n=TOUR.length,last=TR.i===n-1;
 const wrap=document.createElement('div');wrap.className='tour';
 let r=null;if(el){const b=el.getBoundingClientRect();r={x:Math.max(4,b.left-6),y:Math.max(4,b.top-6),w:Math.min(W-8,b.width+12),h:Math.min(b.height+12,H*0.6)}}
 wrap.innerHTML=(r?`<div class="tour-hole" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px"></div>`:'<div class="tour-dim"></div>')+
 `<div class="tour-card"><div class="tour-n">${N((TR.i+1)+' / '+n)}</div><h3>${st.t}</h3><p>${st.b}</p>
 <div class="row" style="margin-top:12px"><button class="btn s sm" id="tk">تخطي</button><span class="sp"></span>${TR.i?'<button class="btn s sm" id="tp">السابق</button>':''}<button class="btn sm" id="tn">${last?'يلا نبدأ':'التالي'}</button></div></div>`;
 document.body.appendChild(wrap);
 const card=wrap.querySelector('.tour-card');const ch=card.offsetHeight;
 let top;if(!r)top=Math.max(20,(H-ch)/2);else{const below=(r.y+r.h/2)<H/2&&st.pos!=='bottom';top=below?Math.min(H-ch-90,r.y+r.h+14):Math.max(12,r.y-ch-14);if(st.pos==='bottom')top=Math.max(12,r.y-ch-14)}
 if(r&&top<r.y+r.h&&top+ch>r.y){top=r.y+r.h+14>H-ch-12?12:r.y+r.h+14}
 card.style.top=top+'px';
 wrap.querySelector('#tn').onclick=()=>{if(last){tourClose(true);location.hash='#/home'}else{TR.i++;tourShow()}};
 const p=wrap.querySelector('#tp');if(p)p.onclick=()=>{TR.i--;tourShow()};
 wrap.querySelector('#tk').onclick=()=>tourClose(true)}
addEventListener('resize',()=>{if(TR.on)tourShow()});

/* ---------- router ---------- */
function route(){
 if(!S.profile){V.onboard();return}
 const h=(location.hash||'#/home').slice(2)||'home';
 (V[h]||V.home)();window.scrollTo(0,0);if(!S.tourDone&&!TR.on&&h==='home'&&!location.search.includes('notour'))setTimeout(startTour,500)}
window.addEventListener('hashchange',route);
(async()=>{
 try{await Promise.race([openDB(),new Promise((_,j)=>setTimeout(j,2500))])}catch(e){db=null}
 S=Object.assign(blank(),await kvGet('state')||{});
 try{LIB=(await (await fetch('lib.json')).json());LIB.forEach(e=>LIBMAP[e[0]]=e)}catch(e){}
 applyTheme();
 if(location.search.includes('demo')&&!S.profile)demo();
 route();
 if('serviceWorker' in navigator){const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg=>{
   const chk=()=>{try{reg.update()}catch(e){}};document.addEventListener('visibilitychange',()=>{if(!document.hidden)chk()});setInterval(chk,6*3600e3);
   reg.addEventListener('updatefound',()=>{const w=reg.installing;if(!w)return;w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)updBar()})});
  }).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)updBar()})}
})();
function demo(){if(!location.search.includes('tour'))S.tourDone=true;S.profile={name:'سفيان',weight:78,height:178};S.sets.goal=8000;
 const ids=LIB.filter(e=>e[3]==='صدر').slice(0,4).map(e=>e[0]);S.plan[dayIdx(new Date())]=ids;S.plan[1]=ids.slice(0,3);S.plan[3]=ids.slice(1);
 for(let i=1;i<=6;i++){const d=new Date();d.setDate(d.getDate()-i);S.steps[ymd(d)]={auto:3000+i*600,manual:0};
  if(i%2)S.sessions.push({d:ymd(d),min:48,ex:[{id:ids[0],sets:[{w:60,r:10},{w:62.5,r:8}]}]});S.body.push({d:ymd(d),weight:79-i*.2})}
 S.steps[ymd()]={auto:4120,manual:0};S.prs[ids[0]]={w:62.5,r:8}}
/* keep the tab bar tappable when a host overlay (corner badge) is shown */
setInterval(()=>{const f=document.getElementById('nl-badge-frame');const on=!!(f&&f.offsetHeight>0&&getComputedStyle(f).display!=='none');
 if(document.documentElement.classList.contains('lift')!==on)document.documentElement.classList.toggle('lift',on)},250);

function updBar(){if(document.getElementById('updbar'))return;const b=document.createElement('button');b.id='updbar';b.className='updbar';b.textContent='في نسخة جديدة من B Fit. اضغط هنا للتحديث';b.onclick=()=>location.reload();document.body.appendChild(b)}
