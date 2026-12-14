/* Kochbuch-App: Rezepte, Wochenplan, Einkauf, Vorrat. Geteilte Daten liegen in data.json (GitHub). */
const $=(s,r=document)=>r.querySelector(s),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9);
const hash=s=>{let h=5381;for(const c of s)h=(h*33^c.charCodeAt(0))>>>0;return h.toString(36)};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const pd=s=>{const[a,b,c]=s.split('-');return new Date(+a,b-1,+c)};
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const mon=d=>{const x=new Date(d);x.setDate(x.getDate()-((x.getDay()+6)%7));x.setHours(0,0,0,0);return x};
const kw=d=>{const x=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));x.setUTCDate(x.getUTCDate()+4-(x.getUTCDay()||7));return Math.ceil(((x-Date.UTC(x.getUTCFullYear(),0,1))/864e5+1)/7)};
const fd=d=>`${d.getDate()}.${d.getMonth()+1}.`,DN=['Mo','Di','Mi','Do','Fr','Sa','So'],MN=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const SLOTS=[['f','Frühstück'],['m','Mittag'],['a','Abend']],CATS=['Frühstück','Vorspeise','Beilage','Zwischengang','Hauptgericht','Dessert','Getränk'];
const DEF=['salz','pfeffer','wasser','olivenöl','rapsöl','neutrales öl','pflanzenöl','sonnenblumenöl','öl','paprikapulver','kreuzkümmel','oregano','thymian','majoran','knoblauchpulver','zimt'];
const norm=t=>({plan:{},shop:[],pantry:[],staples:[...DEF],recipes:[],hidden:[],barcodes:{},...t});
const IC={book:'<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',cal:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',cart:'<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2 2h2l2.7 12.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6L22 7H5"/>',box:'<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3.3 7L12 12l8.7-5M12 22V12"/>',scan:'<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>'};
const ico=n=>`<svg viewBox="0 0 24 24">${IC[n]}</svg>`;

/* ---------- Zustand ---------- */
let D=norm({}),BASE=[],RC=null,pending=[],busy=false,tmr=null,T='rec',Q='',FC='Alle',FP=0,WS=mon(new Date()),MM=new Date(),SH=null,SC=null;
const dirty=()=>{RC=null};
const cfg=()=>{const c=JSON.parse(localStorage.getItem('cfg')||'{}'),h=location.hostname;if(!c.owner&&h.endsWith('.github.io')){c.owner=h.split('.')[0];c.repo=location.pathname.split('/')[1]||h}c.branch=c.branch||'main';c.path=c.path||'data.json';return c};
const MODE=()=>cfg().token?'sync':(location.hostname.endsWith('.github.io')?'ro':'local');
function setSt(s,m){const e=$('#st');e.className='dot '+s;e.title=m||''}
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),2600)}

/* ---------- GitHub-Sync ---------- */
const api=(c,m='GET',b)=>fetch(`https://api.github.com/repos/${c.owner}/${c.repo}/contents/${c.path}?ref=${c.branch}&t=${Date.now()}`,{method:m,cache:'no-store',headers:{Authorization:'Bearer '+c.token,Accept:'application/vnd.github+json'},body:b&&JSON.stringify(b)});
const dec=b=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g,'')),c=>c.charCodeAt(0))));
const enc=s=>{const u=new TextEncoder().encode(s);let o='';for(let i=0;i<u.length;i+=8192)o+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(o)};
async function pull(){const c=cfg();let t;
 try{if(c.token){const r=await api(c);if(r.status==404)t={};else if(r.ok)t=dec((await r.json()).content);else throw new Error('GitHub '+r.status)}
  else{const r=await fetch('data.json?t='+Date.now(),{cache:'no-store'});t=r.ok?await r.json():{}}}
 catch(e){setSt('err',String(e.message||e));return false}
 setSt(MODE()=='sync'?'ok':'','');const n=norm(t);localStorage.setItem('cache',JSON.stringify(n));
 if(JSON.stringify(n)!==JSON.stringify(D)){D=n;dirty();return true}return false}
function sched(){setSt('saving','Speichert…');clearTimeout(tmr);tmr=setTimeout(()=>flush(0),700)}
async function flush(n){if(busy)return;busy=true;const c=cfg();
 try{const r=await api(c);let sha=null,R={};if(r.ok){const j=await r.json();sha=j.sha;R=dec(j.content)}else if(r.status!=404)throw new Error('GitHub '+r.status);
  D=norm(R);dirty();const ops=pending.slice();ops.forEach(f=>f(D));
  const body={message:'Kochbuch-App Update',content:enc(JSON.stringify(D,null,1)),branch:c.branch};if(sha)body.sha=sha;
  const p=await api(c,'PUT',body);
  if((p.status==409||p.status==422)&&n<3){busy=false;return flush(n+1)}
  if(!p.ok)throw new Error(p.status==401||p.status==403||p.status==404?'Token/Repo prüfen (Status '+p.status+')':'GitHub '+p.status);
  pending=pending.slice(ops.length);localStorage.setItem('cache',JSON.stringify(D));setSt('ok','Gespeichert')}
 catch(e){setSt('err',String(e.message||e));toast('Speichern fehlgeschlagen: '+(e.message||e))}
 busy=false;dirty();renderMain();if(SH&&SH.t=='detail')renderSh();if(pending.length&&!busy)sched()}
function mutate(fn){const m=MODE();
 if(m=='ro'){toast('Zum Speichern erst Token in den Einstellungen eintragen');openSh({t:'set'});return false}
 fn(D);dirty();if(m=='sync'){pending.push(fn);sched()}else localStorage.setItem('local',JSON.stringify(D));
 renderMain();return true}

/* ---------- Parser & Zutaten ---------- */
function parse(s){
 s=String(s).replace(/(\d)\s*([½¼¾⅓⅔])/g,'$1 $2').replace(/½/g,'1/2').replace(/¼/g,'1/4').replace(/¾/g,'3/4').replace(/⅓/g,'1/3').replace(/⅔/g,'2/3').trim();
 const m=s.match(/^(\d+\/\d+|\d+(?:[.,]\d+)?(?:\s+\d+\/\d+)?)(?:\s*[–-]\s*\d+(?:[.,]\d+)?)?\s*(.*)$/);let q=0,rest=s;
 if(m){q=m[1].split(/\s+/).reduce((t,x)=>t+(x.includes('/')?x.split('/')[0]/x.split('/')[1]:parseFloat(x.replace(',','.'))),0);rest=m[2]}
 let u='';const um=rest.match(/^(g|kg|ml|l|liter|el|tl|dose|dosen|bund|prise|stück|zehe|zehen|handvoll|packung|tasse|scheibe|scheiben|cm|msp)\b\.?\s*/i);
 if(um){u=um[1].toLowerCase();rest=rest.slice(um[0].length)}
 if(u=='kg'){q*=1000;u='g'}if(u=='l'||u=='liter'){q*=1000;u='ml'}
 u={zehen:'zehe',dosen:'dose',scheiben:'scheibe'}[u]||u;if(!q)u='';
 const n=rest.trim(),k=n.toLowerCase().replace(/\(.*?\)/g,'').replace(/,.*$/,'').replace(/^(etwas|frische[rn]?|große[rn]?|kleine[rn]?|mittelgroße[rn]?|reife[rn]?|optional:?)\s+/,'').trim();
 return{q,u,n,k,s}}
const fmt=n=>String(Math.round(n*100)/100).replace('.',','),dU=u=>['el','tl','msp'].includes(u)?u.toUpperCase():u;
const line=(i,f=1)=>i.q?`${fmt(i.q*f)} ${dU(i.u)} ${i.n}`.replace(/\s+/g,' '):(i.s||i.n);
const nm=(a,b)=>a==b||(a.length>3&&b.length>3&&(a.includes(b)||b.includes(a)));
const isStaple=k=>D.staples.some(s=>k==s||k.endsWith(' '+s)||(['salz','pfeffer','wasser'].includes(s)&&k.endsWith(s)));
function addTo(l,it,id){const x=l.find(y=>y.k==it.k&&y.u==it.u);if(x)x.q+=it.q;else l.push({id:id||uid(),k:it.k,u:it.u,q:it.q,n:it.n})}

/* ---------- Rezepte ---------- */
const ings=r=>(r.ingredients||[]).flatMap(g=>g.items||[]),stps=r=>(r.instructions||[]).flatMap(g=>g.steps||[]),port=r=>r.meta?.servings?.value||1;
function allR(){if(RC)return RC;const o=new Map();BASE.forEach(r=>{if(!D.hidden.includes(r.id))o.set(r.id,r)});D.recipes.forEach(r=>o.set(r.id,r));return RC=[...o.values()]}
const rec=id=>allR().find(r=>r.id==id);
const img=r=>{const b=(r.image||'').split(/[\\/]/).pop();return b?'Bilder/'+encodeURI(b):''};
const tm=r=>{const t=r.meta?.times||{},x=t.total?.value?t.total:t.cook?.value?t.cook:t.prep?.value?t.prep:null;return x?`${x.value} ${x.unit||'Min.'}`:''};
const kcal=r=>r.meta?.calories_per_serving?.value;
function analyze(r){const miss=[];let n=0,have=0;for(const t of ings(r)){const p=parse(t);if(!p.k||isStaple(p.k))continue;n++;D.pantry.some(x=>nm(x.k,p.k))?have++:miss.push(p)}return{n,have,miss}}
function cats(){const s=new Set();allR().forEach(r=>(r.citchen||[]).forEach(c=>s.add(c)));return[...CATS.filter(c=>s.has(c)),...[...s].filter(c=>!CATS.includes(c))]}
const chips=(on)=>`<div class="chips">${['Alle',...cats()].map(c=>`<button class="chip ${c==FC?'on':''}" onclick="FC='${c}';${on}">${c}</button>`).join('')}</div>`;
function listHtml(m){let a=allR().filter(r=>(r.title+' '+(r.citchen||[]).join(' ')).toLowerCase().includes(Q.toLowerCase())&&(FC=='Alle'||(r.citchen||[]).includes(FC))).map(r=>({r,a:analyze(r)}));
 const lim=[null,0,2,4][FP];const cmp=(x,y)=>x.r.title.localeCompare(y.r.title);
 a=lim!=null?a.filter(x=>x.a.miss.length<=lim).sort((x,y)=>x.a.miss.length-y.a.miss.length||cmp(x,y)):a.sort(cmp);
 return a.map(({r,a})=>{const im=img(r);return`<div class="card rc" onclick="${m=='p'?`pickR('${r.id}')`:`openR('${r.id}')`}"><div class="ph" style="--h:${parseInt(hash(r.title),36)%360}"><i>${esc(r.title[0])}</i>${im?`<img loading="lazy" src="${im}" onerror="this.remove()">`:''}</div><div class="cb"><b>${esc(r.title)}</b><small>${esc((r.citchen||[]).join(', '))}${tm(r)?' · '+tm(r):''}</small>${FP?(a.miss.length?`<br><span class="bd">fehlt: ${esc(a.miss.slice(0,3).map(p=>p.k).join(', '))}${a.miss.length>3?' …':''}</span>`:'<br><span class="bd ok">alles da</span>'):''}</div></div>`}).join('')||'<p class="mut">Nichts gefunden.</p>'}
const rl=()=>{const a=$('#rl'),b=$('#rl2');if(a)a.innerHTML=listHtml('o');if(b)b.innerHTML=listHtml('p')};
const setQ=v=>{Q=v;rl()};
const fpSel=()=>`<select onchange="FP=+this.value;rl()" style="flex:1"><option value="0" ${FP==0?'selected':''}>Vorrat-Filter: aus</option><option value="1" ${FP==1?'selected':''}>Alles da, was ich im Vorrat habe</option><option value="2" ${FP==2?'selected':''}>Höchstens 2 Zutaten fehlen</option><option value="3" ${FP==3?'selected':''}>Höchstens 4 Zutaten fehlen</option></select>`;
function vRec(){return`<input placeholder="Rezept suchen…" value="${esc(Q)}" oninput="setQ(this.value)">${chips('vm()')}<div class="row">${fpSel()}</div><div id="rl" class="grid">${listHtml('o')}</div><button class="fab" onclick="openSh({t:'edit'})" aria-label="Neues Rezept">+</button>`}

/* ---------- Plan ---------- */
function vPlan(){const days=[...Array(7)].map((_,i)=>addD(WS,i)),t=iso(new Date());
 return`<div class="wk"><button class="ib" onclick="wk(-1)">‹</button><div class="wl" onclick="MM=new Date(WS);openSh({t:'month'})"><b>${fd(days[0])} – ${fd(days[6])}${days[6].getFullYear()}</b><small>KW ${kw(WS)} · Monatsübersicht</small></div><button class="ib" onclick="wk(1)">›</button></div>
 <div class="row"><button class="btn sec sm" onclick="WS=mon(new Date());vm()">Heute</button><span class="sp"></span><button class="btn" onclick="openSh({t:'gen'})">${ico('cart')} Einkaufsliste erzeugen</button></div>`+
 days.map((d,i)=>{const k=iso(d),day=D.plan[k]||{};return`<div class="card day ${k==t?'today':''}"><div class="dh"><b>${DN[i]}</b> ${fd(d)}</div>${SLOTS.map(([s,l])=>`<div class="slot"><span class="sl">${l}</span><div class="se">${(day[s]||[]).map(e=>{const r=rec(e.rid);return`<div class="pe"><a onclick="openR('${e.rid}')">${esc(r?r.title:'(gelöscht)')}</a><small onclick="edP('${k}','${s}','${e.id}')">${e.p} Port.</small><button class="x" onclick="rmPlan('${k}','${s}','${e.id}')">×</button></div>`}).join('')}<button class="add" onclick="openSh({t:'pick',date:'${k}',slot:'${s}'})">+</button></div></div>`).join('')}</div>`}).join('')}
const wk=n=>{WS=addD(WS,7*n);vm()};
function addPlan(rid,date,slot,p){const id=uid();return mutate(D=>{const d=D.plan[date]=D.plan[date]||{};(d[slot]=d[slot]||[]).push({id,rid,p})})}
const rmPlan=(date,slot,id)=>mutate(D=>{const a=D.plan[date]?.[slot];if(a)D.plan[date][slot]=a.filter(e=>e.id!=id)});
function edP(date,slot,id){const e=(D.plan[date]?.[slot]||[]).find(x=>x.id==id);if(!e)return;const v=parseInt(prompt('Portionen:',e.p));if(v>0)mutate(D=>{const x=(D.plan[date]?.[slot]||[]).find(y=>y.id==id);if(x)x.p=v})}
function pickR(rid){const{date,slot}=SH;if(addPlan(rid,date,slot,port(rec(rid)))){closeSh();toast('Eingetragen')}}

/* ---------- Einkauf ---------- */
function computeShop(from,to,sub){const a=[];
 for(let d=pd(from);iso(d)<=to;d=addD(d,1)){const day=D.plan[iso(d)];if(!day)continue;for(const s in day)for(const e of day[s]){const r=rec(e.rid);if(!r)continue;const f=e.p/port(r);ings(r).forEach(t=>{const p=parse(t);if(!p.k||isStaple(p.k))return;p.q*=f;addTo(a,p,'x')})}}
 return needs(a,sub)}
function needs(a,sub){const out=[];for(const it of a){const ms=D.pantry.filter(p=>nm(p.k,it.k)),su=ms.filter(p=>p.u==it.u);let note='';
  if(sub){if(it.q){it.q-=su.reduce((t,p)=>t+p.q,0);if(it.q<=.001)continue;if(ms.length&&!su.length)note='Im Vorrat: '+ms.map(p=>line(p)).join(', ')}else if(ms.length)continue}
  out.push({id:'a'+hash(it.k+'|'+it.u),k:it.k,u:it.u,q:it.q,n:it.n,a:1,done:false,note})}
 return out.sort((x,y)=>x.k.localeCompare(y.k))}
function vShop(){const o=D.shop.filter(i=>!i.done),dn=D.shop.filter(i=>i.done);
 const row=i=>`<div class="it ${i.done?'dn':''}"><label><input type="checkbox" ${i.done?'checked':''} onchange="chk('${i.id}',this.checked)"><span>${esc(line(i))}${i.note?`<br><small>${esc(i.note)}</small>`:''}</span></label><button class="x" onclick="delShop('${i.id}')">×</button></div>`;
 return`<div class="row"><input id="si" placeholder="Artikel hinzufügen, z. B. 2 Zitronen" onkeydown="if(event.key=='Enter')addShop()" style="flex:1"><button class="btn" onclick="addShop()">+</button></div>
 <div class="row"><button class="btn" ${dn.length?'':'disabled style="opacity:.4"'} onclick="doneShop()">✓ Einkauf abschließen (${dn.length})</button><button class="btn dng" onclick="if(confirm('Liste komplett leeren?'))mutate(D=>{D.shop=[]})">Leeren</button></div>
 <div class="card">${o.map(row).join('')||'<p class="mut">Liste ist leer. Trag im Plan Rezepte ein und erzeuge die Einkaufsliste.</p>'}</div>${dn.length?`<h4>Im Wagen</h4><div class="card">${dn.map(row).join('')}</div>`:''}
 <p class="mut">Grundzutaten (Salz, Pfeffer, Öl …) landen nicht auf der Liste. Du pflegst sie im Tab Vorrat.</p>`}
function addShop(){const v=$('#si').value.trim();if(!v)return;const p=parse(v),id=uid();mutate(D=>{const x=D.shop.find(i=>i.k==p.k&&i.u==p.u&&!i.done);x?x.q+=p.q:D.shop.push({id,k:p.k,u:p.u,q:p.q,n:p.n,m:1,done:false})})}
const chk=(id,v)=>mutate(D=>{const i=D.shop.find(x=>x.id==id);if(i)i.done=v});
const delShop=id=>mutate(D=>{D.shop=D.shop.filter(i=>i.id!=id)});
const doneShop=()=>mutate(D=>{D.shop.filter(i=>i.done).forEach(i=>addTo(D.pantry,i,'p'+i.id));D.shop=D.shop.filter(i=>!i.done)})&&toast('In den Vorrat gelegt');

/* ---------- Vorrat ---------- */
function vPan(){return`<div class="row"><button class="btn" onclick="scan()">${ico('scan')} Barcode scannen</button><button class="btn sec" onclick="T='rec';FP=2;FC='Alle';nav()">Was kann ich kochen?</button></div>
 <div class="row"><input id="pi" placeholder="Hinzufügen, z. B. 500 g Nudeln" onkeydown="if(event.key=='Enter')addPan()" style="flex:1"><button class="btn" onclick="addPan()">+</button></div>
 <div class="card">${[...D.pantry].sort((a,b)=>a.k.localeCompare(b.k)).map(i=>`<div class="it"><label style="cursor:pointer" onclick="editP('${i.id}')"><span>${esc(line(i))}</span></label><button class="x" onclick="mutate(D=>{D.pantry=D.pantry.filter(x=>x.id!='${i.id}')})">×</button></div>`).join('')||'<p class="mut">Noch nichts im Vorrat.</p>'}</div>
 <h4>Grundzutaten (nie auf der Einkaufsliste)</h4><div class="card"><div class="chips" style="flex-wrap:wrap">${D.staples.map((s,i)=>`<span class="chip">${esc(s)} <b onclick="mutate(D=>{D.staples=D.staples.filter(x=>x!='${esc(s)}')})" style="cursor:pointer">×</b></span>`).join('')}</div>
 <div class="row"><input id="sti" placeholder="z. B. Zucker" style="flex:1" onkeydown="if(event.key=='Enter')addSt()"><button class="btn sec" onclick="addSt()">+</button></div></div>`}
const addPan=()=>{const v=$('#pi').value.trim();if(!v)return;const p=parse(v),id=uid();mutate(D=>addTo(D.pantry,p,id))};
const addSt=()=>{const v=$('#sti').value.trim().toLowerCase();if(v)mutate(D=>{if(!D.staples.includes(v))D.staples.push(v)})};
function editP(id){const i=D.pantry.find(x=>x.id==id);if(!i)return;const v=prompt('Menge/Name ändern:',line(i));if(v===null)return;const p=parse(v);mutate(D=>{const x=D.pantry.find(y=>y.id==id);if(x)Object.assign(x,{k:p.k,u:p.u,q:p.q,n:p.n})})}
async function scan(){openSh({t:'scan'});await new Promise(r=>setTimeout(r,350));
 if(!window.Html5Qrcode){toast('Scanner nicht geladen (Internet?)');return}
 const F=window.Html5QrcodeSupportedFormats,cfgS=F?{formatsToSupport:[F.EAN_13,F.EAN_8,F.UPC_A,F.UPC_E],experimentalFeatures:{useBarCodeDetectorIfSupported:true}}:{};
 let done=false;SC=new Html5Qrcode('rdr',cfgS);
 try{await SC.start({facingMode:'environment'},{fps:10,qrbox:{width:260,height:150}},async code=>{if(done)return;done=true;await stopSc();closeSh();found(code)},()=>{})}
 catch(e){toast('Kamera nicht verfügbar – HTTPS & Zugriff erlaubt?')}}
async function stopSc(){try{if(SC){await SC.stop();SC.clear()}}catch(e){}SC=null}
async function found(code){let name=D.barcodes[code]||'',qty='';
 if(!name){toast('Suche Produkt…');try{const j=await(await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_de,brands,quantity`)).json(),p=j.product||{};name=[(p.brands||'').split(',')[0],p.product_name_de||p.product_name].filter(Boolean).join(' ');qty=p.quantity||''}catch(e){}}
 const v=prompt('Produkt & Menge bestätigen (z. B. 500 g Spaghetti):',(qty+' '+name).trim()||code);if(!v)return;const p=parse(v),id=uid();
 mutate(D=>{addTo(D.pantry,p,id);if(p.n)D.barcodes[code]=p.n});toast('Zum Vorrat hinzugefügt')}

/* ---------- Sheets ---------- */
function openSh(o){SH=o;renderSh();$('#bd').classList.add('on');$('#sh').classList.add('on')}
function closeSh(){SH=null;stopSc();$('#bd').classList.remove('on');$('#sh').classList.remove('on')}
const hd=t=>`<div class="sh-h"><b>${t}</b><button class="ib" onclick="closeSh()">×</button></div>`;
function renderSh(){const s=SH;if(!s)return;let h='';
 if(s.t=='detail')h=shDetail(s);else if(s.t=='edit')h=shEdit(s);else if(s.t=='pick')h=hd('Rezept wählen')+`<input id="q2" placeholder="Suchen…" value="${esc(Q)}" oninput="setQ(this.value)">${chips('renderSh()')}<div class="row">${fpSel()}</div><div id="rl2" class="grid">${listHtml('p')}</div>`;
 else if(s.t=='gen')h=shGen();else if(s.t=='month')h=shMonth();else if(s.t=='set')h=shSet();
 else if(s.t=='scan')h=hd('Barcode scannen')+'<div id="rdr"></div><p class="mut">Halte den Strichcode ruhig in den Rahmen.</p>';
 $('#sh').innerHTML=h;$('#sh').scrollTop=s.keep?$('#sh').scrollTop:0}
function openR(id){const r=rec(id);if(r)openSh({t:'detail',id,pf:port(r)})}
function shDetail(s){const r=rec(s.id);if(!r){closeSh();return''}const f=s.pf/port(r),im=img(r),a=analyze(r),k=kcal(r);
 const grp=(r.ingredients||[]).map(g=>(g.group?`<h4>${esc(g.group)}</h4>`:'')+(g.items||[]).map(t=>{const p=parse(t),st=p.k&&isStaple(p.k),ok=p.k&&!st&&D.pantry.some(x=>nm(x.k,p.k));return`<div class="ing ${ok?'ok':''}"><em>${ok?'✓':st?'·':'○'}</em><span>${esc(line(p,f))}${st?'<span class="tag">Grundzutat</span>':''}</span></div>`}).join('')).join('');
 return`${hd('')}<div class="ph hero" style="--h:${parseInt(hash(r.title),36)%360};margin-top:-8px"><i>${esc(r.title[0])}</i>${im?`<img src="${im}" onerror="this.remove()">`:''}</div>
 <h2 style="margin-top:14px">${esc(r.title)}</h2><p class="mut">${esc((r.citchen||[]).join(', '))}${tm(r)?' · '+tm(r):''}${k?' · '+k+' kcal/Port.':''}</p>
 <div class="row"><div class="step"><button onclick="SH.pf=Math.max(1,SH.pf-1);SH.keep=1;renderSh()">−</button><b>${s.pf} Portionen</b><button onclick="SH.pf++;SH.keep=1;renderSh()">+</button></div></div>
 ${a.n?`<p><span class="bd ${a.miss.length?'':'ok'}">${a.n-a.miss.length} von ${a.n} Zutaten im Vorrat</span></p>`:''}
 <h3>Zutaten</h3><div class="card" style="padding:6px 14px">${grp}</div>
 <h3>Zubereitung</h3><ol>${stps(r).map(t=>`<li><span>${esc(t)}</span></li>`).join('')}</ol>
 ${(r.notes||[]).length?`<h3>Tipps</h3><div class="card"><small>${(r.notes||[]).map(esc).join('<br>')}</small></div>`:''}
 <h3>In den Plan</h3><div class="row"><input type="date" id="pdt" value="${iso(new Date())}" style="flex:1"><select id="psl" style="flex:1">${SLOTS.map(([k,l])=>`<option value="${k}" ${k=='a'?'selected':''}>${l}</option>`).join('')}</select></div>
 <button class="btn" onclick="if(addPlan('${r.id}',$('#pdt').value,$('#psl').value,SH.pf)){toast('Eingetragen');closeSh()}">Eintragen</button>
 <button class="btn sec" onclick="recToShop('${r.id}')">${ico('cart')} Fehlendes auf die Einkaufsliste</button>
 <div class="row" style="margin-top:14px"><button class="btn sec sm" onclick="openSh({t:'edit',id:'${r.id}'})">Bearbeiten</button><button class="btn dng sm" onclick="delR('${r.id}')">Löschen</button></div>`}
function recToShop(id){const r=rec(id),f=SH.pf/port(r),a=[];ings(r).forEach(t=>{const p=parse(t);if(!p.k||isStaple(p.k))return;p.q*=f;addTo(a,p,'x')});const l=needs(a,true);
 mutate(D=>{l.forEach(i=>{const x=D.shop.find(y=>y.k==i.k&&y.u==i.u&&!y.done);x?x.q+=i.q:D.shop.push({...i,a:0,m:1})})});toast(l.length+' Artikel auf der Liste')}
function delR(id){if(confirm('Rezept löschen?')&&mutate(D=>{D.recipes=D.recipes.filter(r=>r.id!=id);if(!D.hidden.includes(id))D.hidden.push(id)}))closeSh()}
const ingText=r=>(r.ingredients||[]).map(g=>(g.group?'## '+g.group+'\n':'')+(g.items||[]).join('\n')).join('\n');
function parseIng(t){const g=[];let c={group:'',items:[]};for(const l of t.split('\n').map(x=>x.trim()).filter(Boolean)){if(l.startsWith('##')){if(c.items.length||c.group)g.push(c);c={group:l.replace(/^#+\s*/,''),items:[]}}else c.items.push(l)}if(c.items.length||c.group||!g.length)g.push(c);return g}
function shEdit(s){const r=s.id?rec(s.id):{title:'',citchen:['Hauptgericht'],meta:{servings:{value:2}}};
 return`${hd(s.id?'Rezept bearbeiten':'Neues Rezept')}<label class="l">Titel</label><input id="et" value="${esc(r.title)}">
 <div class="row"><div style="flex:1"><label class="l">Portionen</label><input id="ep" type="number" min="1" value="${port(r)}"></div><div style="flex:1"><label class="l">Dauer (Min.)</label><input id="em" type="number" value="${r.meta?.times?.total?.value||''}"></div></div>
 <label class="l">Essensart</label><div class="chips" style="flex-wrap:wrap">${CATS.map(c=>`<label class="chip"><input type="checkbox" class="ec" value="${c}" ${(r.citchen||[]).includes(c)?'checked':''} style="width:auto;display:inline;vertical-align:middle;margin-right:4px"> ${c}</label>`).join('')}</div>
 <label class="l">Zutaten (eine pro Zeile, Gruppen mit "## Name")</label><textarea id="ei" rows="9" placeholder="200 g Mehl&#10;2 EL Öl">${esc(s.id?ingText(r):'')}</textarea>
 <label class="l">Schritte (einer pro Zeile)</label><textarea id="es" rows="9">${esc(s.id?stps(r).join('\n'):'')}</textarea>
 <label class="l">Tipps (optional, eine pro Zeile)</label><textarea id="en" rows="3">${esc((r.notes||[]).join('\n'))}</textarea>
 <button class="btn" onclick="saveR('${s.id||''}')">Speichern</button><button class="btn sec" onclick="${s.id?`openR('${s.id}')`:'closeSh()'}">Abbrechen</button>`}
function saveR(id){const t=$('#et').value.trim();if(!t)return toast('Titel fehlt');const L=x=>$(x).value.split('\n').map(y=>y.trim()).filter(Boolean),old=id?rec(id):null,nid=id||'c'+uid();
 const c=[...document.querySelectorAll('.ec:checked')].map(x=>x.value),mins=+$('#em').value||null;
 const r={...(old||{difficulty:null,tags:[],equipment:[],nutrition:{calories:null,macros:{},micros:{}},image:'',url:''}),id:nid,title:t,citchen:c.length?c:['Hauptgericht'],
  meta:{...(old?.meta||{}),servings:{value:+$('#ep').value||1,unit:'Portionen'},times:{...(old?.meta?.times||{}),...(mins?{total:{value:mins,unit:'Min.'}}:{})}},
  ingredients:parseIng($('#ei').value),instructions:[{group:'',steps:L('#es')}],notes:L('#en')};
 if(mutate(D=>{const i=D.recipes.findIndex(x=>x.id==nid);i>=0?D.recipes[i]=r:D.recipes.unshift(r)})){toast('Gespeichert');openR(nid)}}
function shGen(){const f=iso(WS),t=iso(addD(WS,6));
 return`${hd('Einkaufsliste erzeugen')}<p class="mut">Alle Rezepte im gewählten Zeitraum werden zusammengerechnet. Gleiche Zutaten werden addiert, was du im Vorrat hast, wird abgezogen.</p>
 <div class="row"><div style="flex:1"><label class="l">Von</label><input type="date" id="gf" value="${f}"></div><div style="flex:1"><label class="l">Bis</label><input type="date" id="gt" value="${t}"></div></div>
 <div class="chips">${[1,2,3,4].map(n=>`<button class="chip" onclick="$('#gf').value='${f}';$('#gt').value='${iso(addD(WS,7*n-1))}'">${n==1?'1 Woche':n+' Wochen'}</button>`).join('')}</div>
 <label class="it" style="border:0"><input type="checkbox" id="gs" checked><span>Vorrat abziehen</span></label>
 <p class="mut">Manuell hinzugefügte Artikel bleiben erhalten, alte automatische Einträge werden ersetzt.</p>
 <button class="btn" onclick="doGen()">Erzeugen</button>`}
function doGen(){const f=$('#gf').value,t=$('#gt').value,s=$('#gs').checked;if(!f||!t||f>t)return toast('Zeitraum prüfen');let n=0;
 if(mutate(D=>{const l=computeShop(f,t,s);n=l.length;D.shop=[...D.shop.filter(i=>!i.a),...l]})){closeSh();T='shop';nav();toast(n+' Artikel auf der Liste')}}
function shMonth(){const y=MM.getFullYear(),m=MM.getMonth(),first=new Date(y,m,1),off=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate(),t=iso(new Date());let c=DN.map(d=>`<div class="hd">${d}</div>`).join('')+'<div></div>'.repeat(off);
 for(let d=1;d<=days;d++){const k=iso(new Date(y,m,d)),has=Object.values(D.plan[k]||{}).some(a=>a.length);c+=`<div class="${k==t?'t':''} ${has?'m':''}" onclick="WS=mon(pd('${k}'));closeSh();vm()">${d}</div>`}
 return`${hd(MN[m]+' '+y)}<div class="row"><button class="ib" onclick="MM=new Date(${y},${m-1},1);renderSh()">‹</button><span class="sp"></span><button class="ib" onclick="MM=new Date(${y},${m+1},1);renderSh()">›</button></div><div class="cal">${c}</div><p class="mut">Punkte markieren Tage mit geplanten Gerichten. Tippe auf einen Tag, um dorthin zu springen.</p>`}
function shSet(){const c=cfg(),m=MODE();
 return`${hd('Einstellungen')}<div class="card"><b>Geteilte Daten</b><p class="mut">Modus: <b>${m=='sync'?'Synchron mit GitHub':m=='ro'?'Nur Lesen (Token fehlt)':'Lokal auf diesem Gerät'}</b>${pending.length?' · '+pending.length+' Änderungen ausstehend':''}</p>
 <label class="l">GitHub-Benutzer</label><input id="co" value="${esc(c.owner||'')}"><label class="l">Repository</label><input id="cr" value="${esc(c.repo||'')}">
 <label class="l">Branch</label><input id="cb" value="${esc(c.branch)}"><label class="l">Token (fine-grained, nur dieses Repo, Contents: Read &amp; write)</label><input id="ct" type="password" value="${esc(c.token||'')}" placeholder="github_pat_…">
 <button class="btn" onclick="saveCfg()">Speichern &amp; verbinden</button></div>
 <div class="card"><b>Backup</b><div class="row"><button class="btn sec sm" onclick="expD()">Daten exportieren</button><label class="btn sec sm">Importieren<input type="file" accept=".json" hidden onchange="impD(this)"></label></div></div>
 <p class="mut">Rezepte aus rezepte.json: ${BASE.length} · eigene: ${D.recipes.length}</p>`}
function saveCfg(){const c={owner:$('#co').value.trim(),repo:$('#cr').value.trim(),branch:$('#cb').value.trim()||'main',token:$('#ct').value.trim(),path:'data.json'};localStorage.setItem('cfg',JSON.stringify(c));pending=[];closeSh();toast('Verbinde…');pull().then(()=>{dirty();renderMain();toast(MODE()=='sync'?'Verbunden':'Gespeichert')})}
function expD(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(D,null,1)],{type:'application/json'}));a.download='data.json';a.click()}
function impD(el){const f=el.files[0];if(!f)return;f.text().then(t=>{const n=norm(JSON.parse(t));if(confirm('Aktuelle Daten durch Import ersetzen?')&&mutate(X=>{Object.keys(n).forEach(k=>D[k]=n[k])})){closeSh();toast('Importiert')}}).catch(e=>toast('Fehler: '+e))}

/* ---------- Rendering ---------- */
function nav(){$('#nav').innerHTML=[['rec','Rezepte','book'],['plan','Plan','cal'],['shop','Einkauf','cart'],['pan','Vorrat','box']].map(([k,l,i])=>`<button class="${k==T?'on':''}" onclick="T='${k}';nav()">${ico(i)}${l}${k=='shop'&&D.shop.filter(x=>!x.done).length?`<span class="bg">${D.shop.filter(x=>!x.done).length}</span>`:''}</button>`).join('');renderMain();scrollTo(0,0)}
function vm(){renderMain()}
function renderMain(){const y=scrollY;$('#main').innerHTML=({rec:vRec,plan:vPlan,shop:vShop,pan:vPan})[T]();
 const b=$('#nav button:nth-child(3)');if(b){const n=D.shop.filter(x=>!x.done).length;b.querySelector('.bg')?.remove();if(n)b.insertAdjacentHTML('beforeend',`<span class="bg">${n}</span>`)}scrollTo(0,y)}
async function init(){
 try{const c=localStorage.getItem(MODE()=='local'?'local':'cache');if(c)D=norm(JSON.parse(c))}catch(e){}
 nav();
 try{const r=await fetch('rezepte.json');BASE=(await r.json()).map(x=>({...x,id:'b'+hash(x.title)}));dirty()}catch(e){toast('rezepte.json nicht gefunden')}
 if(MODE()!='local'||!localStorage.getItem('local'))await pull();setSt(MODE()=='sync'?'ok':'',MODE());dirty();nav();
 setInterval(async()=>{if(MODE()=='local'||pending.length||busy||SH&&SH.t!='detail')return;if(await pull()){renderMain();if(SH)renderSh()}},25000);
 document.addEventListener('visibilitychange',async()=>{if(!document.hidden&&MODE()!='local'&&!pending.length&&!busy&&!SH&&await pull())renderMain()});
 if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})}
init();
