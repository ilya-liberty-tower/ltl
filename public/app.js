/* Grafik dostaw Liberty Tower: cały kod strony.
   Układ pliku: 1 narzędzia, 2 stan i uprawnienia, 3 wolne okna, 4 połączenie z serwerem, 5 rysowanie widoków,
   6 formularze, 7 komunikaty, 8 przeciąganie, 9 kliknięcia, 10 start i przykład. Zasady zapisu pilnuje src/server.js. */
'use strict';
{
/* ========== 1. Małe narzędzia ========== */
const $=(q,r=document)=>r.querySelector(q), $$=(q,r=document)=>[...r.querySelectorAll(q)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const keep=(k,v)=>{try{if(v===undefined)return localStorage.getItem('dostawy.'+k);localStorage.setItem('dostawy.'+k,v)}catch{return null}}; /* ostatni widok na tym urządzeniu */
const plural=(n,a,b,c)=>n+' '+(n===1?a:n%10>1&&n%10<5&&(n%100<12||n%100>14)?b:c);
const list=(a,and=' i ')=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+and+a.at(-1);

/* Daty jako "RRRR-MM-DD", godziny jako minuty od północy. Zegar zawsze według czasu budowy, nie telefonu. */
const ZONE='Europe/Warsaw';
const WD=['nd.','pn.','wt.','śr.','czw.','pt.','sob.'],MO=['sty','lut','mar','kwi','maj','cze','lip','sie','wrz','paź','lis','gru'];
const D=d=>new Date(d+'T12:00Z'), iso=x=>x.toISOString().slice(0,10);
const add=(d,n)=>{const x=D(d);x.setUTCDate(x.getUTCDate()+n);return iso(x)};
const dow=d=>D(d).getUTCDay(), monday=d=>add(d,-((dow(d)+6)%7));
const dm=d=>D(d).getUTCDate()+' '+MO[D(d).getUTCMonth()], day=d=>WD[dow(d)]+' '+dm(d), dmy=d=>dm(d)+' '+d.slice(0,4);
const hm=m=>String(m/60|0).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const span=j=>hm(j.start)+'–'+hm(j.end);
const len=m=>[m>=60?(m/60|0)+' h':'',m%60?m%60+' min':''].filter(Boolean).join(' ');
const hrs=m=>String(Math.round(m/6)/10).replace('.',',')+' h';
const abs=(d,m=0)=>Date.parse(d+'T00:00Z')/6e4+m;
const clock=new Intl.DateTimeFormat('en-CA',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const siteNow=()=>{const p={};for(const x of clock.formatToParts(new Date()))p[x.type]=x.value;return{d:`${p.year}-${p.month}-${p.day}`,m:p.hour*60+ +p.minute}};
const nowAbs=()=>{const n=siteNow();return abs(n.d,n.m)};
const idOk=s=>typeof s==='string'&&/^[\w-]{1,40}$/.test(s), dateOk=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(D(d));

/* Kolory firm: kolejność dobrana tak, żeby sąsiednie odróżniała też osoba z daltonizmem. */
const PAL=['#1f6fe0','#f26b1d','#00a383','#f0b400','#c92f7f','#3f7d16','#6a45d8','#c8321f','#12b5d8','#9c5b14','#f48fb1','#2f45b0','#a6cf3a','#9a1f63','#ff9f6b','#00766a'];
const hexOk=c=>/^#[0-9a-f]{6}$/i.test(c)?c:'#8a949b';
const lum=h=>{const[r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
const inkOn=h=>1.05/(lum(h)+.05)>(lum(h)+.05)/.0577?'#fff':'#13171a';
const paint2=c=>`--c:${c};--t:${inkOn(c)}`;
const svg=d=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const IX=svg('M6 6l12 12M18 6L6 18'),IL=svg('M15 5l-7 7 7 7'),IR=svg('M9 5l7 7-7 7'),IP=svg('M12 5v14M5 12h14'),IM=svg('M5 12h14'),IU=svg('M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20c1.2-3.6 4-5.2 7.5-5.2s6.3 1.6 7.5 5.2'),IF=svg('M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3'),IZ=svg('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5');
const VEH=['Bus do 3,5 t','Solówka','Tir z naczepą','HDS','Betonomieszarka','Pompa do betonu','Niskopodwozie','Wywrotka','Inny pojazd'];
/* Miejsca na placu: bramy, dźwigi wieżowe i windy. Każde ma w grafiku własny pas. */
const KINDS={gate:{one:'Brama',many:'Bramy',tab:'Bramy',add:'Dodaj bramę',none:'bram'},crane:{one:'Dźwig',many:'Dźwigi wieżowe',tab:'Dźwigi',add:'Dodaj dźwig',none:'dźwigów'},lift:{one:'Winda',many:'Windy transportowe',tab:'Windy',add:'Dodaj windę',none:'wind'}};
const ORDER=['gate','crane','lift'];
const NEED={crane:'potrzebny dźwig wieżowy',lift:'potrzebna winda transportowa'};
const PINS={tip:'Wskazówka dla kierowcy',warn:'Uwaga',info:'Informacja'}; /* rodzaje punktów na planie placu */
const mailOk=v=>/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(v||'');
const GEAR=[{id:'c1',kind:'crane',name:'Dźwig 1'},{id:'c2',kind:'crane',name:'Dźwig 2'},{id:'l1',kind:'lift',name:'Winda 1'},{id:'l2',kind:'lift',name:'Winda 2'}].map(g=>({...g,types:[]}));

/* ========== 2. Stan strony ========== */
const DEF={open:360,close:1080,step:30,days:[1,2,3,4,5,6],gates:[{id:'g1',name:'Brama 1'},{id:'g2',name:'Brama 2'}],notice:24,cutoff:60,contact:'',mail:'',vehicles:VEH,gearOpen:false};
const num=(v,a,b,d)=>v!==''&&Number.isFinite(+v)?Math.min(b,Math.max(a,Math.round(+v))):d;
const texts=(a,n,l)=>[...new Set((Array.isArray(a)?a:[]).filter(t=>typeof t==='string'&&t.trim()).map(t=>t.trim().slice(0,l)))].slice(0,n);
function cleanCfg(c){
  c={...DEF,...c};
  let open=num(c.open,0,1380,360),close=num(c.close,60,1440,1080);if(close-open<60){open=360;close=1080}
  const gates=(Array.isArray(c.gates)?c.gates:[]).filter(g=>g&&idOk(g.id)).slice(0,12).map(g=>({id:g.id,name:String(g.name||'Brama').slice(0,40)}));
  const days=(Array.isArray(c.days)?c.days:[]).map(Number).filter(n=>n>=0&&n<7),v=texts(c.vehicles,24,40);
  return{open,close,step:[15,30,60].includes(+c.step)?+c.step:30,days:days.length?days:DEF.days,gates:gates.length?gates:DEF.gates,notice:num(c.notice,0,336,24),cutoff:num(c.cutoff,0,2880,60),contact:String(c.contact||'').slice(0,80),mail:String(c.mail||'').slice(0,120),vehicles:v.length?v:VEH,gearOpen:c.gearOpen===true};
}
/* Etap: od kiedy obowiązuje, jakie miejsca działają na placu, plany z punktami (x, y to ułamek szerokości i wysokości rysunku). */
function cleanStage(x){
  const seen=new Set(),places=(Array.isArray(x.places)?x.places:[]).filter(p=>p&&idOk(p.id)&&ORDER.includes(p.kind)&&!seen.has(p.id)&&seen.add(p.id)).slice(0,30).map(p=>({id:p.id,kind:p.kind,name:String(p.name||KINDS[p.kind].one).slice(0,40),types:p.kind==='gate'?texts(p.types,24,40):[]}));
  const unit=v=>Math.min(1,Math.max(0,v)),pins=a=>(Array.isArray(a)?a:[]).filter(q=>q&&idOk(q.id)&&Object.hasOwn(PINS,q.t)&&Number.isFinite(q.x)&&Number.isFinite(q.y)).slice(0,60).map(q=>({id:q.id,t:q.t,x:unit(q.x),y:unit(q.y),ref:idOk(q.ref)?q.ref:'',text:String(q.text||'').slice(0,300)}));
  const plans=(Array.isArray(x.plans)?x.plans:[]).filter(p=>p&&typeof p.id==='string'&&(S.demo?p.url:/^[\w-]{8,80}$/.test(p.id))).slice(0,20).map(p=>({id:String(p.id),url:S.demo?p.url:'/api/files/'+p.id,name:String(p.name||'').slice(0,80),w:num(p.w,1,9999,1600),h:num(p.h,1,9999,1130),pins:pins(p.pins)}));
  return{id:x.id,name:String(x.name||'Etap').slice(0,60),from:dateOk(x.from)?x.from:'',note:String(x.note||'').slice(0,400),places,plans};
}
const S={cfg:cleanCfg(),companies:[],people:[],admins:[],jobs:[],byDay:new Map(),drivers:new Map(),raw:[],stages:[],got:{},off:[],me:{id:null,owner:false,write:null},
  store:null,assets:null,demo:false,role:'admin',view:'dzien',date:'',only:'',group:'gate',stage:'',pi:0,pin:'',up:null,base:'',err:'',slow:false,q:'',draft:null};
function setStages(){ /* pierwszy etap zawsze istnieje: dopóki nikt go nie zapisze, powstaje z bram ustawionych wcześniej */
  let L=S.raw.map(cleanStage).sort((a,b)=>a.from<b.from?-1:a.from>b.from?1:0);const first=L.find(s=>!s.from&&s.id==='base')||L.find(s=>!s.from);
  L=L.filter(s=>s.from||s===first);
  if(!first)L.unshift({id:'base',name:'Etap 1',from:'',note:'',plans:[],places:[...S.cfg.gates.map(g=>({...g,kind:'gate',types:[]})),...GEAR],blank:true});
  S.stages=L;
}
setStages();
const co=id=>S.companies.find(c=>c.id===id)||{id,name:'Usunięta firma',color:'#8a949b'};
const job=id=>S.jobs.find(j=>j.id===id);
const person=()=>S.people.find(p=>p.id===S.me.id);
const isAdmin=()=>S.demo?S.role==='admin':S.me.owner||S.admins.some(a=>a.id===S.me.id);
/* Gość z linkiem widzi grafik, a po podaniu swoich danych rezerwuje sam. Te same zasady sprawdza serwer. */
const canWrite=()=>S.demo||!!S.store&&S.me.write===true;
const canBook=()=>S.demo||!!S.store;
const meNow=()=>S.demo?S.people.find(p=>p.company===S.role):person();
const myCo=()=>S.demo?(S.role==='admin'?'':S.role):meNow()?.company||'';
const own=j=>isAdmin()||!!myCo()&&j.company===myCo();
const canGear=()=>isAdmin()||S.cfg.gearOpen;
const ready=()=>S.demo||!!(S.got.deliveries&&S.got.config&&S.got.stages)||S.slow&&!!S.have;

const stageAt=d=>S.stages.findLast(s=>s.from<=d)||S.stages[0];
const placesAt=(d,k)=>stageAt(d).places.filter(p=>!k||p.kind===k);
const exists=(id,d)=>stageAt(d).places.some(p=>p.id===id);
const place=(id,d)=>(d?stageAt(d).places.find(p=>p.id===id):null)||S.stages.flatMap(s=>s.places).find(p=>p.id===id)||[...S.cfg.gates.map(g=>({...g,kind:'gate',types:[]})),...GEAR].find(p=>p.id===id)||{id,kind:'gate',name:'Usunięte miejsce',types:[]};
const takes=(id,d,veh)=>{const p=place(id,d);return!veh||!p.types.length||p.types.includes(veh)};
const ids=j=>[j.gate,...(Array.isArray(j.gear)?j.gear:[])].filter(Boolean);
const where=j=>{const a=ids(j),all=placesAt(j.date),g=placesAt(j.date,'gate');
  if(j.kind==='block'&&a.length>1){if(all.every(p=>a.includes(p.id)))return'cały plac';if(a.length===g.length&&g.every(p=>a.includes(p.id)))return'wszystkie bramy'}
  return a.map(id=>place(id,j.date).name).join(', ')};
const future=j=>abs(j.date,j.end)>nowAbs();
const canEdit=j=>canWrite()&&(isAdmin()||j.kind!=='block'&&!!myCo()&&j.company===myCo()&&(S.demo||j.by===S.me.id||person()?.ok===true)&&(!!j.gate||canGear())&&abs(j.date,j.start)-nowAbs()>=S.cfg.cutoff);
/* Kto rezerwuje: dane zapisane przy rezerwacji, a w starszych wpisach dane osoby z listy */
const contact=j=>{const d=S.drivers.get(j.id);if(d&&(d.name||d.tel||d.mail))return d;const p=S.people.find(p=>p.id===j.by);return p&&p.company===j.company?{name:p.name,tel:p.phone||'',mail:p.mail||''}:null};
const missing=j=>{if(!j.gate)return[];const d=S.drivers.get(j.id)||{};return[!j.vehicle&&'typ transportu',!d.plate&&'nr rejestracyjny',!d.phone&&'telefon kierowcy',(j.km===''||j.km==null)&&'odległość'].filter(Boolean)};
const lacks=j=>j.kind!=='block'&&canWrite()&&own(j)&&abs(j.date,j.start)>nowAbs()&&missing(j).length>0;
/* Co trzeba poprawić: miejsce zniknęło w tym etapie, brama nie przyjmuje takiego transportu, brak przydzielonego dźwigu. */
const clash=j=>{if(j.kind==='block'||!future(j))return'';const gone=ids(j).find(id=>!exists(id,j.date));if(gone)return place(gone).name+' nie działa w etapie: '+stageAt(j.date).name;return j.gate&&!takes(j.gate,j.date,j.vehicle)?place(j.gate,j.date).name+' nie przyjmuje: '+j.vehicle:''};
const waits=j=>j.kind!=='block'&&(j.need==='crane'||j.need==='lift')&&future(j)&&!ids(j).some(id=>place(id,j.date).kind===j.need)?(j.need==='crane'?'Czeka na dźwig':'Czeka na windę'):'';

/* ========== 3. Wolne okna ========== */
const floorS=m=>Math.floor(m/S.cfg.step)*S.cfg.step, ceilS=m=>Math.ceil(m/S.cfg.step)*S.cfg.step;
const works=d=>S.cfg.days.includes(dow(d));
const jobsOn=(d,id,skip)=>(S.byDay.get(d)||[]).filter(j=>(!id||ids(j).includes(id))&&j.id!==skip);
const shown=d=>{const a=stageAt(d).places,x=[...new Set(jobsOn(d).filter(j=>j.kind!=='block').flatMap(ids))].filter(id=>!a.some(p=>p.id===id)).map(id=>place(id));
  return ORDER.flatMap(k=>S.group==='all'||S.group===k?[...a,...x].filter(p=>p.kind===k):[])};
const openFrom=()=>isAdmin()?nowAbs()-S.cfg.step+1:nowAbs()+S.cfg.notice*60;
const inTime=(d,s)=>abs(d,s)>=openFrom();
const fits=(d,id,s,e,skip)=>works(d)&&s>=S.cfg.open&&e<=S.cfg.close&&exists(id,d)&&!jobsOn(d,id,skip).some(j=>j.start<e&&s<j.end);
function windows(d,id){ /* dzieli dzień w jednym miejscu na: minione, za późno na rezerwację, wolne */
  if(!works(d)||!exists(id,d))return[];
  const n=nowAbs()-abs(d),past=floorS(n),from=isAdmin()?past:ceilS(n+S.cfg.notice*60),out=[];
  let t=S.cfg.open;
  const cut=(s,e)=>{if(e<=s)return;const a=Math.min(e,Math.max(s,past)),b=Math.min(e,Math.max(a,from));
    if(a>s)out.push({k:'past',s,e:a});if(b>a)out.push({k:'late',s:a,e:b});if(e>b)out.push({k:'free',s:b,e})};
  for(const j of jobsOn(d,id)){cut(t,Math.min(j.start,S.cfg.close));t=Math.max(t,j.end)}
  cut(t,S.cfg.close);return out;
}
const freeMin=(d,id)=>(id?[id]:shown(d).map(p=>p.id)).reduce((a,x)=>a+windows(d,x).reduce((b,w)=>b+(w.k==='free'?w.e-w.s:0),0),0);
const freeTxt=m=>m?'wolne '+hrs(m):'brak wolnych okien';
/* Obciążenie dnia: jaka część czasu pokazanych miejsc jest już zajęta */
const load=d=>{const P=shown(d),T=P.length*(S.cfg.close-S.cfg.open),b=P.reduce((a,p)=>a+jobsOn(d,p.id).reduce((x,j)=>x+Math.max(0,Math.min(j.end,S.cfg.close)-Math.max(j.start,S.cfg.open)),0),0);return T?Math.min(100,Math.round(100*b/T)):0};
/* Wybór terminu "p": tryb (dostawa, sam sprzęt, blokada), dzień, długość, brama, dźwigi i windy, typ transportu. */
const targets=(t,d)=>t==='all'?placesAt(d).map(p=>p.id):t==='gates'?placesAt(d,'gate').map(p=>p.id):(Array.isArray(t)?t:[t]).filter(id=>exists(id,d));
const gatesFor=(p,d)=>exists(p.gate,d)?[p.gate]:placesAt(d,'gate').map(x=>x.id);
function fit(p,d,s){ /* co dokładnie zajmie rezerwacja o tej godzinie; null = nie mieści się */
  const e=s+p.dur,ok=id=>fits(d,id,s,e,p.skip);
  if(!inTime(d,s))return null;
  if(p.mode==='block'){const t=targets(p.target,d);return t.length&&t.every(ok)?{gate:'',gear:t}:null}
  if(!p.gear.every(ok))return null;
  if(p.mode==='gear')return p.gear.length?{gate:'',gear:p.gear}:null;
  const g=gatesFor(p,d).find(id=>takes(id,d,p.veh)&&ok(id));return g?{gate:g,gear:p.gear}:null;
}
function starts(p,d){ /* godziny, które mieszczą całą rezerwację */
  if(!works(d))return[];
  const use=p.mode==='block'?targets(p.target,d):[...(p.mode==='gear'?[]:gatesFor(p,d)),...p.gear],T=new Set();
  for(const j of jobsOn(d,'',p.skip))if(ids(j).some(i=>use.includes(i)))T.add(j.end);
  for(let s=S.cfg.open;s<S.cfg.close;s+=S.cfg.step)T.add(s);
  return[...T].filter(s=>s>=S.cfg.open&&s+p.dur<=S.cfg.close).sort((a,b)=>a-b).map(s=>({s,at:fit(p,d,s)}));
}
function nextFree(p,d){for(let i=0;i<60;i++,d=add(d,1)){const h=starts(p,d).find(x=>x.at);if(h)return{date:d,...h}}return null}
const slotOf=p=>({date:p.date,start:p.start,end:p.start+p.dur,...fit(p,p.date,p.start)});
const weekDays=d=>{const m=monday(d);return[0,1,2,3,4,5,6].map(i=>add(m,i)).filter(x=>works(x)||jobsOn(x).length)};
const workday=d=>{for(let i=0;i<8&&!works(d);i++)d=add(d,1);return d};

/* ========== 4. Dane: wspólna baza albo przykład w pamięci ========== */
async function api(path,data,method=data===undefined?'GET':'POST'){
  const file=data instanceof Blob,r=await fetch('/api/'+path,method==='GET'?{}:{method,headers:{'content-type':file?data.type:'application/json'},body:data===undefined?undefined:file?data:JSON.stringify(data)});
  const v=await r.json().catch(()=>({}));if(!r.ok)throw{say:v.say||'Błąd serwera. Spróbuj ponownie.',code:v.code,status:r.status};return v;
}
/* Serwer wysyła na start cały stan, a potem każdą zmianę na żywo. Zapis zawsze sprawdza serwer. */
function webStore(){
  const T={},L=[];let ws=null,from='',tries=0,fresh=false,timer=0,beat=0,ver='';
  const rows=l=>Object.entries(T[l.c]||{}).map(([id,v])=>({...v,id})).filter(r=>!l.from||r.date>=l.from);
  const tell=c=>{for(const l of[...L])if(!c||l.c===c)l.next(rows(l),fresh)};
  const set=(p,d)=>{const[c,id]=p.split('/');T[c]??={};if(d)T[c][id]=d;else delete T[c][id];tell(c)};
  const take=m=>{for(const k in T)delete T[k];Object.assign(T,m.d);fresh=true;tries=0;S.err='';S.slow=false;if(ver&&ver!==m.me.v)newer();ver=m.me.v;tell();soon()};
  const newer=()=>{if(!sheet.open&&!zoom.open)location.reload();else toast('Jest nowa wersja strony. Odświeży się po zamknięciu formularza'),sheet.addEventListener('close',()=>setTimeout(()=>sheet.open||location.reload(),300))};
  function open(){
    clearTimeout(timer);clearInterval(beat);let seen=Date.now();const s=ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/api/ws?from=${from}`);
    s.onmessage=e=>{seen=Date.now();if(e.data==='pong')return;const m=JSON.parse(e.data);if(m.t==='all')take(m);else if(m.t==='set')set(m.c+'/'+m.i,m.d)};
    s.onclose=e=>{if(ws!==s)return;clearInterval(beat);if(e.code===4001)return location.reload();if(++tries>2){S.err='offline';soon()}timer=setTimeout(retry,Math.min(15000,600*2**tries)+Math.random()*600)};
    beat=setInterval(()=>{if(Date.now()-seen>70000)s.close();else if(s.readyState===1)s.send('ping')},25000);
  }
  /* gdy sieć blokuje podgląd na żywo, stan pobiera się co kilkanaście sekund */
  async function retry(){const f=from;try{const m=await api('state?from='+f);if(f===from)take(m)}catch(e){if(e.status===401)return location.reload()}open()}
  const send=(op,path,data)=>api('write',{op,path,data}).then(r=>set(path,r.d));
  return{
    watch(c,f,next){const l={c,from:f,next};L.push(l);if(f&&(!from||f<from)){from=f;if(ws?.readyState===1)ws.send(JSON.stringify({from}))}
      if(!ws){ws={};setTimeout(open,0)}else if(fresh)queueMicrotask(()=>L.includes(l)&&next(rows(l),true));return()=>L.splice(L.indexOf(l),1)},
    put:(p,v)=>send('put',p,v),patch:(p,v)=>send('patch',p,v),del:p=>send('del',p),
    dayOf:async d=>rows({c:'deliveries'}).filter(j=>j.date===d),lock:async()=>true,again(){tries=0;clearTimeout(timer);retry()}
  };
}
function memStore(T){
  const L=[],tell=c=>L.filter(l=>l.c===c).forEach(l=>l.next(Object.entries(T[c]||{}).map(([id,v])=>({...v,id})),true));
  const at=p=>{const[c,id]=p.split('/');T[c]??={};return[c,id]};
  return{
    watch(c,from,next){const l={c,next};L.push(l);queueMicrotask(()=>tell(c));return()=>L.splice(L.indexOf(l),1)},
    async put(p,v){const[c,id]=at(p);T[c][id]={...v};tell(c)},async patch(p,v){const[c,id]=at(p);T[c][id]={...T[c][id],...v};tell(c)},
    async del(p){const[c,id]=at(p);delete T[c][id];tell(c)},
    async dayOf(d){return Object.entries(T.deliveries).map(([id,v])=>({...v,id})).filter(j=>j.date===d)},async lock(){return true}
  };
}
function listen(){
  S.off.forEach(f=>f());S.off=[];S.got={};S.have=false;S.err='';
  const fail=e=>{S.err=e?.code||'unavailable';soon()};
  const on=(col,from,fn)=>S.off.push(S.store.watch(col,from,(rows,fresh)=>{fn(rows);if(col==='deliveries')S.have=true;if(fresh){S.got[col]=true;if(col==='deliveries')S.slow=false}soon()},fail));
  on('config',null,r=>{S.cfg=cleanCfg(r.find(x=>x.id==='site'));setStages()});
  on('stages',null,r=>{S.raw=r;setStages()});
  on('companies',null,r=>S.companies=r.map(c=>({id:c.id,name:String(c.name||'Bez nazwy'),color:hexOk(c.color)})).sort((a,b)=>a.name.localeCompare(b.name,'pl')));
  on('people',null,r=>S.people=r.sort((a,b)=>String(a.name).localeCompare(String(b.name),'pl')));on('admins',null,r=>S.admins=r);
  on('drivers',S.base,r=>S.drivers=new Map(r.map(x=>[x.id,x])));
  on('deliveries',S.base,r=>{
    S.jobs=r.map(j=>({...j,gate:idOk(j.gate)?j.gate:'',gear:(Array.isArray(j.gear)?j.gear:[]).filter(idOk).slice(0,30)}))
      .filter(j=>dateOk(j.date)&&ids(j).length&&Number.isInteger(j.start)&&Number.isInteger(j.end)&&j.start>=0&&j.end>j.start&&j.end<=1440);
    S.byDay=new Map();for(const j of S.jobs)if(j.status!=='off'){S.byDay.has(j.date)||S.byDay.set(j.date,[]);S.byDay.get(j.date).push(j)}
    for(const a of S.byDay.values())a.sort((x,y)=>x.start-y.start||x.end-y.end)});
}
async function connect(){
  setTimeout(()=>{if(!ready()&&!S.err){S.slow=true;soon()}},10000);
  let me;try{me=await api('me')}catch{S.err='offline';soon();return setTimeout(connect,4000)}
  S.region=me.region;if(me.role==='none'){S.err=S.shut=me.setup?'setup':location.hash==='#zly-link'?'zly':'link';return soon()}
  S.err='';S.me={id:me.id,owner:me.role==='admin',write:me.role==='guest'?null:true};
  if(S.me.owner){S.assets={upload:b=>api('files',b),delete:id=>api('files/'+id,undefined,'DELETE')};api('link').then(r=>{S.link=r.link;soon()},()=>{})}
  S.live=webStore();if(!S.demo){S.store=S.live;listen()}
}

/* Zapis terminu: najpierw szybkie sprawdzenie na miejscu, ostatecznie rozstrzyga serwer. */
async function reserve(id,t,write){
  const use=ids(t);
  for(const g of [...use].sort())if(!await S.store.lock(g+'.'+t.date,4000+use.length*700))throw{say:'Ktoś właśnie rezerwuje to samo miejsce. Spróbuj za chwilę.'};
  const hit=(await S.store.dayOf(t.date)).find(o=>o.id!==id&&o.status!=='off'&&o.start<t.end&&t.start<o.end&&ids(o).some(g=>use.includes(g)));
  if(hit)throw{say:`To okno jest już zajęte: ${place(ids(hit).find(g=>use.includes(g)),t.date).name}, ${hit.kind==='block'?'blokada':co(hit.company).name}, ${span(hit)}. Wybierz inną godzinę.`};
  await write();
}
const why=e=>e?.say||({invalid_argument:'Nie masz uprawnień do tego zapisu. Poproś administratora o dostęp do edycji.',quota_exceeded:'Baza jest pełna. Administrator musi usunąć stare dane.',resource_exhausted:'Za dużo zapisów naraz. Spróbuj za chwilę.'})[e?.code]||'Brak połączenia. Nic nie zapisano, spróbuj ponownie.';

const same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
async function moveJob(j,t){
  const old={date:j.date,gate:j.gate,gear:j.gear,start:j.start,end:j.end,need:j.need||'',notice:j.notice||null};
  const moved=t.date!==j.date||t.start!==j.start||t.end!==j.end||t.gate!==j.gate,v={date:t.date,gate:t.gate,gear:t.gear,start:t.start,end:t.end,need:old.need,notice:null};
  if(j.kind!=='block'&&!canGear()&&j.gear.length){v.gear=[];v.need=old.need||place(j.gear[0],j.date).kind} /* sprzęt przydziela administrator, więc po zmianie terminu dostawa znów na niego czeka */
  if(isAdmin()&&j.kind!=='block'&&j.company!==myCo()){
    const was=old.notice?.t==='moved'?old.notice:null;
    if(moved){const w=was||{t:'moved',date:j.date,gate:j.gate,start:j.start,end:j.end};v.notice=w.date===t.date&&w.start===t.start&&w.gate===t.gate?null:w}
    else v.notice=was||(same(t.gear,j.gear)?old.notice:{t:'gear'});
  }
  const save=x=>reserve(j.id,x,async()=>{await S.store.patch('deliveries/'+j.id,x);if(x.date!==j.date||x===old)S.drivers.has(j.id)&&await S.store.patch('drivers/'+j.id,{date:x.date})});
  await save(v);
  toast(`${moved?'Przeniesiono':'Zapisano'}: ${day(v.date)}, ${span(v)}, ${where({...v,kind:j.kind})}`,()=>save(old),'Przywrócono poprzedni stan');
}
async function cancelJob(j){
  const back=()=>{const{id,...v}=j;return v};
  if(j.kind==='block'){await S.store.del('deliveries/'+j.id);return toast('Blokada usunięta',()=>reserve(j.id,j,()=>S.store.put('deliveries/'+j.id,back())),'Blokada przywrócona')}
  const notice=isAdmin()&&j.company!==myCo()?{t:'off'}:null;
  await S.store.patch('deliveries/'+j.id,{status:'off',notice});
  toast(j.gate?'Dostawa odwołana':'Rezerwacja odwołana',()=>reserve(j.id,j,()=>S.store.patch('deliveries/'+j.id,{status:'on',notice:j.notice||null})),'Przywrócono');
}

/* ========== 5. Rysowanie ========== */
const main=$('#main'),V=$('#v'),sheet=$('#sheet');
const wide=()=>innerWidth>=680;
let raf=0;const soon=()=>{raf||=requestAnimationFrame(()=>{raf=0;paint()})};
function put(el,html){ /* podmienia tylko to, co się zmieniło, i nie gubi zaznaczenia */
  if(el._h===html)return;const a=document.activeElement,k=el.contains(a)&&a.dataset.k;
  el.innerHTML=el._h=html;if(k)$(`[data-k="${CSS.escape(k)}"]`,el)?.focus({preventScroll:true});
}
const GATE=['setup','link','zly'];
function paint(){if(drag?.on)return;const shut=!S.demo&&GATE.includes(S.err);document.body.classList.toggle('shut',shut);if(shut){put($('#note'),'');return paintHello()}if(zoom.open)zPins();paintTop();paintNote();({dzien:paintDay,tydzien:()=>paintWeek(),lista:paintList,plac:paintPlac,panel:paintPanel})[S.view]();if(sheet.open&&Q.pick)paintPick()}

function paintTop(){
  const m=$('#me'),A=isAdmin(),R=canWrite(),c=R&&myCo()&&co(myCo());
  m.hidden=!(S.demo||S.got.people&&S.got.admins);
  put(m,A?`<i>${IU}</i><span>Administrator</span>`:!R?`<i>${IU}</i><span>${esc(meNow()?.name||'Gość')}</span>`:c?`<i style="${paint2(c.color)}">${esc(short(c.name,2).toUpperCase())}</i><span>${esc(c.name)}</span>`:'<span style="padding-inline:12px">Dołącz do budowy</span>');
  m.setAttribute('aria-label',A?'Administrator, otwórz panel':!R?'Gość, podaj lub zmień swoje dane':c?c.name+', zmień swoje dane':'Dołącz do budowy');
  $('#navPanel').hidden=!A;$('.plus').hidden=!canBook();$('#nav [data-v=lista]').hidden=!R;
  const todo=S.jobs.filter(j=>A?j.status!=='off'&&(waits(j)||clash(j)):myCo()&&j.company===myCo()&&j.notice).length;
  put($('#navList'),(A?'Lista':'Moje')+(todo?`<em aria-label="${A?'do załatwienia: '+todo:plural(todo,'zmiana','zmiany','zmian')+' od administratora'}">${todo}</em>`:''));
  $$('#nav [data-v]').forEach(b=>b.dataset.v===S.view?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  const W=weekDays(S.date),mon=monday(S.date),last=W.at(-1)||add(mon,5),first=W[0]||mon,today=siteNow().d,cal=S.view==='dzien'||S.view==='tydzien';
  const home=workday(today);document.body.classList.toggle('cal',cal);$('#bar').hidden=!cal&&!wide();$('#bar').classList.toggle('off',!cal);
  $('#today').hidden=S.view==='dzien'?S.date===home:mon===monday(home);
  put($('#range'),(first.slice(0,7)===last.slice(0,7)?D(first).getUTCDate():dm(first))+' – '+dm(last));
  const el=$('#days');el.className=S.view==='dzien'?'':'chips';
  if(S.view==='dzien')put(el,W.map(d=>{
    const P=shown(d),cap=Math.max(1,P.length)*(S.cfg.close-S.cfg.open),js=P.flatMap(p=>jobsOn(d,p.id));
    return`<button class="tab${d===today?' now':''}" data-do="day" data-d="${d}" data-k="t${d}"${d===S.date?' aria-current="date"':''} aria-label="${day(d)}, zajęte ${load(d)}%"><span>${WD[dow(d)]}</span><b>${D(d).getUTCDate()}</b><i>${js.map(j=>`<u style="--c:${j.kind==='block'?'#8a949b':co(j.company).color};width:${100*(j.end-j.start)/cap}%"></u>`).join('')}</i></button>`}).join(''));
  else{const L=S.view==='tydzien'?S.companies.filter(c=>c.id===S.only||W.some(d=>jobsOn(d).some(j=>j.company===c.id))):S.view==='lista'&&A?S.companies:[];
    el.hidden=!L.length;
    put(el,L.length?`<button class="chip" data-do="only" data-c="" data-k="c" aria-pressed="${!S.only}">Wszystkie</button>`+L.map(c=>`<button class="chip" data-do="only" data-c="${esc(c.id)}" data-k="c${esc(c.id)}" aria-pressed="${S.only===c.id}"><i style="--c:${c.color}"></i>${esc(c.name)}</button>`).join(''):'')}
  if(S.view==='dzien')el.hidden=false;
  /* przełącznik: bramy, dźwigi, windy, oraz skrót do etapu, który obowiązuje w tym dniu */
  const g=$('#grp'),K=ORDER.filter(k=>S.stages.some(s=>s.places.some(p=>p.kind===k))),st=stageAt(S.date);g.hidden=!cal;
  put(g,`<div role="group" aria-label="Co pokazać">${K.map(k=>[k,KINDS[k].tab]).concat(K.length>1?[['all','Wszystko']]:[]).map(([k,t])=>`<button data-do="group" data-g="${k}" data-k="g${k}" aria-pressed="${S.group===k}">${t}</button>`).join('')}</div><button class="stl" data-do="stage" data-id="${esc(st.id)}" data-k="stl" aria-label="Plan placu: ${esc(st.name)}"><span>${esc(st.name)}</span>${IR}</button>`);
}

/* Ekran wejścia: bez ważnego linku strona nie pokazuje żadnych danych */
function paintHello(){
  const demo='<button class="b" data-do="demo">Zobacz przykład</button>';
  put(V,'<div class="hello">'+(S.err==='setup'?'<h2>Strona jest gotowa do pracy</h2><p>Ustaw hasło administratora. Od tej chwili tylko z nim będzie można zmieniać etapy, firmy i ustawienia.</p><div><button class="b go" data-do="setup">Ustaw hasło</button>'+demo+'</div>'
    :`<h2>${S.err==='zly'?'Ten link już nie działa':'Potrzebujesz linku'}</h2><p>${S.err==='zly'?'Poproś administratora budowy o nowy.':'Grafik otworzy się po wejściu w link, który dostaniesz od administratora budowy. Wystarczy raz na każdym urządzeniu.'}</p><div>${demo}<button class="b" data-do="login">Zaloguj administratora</button></div>`)+'</div>');
}
function paintNote(){
  let h='';
  if(S.demo)h=`<div class="note"><p><b>Przykład.</b> Wymyślone firmy, zmiany się nie zapisują.</p><select id="role" aria-label="Oglądasz jako"><option value="admin">Widok administratora</option>${S.companies.map(c=>`<option value="${esc(c.id)}"${S.role===c.id?' selected':''}>Widok firmy ${esc(c.name)}</option>`).join('')}</select><button class="b" data-do="demoOff">Zakończ</button></div>`;
  else if(S.err||S.slow)h=`<div class="note"><p><b>Brak połączenia z grafikiem.</b> ${ready()?'To, co widzisz, może być nieaktualne.':'Sprawdź internet.'}</p>${S.err?'<button class="b" data-do="again">Połącz ponownie</button>':''}<button class="b" data-do="demo">Zobacz przykład</button></div>`;
  else if(ready()&&!canWrite()&&(S.view==='dzien'||S.view==='tydzien'))h='<div class="note"><p>Kliknij <b>wolne okno</b>, żeby zarezerwować dostawę, albo <b>zajęty termin</b>, żeby zobaczyć kontakt.</p></div>';
  else if(ready()&&isAdmin()&&S.got.companies&&!S.companies.length&&S.view!=='panel')h='<div class="note"><div style="flex:1 1 260px"><h2>Grafik czeka na pierwszą firmę</h2>Dodaj firmy, sprawdź plac i godziny, potem zaproś ludzi przyciskiem udostępniania.</div><button class="b go" data-do="go" data-v="panel">Dodaj firmy</button><button class="b" data-do="demo">Zobacz przykład</button></div>';
  put($('#note'),h);
}

/* Paski obok siebie, gdy dwa terminy się nałożą (awaryjnie) */
function lanes(js){const out=[];let grp=[],end=-1;const flush=()=>{const cols=[];for(const j of grp){let i=cols.findIndex(e=>e<=j.start);if(i<0)i=cols.length;cols[i]=j.end;out.push({j,i})}out.slice(-grp.length||out.length).forEach(o=>o.n=cols.length);grp=[]};
  for(const j of js){if(grp.length&&j.start>=end)flush();grp.push(j);end=Math.max(end,j.end)}if(grp.length)flush();return out}
const short=(n,k)=>{const w=n.split(/[\s-]+/).filter(Boolean);return w.length>1?w.map(x=>x[0]).join('').slice(0,k).toUpperCase():n.slice(0,k)};
function jobHtml({j,i,n},a,px,x,lane){
  const c=j.kind==='block'?null:co(j.company),mine=c&&j.company===myCo(),off=S.only&&j.company!==S.only,can=canEdit(j),bad=(isAdmin()||mine)&&clash(j),wt=(isAdmin()||mine)&&waits(j),lack=lacks(j);
  const flag=bad?'Do zmiany':wt||(lack?'Brak danych':'');
  const pos=`--s:${j.start-a};--l:${j.end-j.start};${n>1?(x?`top:${100*i/n}%;bottom:${100-100*(i+1)/n}%;`:`left:${100*i/n}%;right:${100-100*(i+1)/n}%;`):''}`;
  const cls=`job${c?'':' shut'}${mine?' mine':''}${n>1||bad?' hit':''}${off?' dim':''}${can?' can':''}`;
  const head=`class="${cls}${!x&&px<44?' one':''}${x&&c&&px<c.name.length*7.8+14?' nar':''}" data-do="job" data-id="${esc(j.id)}" data-k="j${esc(j.id)}.${lane}" style="${c?paint2(c.color)+';':''}${pos}"`;
  if(!c)return`<button ${head} aria-label="Zamknięte ${span(j)}: ${esc(j.what)}"><b>${esc(x&&px<70?'':j.what||'Zamknięte')}</b>${!x&&px>=44?`<span class="t">Zamknięte ${span(j)}</span>`:''}</button>`;
  const more=ids(j).filter(id=>id!==lane).map(id=>place(id,j.date).name).join(', '),what=[j.what,more].filter(Boolean).join(', ');
  const lab=`aria-label="${esc(c.name)}, ${day(j.date)}, ${span(j)}, ${esc(where(j))}${flag?', '+esc(bad||flag):''}" title="${esc(c.name)}, ${span(j)}, ${esc(where(j))}${bad?'. '+esc(bad):''}"`;
  if(x)return`<button ${head} ${lab}><b>${esc(px<20?'':px<Math.max(56,Math.max(...c.name.split(/[\s-]+/).map(w=>w.length))*6.1+12)?short(c.name,px<30?2:3):c.name)}</b></button>`;
  return`<button ${head} ${lab}><b>${esc(c.name)}</b><span class="t">${span(j)}${px<66&&wide()&&what?', '+esc(what):''}</span>${px>=66&&what?`<span>${esc(what)}</span>`:''}${flag?px>=(what?90:72)?`<em>${flag}</em>`:'<em class="m">!</em>':''}</button>`;
}
function laneHtml(d,p,a,b,u,x,nw){
  const n=siteNow(),g=p.id,px=m=>m*u,can=canBook(),ask=p.kind!=='gate'&&!canGear(),r=b-a;
  const free=ready()?windows(d,g).map(w=>{const pos=`--s:${w.s-a};--l:${w.e-w.s}`,t=hm(w.s)+'–'+hm(w.e),L=px(w.e-w.s);
    if(w.k!=='free')return`<div class="no" style="${pos}">${w.k==='late'&&!x&&L>=64?'<span>Za późno na rezerwację</span>':''}</div>`;
    const at=d===n.d&&n.m>=w.s&&n.m<w.e?px(n.m-w.s):-1,pad=at>=0&&at<(x?90:wide()?24:42)?at+(x?7:6):0;
    const txt=x?(L-pad>=92?`<span class="t">${t}</span>`:''):L-pad>=20?`<span class="t">${wide()||L-pad>=42?'Wolne ':''}<b>${t}</b></span>${can&&!ask&&L-pad>=30?`<i>${IP}</i>`:''}`:'';
    return can?`<button class="free" data-do="${ask?'ask':'free'}" data-d="${d}" data-g="${g}" data-s="${w.s}" data-e="${w.e}" data-k="f${d}${g}${w.s}" style="${pos}${pad?`;padding-${x?'left':'top'}:${pad.toFixed()}px`:''}" aria-label="Wolne ${t}, ${esc(p.name)}, ${day(d)}${ask?'':'. Zarezerwuj'}">${txt}</button>`:`<div class="free" style="${pos}">${txt}</div>`}).join(''):'';
  return`<div class="lane${x?' x':''}${nw?' new':''}" data-d="${d}" data-g="${g}" data-a="${a}" data-b="${b}" style="--r:${r}">${free}${lanes(jobsOn(d,g)).map(o=>jobHtml(o,a,px(o.j.end-o.j.start),x,g)).join('')}${d===n.d&&n.m>=a&&n.m<=b?`<i class="pole" style="--s:${n.m-a};--l:0"></i>`:''}</div>`;
}
const rangeOf=ds=>{let a=S.cfg.open,b=S.cfg.close;for(const d of ds)for(const j of jobsOn(d)){a=Math.min(a,Math.floor(j.start/60)*60);b=Math.max(b,Math.ceil(j.end/60)*60)}return[a,b]};

let scrolled=false;
function paintDay(){
  const d=S.date,G=shown(d),[a,b]=rangeOf([d]),n=siteNow(),r=b-a;
  if(ready()&&!works(d)&&!jobsOn(d).length)return put(V,`<p class="empty">${day(d)}: budowa nie przyjmuje dostaw.</p>`);
  if(!G.length)return put(V,`<p class="empty">W etapie „${esc(stageAt(d).name)}” nie ma ${KINDS[S.group]?.none||'żadnych miejsc'}.</p>`);
  const min={15:2.2,30:1.6,60:1.1}[S.cfg.step],u=wide()?Math.max(min*.5,Math.min(min,(main.clientHeight-$('#note').offsetHeight-54)/r)):min;
  let ax='';for(let h=Math.ceil(a/60)*60;h<b;h+=60)if(d!==n.d||Math.abs(h-n.m)>=22)ax+=`<span class="t" style="top:calc(${h-a}*var(--u))">${hm(h)}</span>`;
  put(V,`<div class="day" style="--n:${G.length};--u:${u.toFixed(3)}px;--r:${r}"><div class="gate" aria-hidden="true"></div>${G.map((g,i)=>`<div class="gate${i&&G[i-1].kind!==g.kind?' new':''}"><b>${esc(g.name)}</b><span>${ready()?freeTxt(freeMin(d,g.id)):S.err?'':'ładuję…'}</span>${g.types.length?`<span class="only" title="${esc(g.types.join(', '))}">tylko ${esc(list(g.types))}</span>`:''}</div>`).join('')}
<div class="axis">${ax}${d===n.d&&n.m>=a&&n.m<=b?`<span class="clock t" style="top:calc(${n.m-a}*var(--u))">${hm(n.m)}</span>`:''}</div>${G.map((g,i)=>laneHtml(d,g,a,b,u,false,i&&G[i-1].kind!==g.kind)).join('')}</div>`);
  if(!scrolled&&ready()){scrolled=true;const f=isAdmin()?[]:G.flatMap(g=>windows(d,g.id)).filter(w=>w.k==='free').map(w=>w.s),t=f.length?Math.min(...f)-30:d===n.d?n.m-60:(jobsOn(d)[0]?.start??a)-30;const y=$('#note').offsetHeight+(t-a)*u;main.scrollTop=t>a+60&&y>main.clientHeight-190?y:0;
    if(main.scrollTop&&S.store&&!S.demo&&!canWrite()){S.hint=true;toast('Kliknij wolne okno, żeby zarezerwować dostawę, albo zajęty termin, żeby zobaczyć kontakt.')}}
}
function paintWeek(again){
  const W=weekDays(S.date),[a,b]=rangeOf(W),today=siteNow().d,u=($('.ticks',V)?.clientWidth||Math.min(main.clientWidth,1480)-(wide()?232:28))/(b-a);
  const k=[1,2,3,4,6].find(k=>k*60*u>=(wide()?58:36))||6;let t='';for(let h=Math.ceil(a/60)*60;h<=b;h+=60*k)t+=`<span class="t${h===b?' z':''}" style="--s:${h-a}">${wide()?hm(h):h/60}</span>`;
  put(V,`<div class="wk"><div class="wd hh"><span class="wdh"></span><div class="wls"><div class="wl"><span></span><div class="ticks" style="--r:${b-a}">${t}</div></div></div></div>${W.map(d=>{const G=shown(d),s=stageAt(d);return`<section class="wd${d===today?' now':''}"><button class="wdh" data-do="day" data-d="${d}" data-k="d${d}"><b>${day(d)}</b>${ready()?`<span>zajęte ${load(d)}%</span><i class="ld"><u style="width:${load(d)}%"></u></i>`:`<span>${S.err?'':'ładuję…'}</span>`}${s.from===d?`<em>Start: ${esc(s.name)}</em>`:''}</button><div class="wls">${G.map((g,i)=>`<div class="wl${i&&G[i-1].kind!==g.kind?' new':''}"><span>${esc(g.name)}</span>${laneHtml(d,g,a,b,u,true)}</div>`).join('')||`<p class="sub">W tym etapie nie ma ${KINDS[S.group]?.none||'żadnych miejsc'}.</p>`}</div></section>`}).join('')}</div>`);
  if(!again&&Math.abs($('.ticks',V).clientWidth-u*(b-a))>3)paintWeek(true);
}

/* ---------- lista rezerwacji ---------- */
const tell=(j,w)=>w.t==='off'?'<b>Administrator odwołał tę rezerwację.</b>':w.t==='new'?'<b>Administrator dodał tę rezerwację.</b>':w.t==='gear'?`<b>${j.gear.length?'Administrator przydzielił sprzęt:':'Administrator zabrał przydzielony sprzęt.'}</b> ${esc(j.gear.map(id=>place(id,j.date).name).join(', '))}`:`<b>Administrator zmienił termin.</b> Było: ${day(w.date)}, ${span(w)}${w.gate?', '+esc(place(w.gate,w.date).name):''}.`;
function paintList(){
  const A=isAdmin(),c=myCo();
  if(!$('#res')){V._h=null;V.innerHTML='<div class="page"><h2 id="lh"></h2><label id="ql">Szukaj<input id="q" type="search" autocomplete="off" placeholder="firma, materiał, brama, nr rejestracyjny"></label><div id="res"></div></div>';$('#q').value=S.q}
  $('#lh').textContent=A?'Wszystkie rezerwacje':'Moje rezerwacje';$('#ql').hidden=!A;
  if(!ready())return put($('#res'),'<p class="sub">Łączę z grafikiem…</p>');
  if(!A&&!c)return put($('#res'),canWrite()?'<p class="sub">Podaj swoją firmę, żeby rezerwować i zmieniać dostawy.</p><p style="margin-top:12px"><button class="b go" data-do="me">Dołącz do budowy</button></p>':'<p class="sub">Podaj swoje dane, a zobaczysz tu rezerwacje swojej firmy.</p>');
  const q=A?S.q.trim().toLowerCase():'';
  const all=S.jobs.filter(j=>j.kind!=='block'&&(A?(!S.only||j.company===S.only)&&j.status!=='off':j.company===c&&(j.status!=='off'||j.notice?.t==='off')))
    .filter(j=>!q||[co(j.company).name,j.what,j.note,where(j),waits(j),S.drivers.get(j.id)?.plate,contact(j)?.name].join(' ').toLowerCase().includes(q)).sort((x,y)=>abs(x.date,x.start)-abs(y.date,y.start));
  const next=all.filter(future),old=all.filter(j=>!future(j)&&j.status!=='off').reverse();
  const card=j=>{const C=co(j.company),off=j.status==='off',w=j.notice,warn=off?[]:[clash(j),waits(j),lacks(j)&&'Do wjazdu brakuje: '+missing(j).join(', ')].filter(Boolean);
    return`<article class="card" style="--c:${C.color}"><i></i><div class="t">${off?`<s>${span(j)}</s>`:span(j)}</div><div>${A?`<b>${esc(C.name)}</b>, `:''}${esc(j.what)}</div><div class="sub">${esc(where(j))}${j.vehicle?', '+esc(j.vehicle):''}</div>${warn.map(t=>`<div class="warn">${esc(t)}</div>`).join('')}
${off?'':`<div class="acts">${canEdit(j)?`<button class="b" data-do="move" data-id="${esc(j.id)}" data-k="m${esc(j.id)}">Zmień termin</button>`:''}<button class="b" data-do="job" data-id="${esc(j.id)}" data-k="s${esc(j.id)}">Szczegóły</button></div>`}
${w&&!A?`<div class="seen"><p>${tell(j,w)}</p><button class="b" data-do="seen" data-id="${esc(j.id)}">Rozumiem</button></div>`:''}</article>`};
  let h='',last='';for(const j of next){if(j.date!==last)h+=`<h3>${j.date===siteNow().d?'Dziś, ':''}${day(last=j.date)}</h3>`;h+=card(j)}
  put($('#res'),(h||`<p class="sub">${q||S.only?'Nic nie pasuje do wyszukiwania.':'Brak zaplanowanych dostaw. Zarezerwuj pierwszą w wolnym oknie grafiku.'}</p>`)+(old.length?`<details${$('#res details')?.open?' open':''}><summary>Minione (${old.length})</summary>${old.slice(0,80).map(j=>`<p class="sub">${day(j.date)}</p>`+card(j)).join('')}</details>`:''));
}

/* ---------- plac budowy: etapy, plany z punktami, miejsca ---------- */
const until=s=>{const n=S.stages[S.stages.indexOf(s)+1];return n?add(n.from,-1):''};
const when=s=>{const u=until(s);return s.from?u?`${dmy(s.from)} – ${dmy(u)}`:'od '+dmy(s.from):u?'do '+dmy(u):'od początku budowy'};
const counts=s=>list([['gate','brama','bramy','bram'],['crane','dźwig','dźwigi','dźwigów'],['lift','winda','windy','wind']].map(([k,...w])=>[s.places.filter(p=>p.kind===k).length,w]).filter(([n])=>n).map(([n,w])=>plural(n,...w)),', ')||'bez miejsc rozładunku';
const canPlan=()=>isAdmin()&&(S.demo||!!(S.got.stages&&S.got.config)), canUpload=()=>canPlan()&&(S.demo||!!S.assets);
const stageOf=id=>S.stages.find(x=>x.id===id), curStage=()=>stageOf(S.stage)||stageAt(siteNow().d), curPic=s=>s.plans[Math.min(S.pi,s.plans.length-1)];

/* Punkty: ten sam numer na rysunku i na liście obok, kształt mówi, czy to wskazówka, uwaga czy informacja. */
const pinsOf=pic=>Object.keys(PINS).flatMap(t=>(pic?.pins||[]).filter(p=>p.t===t)).map((p,i)=>({...p,n:i+1}));
const pinHead=(p,s)=>{const r=s.places.find(x=>x.id===p.ref);return PINS[p.t]+(r?', '+r.name:'')};
const pc=v=>(100*v).toFixed(2)+'%';
const pinBtn=(p,s)=>`<button type="button" class="pin ${p.t}" style="left:${pc(p.x)};top:${pc(p.y)}" data-do="pin" data-id="${p.id}" data-k="p${p.id}" aria-pressed="${p.id===S.pin}" aria-label="${p.n}. ${esc(pinHead(p,s)+': '+p.text)}"><span>${p.n}</span></button>`;
const bubble=(p,s)=>`<div class="bub${p.y>.5?' up':''}${p.x>.5?' lf':''}" data-do="stay" style="--w:${pc(Math.max(p.x,1-p.x))};${p.x>.5?'right:'+pc(1-p.x):'left:'+pc(p.x)};${p.y>.5?'bottom:'+pc(1-p.y):'top:'+pc(p.y)}"><b>${esc(pinHead(p,s))}</b><p>${esc(p.text)}</p>${canPlan()?`<button type="button" class="b" data-do="pinEdit" data-id="${p.id}">Edytuj</button>`:''}</div>`;

function paintPlac(){
  const L=S.stages,A=canPlan(),now=stageAt(siteNow().d),s=curStage(),prev=L[L.indexOf(s)-1],pic=curPic(s),i=s.plans.indexOf(pic),up=S.up?.id===s.id?S.up:null,pins=pinsOf(pic),sel=pins.find(p=>p.id===S.pin);
  const upBtn=(t,c)=>up?`<span class="b" role="status">Wgrywam ${up.n} z ${up.all}…</span>`:`<button class="b ${c}" data-do="upload" data-k="up">${IF}${t}</button>`;
  const row=p=>{const was=prev?.places.find(x=>x.id===p.id),tag=!prev?'':!was?(p.kind==='crane'?'nowy':'nowa'):p.kind==='gate'&&!same(was.types,p.types)?'inne transporty':'';
    return`<li><b>${esc(p.name)}</b>${tag?`<em>${tag}</em>`:''}${p.kind==='gate'?`<div class="tags">${p.types.length?p.types.map(t=>`<span>${esc(t)}</span>`).join(''):'<span class="any">wszystkie transporty</span>'}</div>`:''}</li>`};
  const gone=k=>prev?prev.places.filter(p=>p.kind===k&&!s.places.some(x=>x.id===p.id)):[];
  const cols=[...new Map(L.flatMap(x=>x.places.filter(p=>p.kind==='gate').map(p=>[p.id,p]))).values()];
  const tools=[pic&&`<button class="b" data-do="zoom" data-force="1" data-k="zoom">${IZ}Powiększ</button>`,A&&pic&&`<button class="b" data-do="pinNew" data-k="pn">Dodaj punkt</button>`,A&&pic&&!pins.length&&oldPins(s).length&&`<button class="b" data-do="pinCopy" data-k="pcp">Skopiuj punkty z poprzedniego etapu</button>`,canUpload()&&pic&&upBtn('Wgraj kolejny plan',''),A&&pic&&`<button class="b bad" data-do="picDel" data-i="${i}" data-k="pd">Usuń ten plan</button>`].filter(Boolean).join('');
  put(V,`<div class="plac"><div class="ph1"><h2>Plac budowy</h2>${A?'<button class="b" data-do="stageNew" data-k="sn">Dodaj etap</button>':''}</div>
<div class="stages" role="group" aria-label="Etapy">${L.map(x=>`<button class="stg" data-do="stage" data-id="${esc(x.id)}" data-k="s${esc(x.id)}" aria-pressed="${x===s}"><b>${esc(x.name)}${x===now?'<em>teraz</em>':''}</b><span>${when(x)}</span><span>${counts(x)}</span></button>`).join('')}</div>
<div class="site"><div class="pl-l"><div class="plan${pic?'':' none'}">${pic?`<div class="pz" style="--a:${(pic.w/pic.h).toFixed(4)}" data-do="zoom"><img src="${esc(pic.url)}" alt="${esc(pic.name||'Plan placu, '+s.name)}"><div class="zp" id="pins"></div></div>`:canUpload()?`<div>${IF}<p><b>Wgraj, jak wygląda plac w tym etapie</b></p><p>Rysunek lub zdjęcie: JPG, PNG albo PDF.</p>${upBtn('Wybierz pliki','go')}</div>`:`<div><p>${isAdmin()?ready()?'Plany wgrywa właściciel strony albo osoba z dostępem do edycji.':'Łączę z grafikiem…':'Plan tego etapu nie jest jeszcze wgrany.'}</p></div>`}</div>
${pic?`<div class="thumbs">${s.plans.length>1?s.plans.map((p,n)=>`<button class="th" data-do="pic" data-i="${n}" data-k="th${n}" aria-pressed="${n===i}" aria-label="${esc(p.name||'Plan '+(n+1))}" title="${esc(p.name)}"><img src="${esc(p.url)}" alt="" loading="lazy"></button>`).join('')+'<span class="brk"></span>':''}${tools}</div>`:''}</div>
<div class="pls"><div class="pt"><div><h3>${esc(s.name)}</h3><p class="sub">${when(s)}</p></div>${A?`<button class="b" data-do="stageEdit" data-id="${esc(s.id)}" data-k="se">Edytuj etap</button>`:''}</div>${s.note?`<p class="box">${esc(s.note)}</p>`:''}
<div id="plist"></div>
${ORDER.map(k=>{const P=s.places.filter(p=>p.kind===k),g=gone(k);return P.length||g.length?`<section><h4>${KINDS[k].many} (${P.length})</h4><ul>${P.map(row).join('')}${g.map(p=>`<li class="gone"><b>${esc(p.name)}</b><em>nie działa w tym etapie</em></li>`).join('')}</ul></section>`:''}).join('')}</div></div>
${L.length>1&&cols.length?`<section class="cmp"><h3>Bramy w kolejnych etapach</h3><div class="scroll"><table><thead><tr><th class="name">Brama</th>${L.map(x=>`<th>${esc(x.name)}<span>${plural(x.places.filter(p=>p.kind==='gate').length,'czynna','czynne','czynnych')}</span></th>`).join('')}</tr></thead><tbody>${cols.map(p=>`<tr><th class="name" scope="row">${esc(p.name)}</th>${L.map(x=>{const g=x.places.find(q=>q.id===p.id);return`<td>${g?esc(g.types.length?g.types.join(', '):'wszystkie transporty'):'<span class="off">zamknięta</span>'}</td>`}).join('')}</tr>`).join('')}</tbody></table></div></section>`:''}</div>`);
  /* punkty rysuję osobno, żeby kliknięcie nie wczytywało planu od nowa */
  if($('#pins',V))put($('#pins',V),pins.map(p=>pinBtn(p,s)).join('')+(sel?bubble(sel,s):''));
  put($('#plist',V),pins.length?`<section><h4>Punkty na planie (${pins.length})</h4><ul class="pl">${pins.map(p=>`<li><button data-do="pin" data-from="1" data-id="${p.id}" data-k="l${p.id}" aria-pressed="${p===sel}"><i class="pin sm ${p.t}"><span>${p.n}</span></i><span><b>${esc(pinHead(p,s))}</b>${esc(p.text)}</span></button></li>`).join('')}</ul></section>`:A&&pic?'<section><h4>Punkty na planie</h4><p class="sub">Dodaj na rysunku uwagi, informacje i wskazówki dla kierowcy. Treść pokaże się po kliknięciu punktu.</p></section>':'');
  const r=$('.stages',V),c=$('.stg[aria-pressed=true]',V);if(c.offsetLeft+c.offsetWidth>r.scrollLeft+r.clientWidth||c.offsetLeft<r.scrollLeft)r.scrollLeft=c.offsetLeft-16;
}

/* Wgrywanie: zdjęcia zmniejszamy i czyścimy z danych o miejscu wykonania, PDF zamieniamy na obrazy. */
const toJpg=(cv,q=.9)=>new Promise((ok,no)=>cv.toBlob(b=>b?ok({blob:b,w:cv.width,h:cv.height}):no({say:'Nie udało się przetworzyć pliku.'}),'image/jpeg',q));
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);return[c,x]};
const MAX=3400,PAGES=8;
async function pdfPages(file){ /* czytnik PDF (biblioteka pdf.js) pobiera się dopiero wtedy, gdy ktoś wgrywa PDF */
  const lib=await import('/vendor/pdfjs/pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc='/vendor/pdfjs/pdf.worker.min.mjs';
  const doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise,out=[];
  for(let i=1;i<=Math.min(doc.numPages,PAGES);i++){const pg=await doc.getPage(i),v0=pg.getViewport({scale:1}),v=pg.getViewport({scale:MAX/Math.max(v0.width,v0.height)}),[c,x]=canvas(v.width,v.height);
    await pg.render({canvasContext:x,viewport:v}).promise;out.push(await toJpg(c))}
  out.cut=doc.numPages>PAGES;doc.destroy();return out;
}
async function toImages(file){
  if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){try{return await pdfPages(file)}catch(e){throw e?.say?e:{say:e?.name==='PasswordException'?`${file.name}: PDF jest zabezpieczony hasłem.`:`${file.name}: nie udało się odczytać PDF. Zapisz plan jako JPG lub PNG.`}}}
  let im;try{im=await createImageBitmap(file,{imageOrientation:'from-image'})}catch{throw{say:`${file.name}: tego formatu nie da się odczytać. Zapisz plik jako JPG, PNG lub PDF.`}}
  const k=Math.min(1,MAX/Math.max(im.width,im.height));
  if(k===1&&/^image\/(png|webp)$/.test(file.type)&&file.size<6e6)return[{blob:file,w:im.width,h:im.height}];
  const[c,x]=canvas(im.width*k,im.height*k);x.drawImage(im,0,0,c.width,c.height);im.close?.();return[await toJpg(c)];
}
const upWhy=e=>e?.say||({too_large:'Plik jest za duży (limit 16 MB).',quota_or_state:'Skończyło się miejsce na pliki. Usuń stare plany.',unsupported_type:e?.message,rate_limited:'Za dużo plików naraz. Spróbuj za chwilę.',not_granted:'Nie masz uprawnień do wgrywania plików.'})[e?.code]||'Nie udało się wgrać pliku. Spróbuj ponownie.';
/* pierwszy zapis etapu startowego tworzy go w bazie, kolejne zmieniają tylko podane pola */
const saveStage=(s,v)=>s.blank?S.store.put('stages/'+s.id,{name:s.name,from:'',note:'',places:s.places,plans:[],...v}):S.store.patch('stages/'+s.id,v);
const bare=({id,url,name,w,h,pins})=>({id,name,w,h,pins,...(S.demo?{url}:{})});
const setPins=(sid,pid,fn)=>{const s=stageOf(sid),plans=s?.plans.map(bare),p=plans?.find(x=>x.id===pid);if(!p)throw{say:'Tego planu już nie ma.'};p.pins=fn(p.pins);return saveStage(s,{plans})};
const oldPins=s=>S.stages.slice(0,S.stages.indexOf(s)).reverse().flatMap(x=>x.plans).find(p=>p.pins.length)?.pins||[];
const purge=a=>{for(const p of a)S.assets?.delete(p.id).catch(()=>{})}; /* pliki kasujemy dopiero, gdy minie czas na cofnięcie */
async function upload(files,sid){
  const fs=[...files];if(!fs.length||S.up)return;S.up={id:sid,n:1,all:fs.length};let ok=0,bad='',cut=false;
  for(const f of fs){S.up.n=fs.indexOf(f)+1;soon();
    try{const parts=await toImages(f),name=f.name.replace(/\.[^.]+$/,'').slice(0,70);cut||=parts.cut;
      for(const[i,p]of parts.entries()){const a=S.demo?{id:newId()+'demo',url:URL.createObjectURL(p.blob)}:await S.assets.upload(p.blob),s=stageOf(sid);if(!s)throw{say:'Tego etapu już nie ma.'};
        await saveStage(s,{plans:[...s.plans,{id:a.id,url:a.url,name:name+(parts.length>1?`, strona ${i+1}`:''),w:p.w,h:p.h,pins:[]}].map(bare)});ok++;await wait(60)}
    }catch(e){bad=upWhy(e)}}
  S.up=null;const s=stageOf(sid);if(ok&&s){S.pi=s.plans.length-ok;S.pin=''}soon();toast(bad||`Wgrano ${plural(ok,'plan','plany','planów')}`+(cut?`, z PDF tylko pierwsze ${PAGES} stron`:''));
}
function delPic(i){
  const s=curStage(),p=s.plans[i],old=s.plans.map(bare);if(!p)return;let back=false;
  saveStage(s,{plans:old.filter((_,n)=>n!==i)}).then(()=>{S.pi=0;S.pin='';
    toast('Usunięto: '+(p.name||'plan'),async()=>{back=true;await saveStage(stageOf(s.id),{plans:old})},'Plan przywrócony');
    if(!S.demo)setTimeout(()=>back||purge([p]),11000)}).catch(e=>toast(why(e)));
}

/* ---------- edycja etapu i punktu ---------- */
function openStage(st){
  openSheet('stage',`<div class="sh"><div><h2>${st.fresh?'Nowy etap':'Edytuj etap'}</h2><p>${st.fresh?'Zaczyna się od kopii poprzedniego. Zmień tylko to, co będzie inne.':st.from?'':'Obowiązuje od początku budowy do startu następnego etapu.'}</p></div>${X}</div><div class="sb"><div class="two"><label>Nazwa etapu<input id="sName" maxlength="60" value="${esc(st.name)}" placeholder="np. Stan zero" autocomplete="off"></label>${st.fresh||st.from?`<label>Obowiązuje od<input id="sFrom" type="date" value="${esc(st.from)}"></label>`:''}</div><div id="sPl" class="spl"></div><label>Uwagi do całego etapu<textarea id="sNote" maxlength="400" placeholder="np. wjazd od Żelaznej, zawracanie za bramą 2">${esc(st.note)}</textarea></label></div>${foot('Zapisz etap',!st.fresh&&st.from?'<button type="button" class="b bad" data-do="stageDel">Usuń etap</button>':'')}`,{st});paintPlaces();
}
function paintPlaces(focus){
  const st=Q.st,V2=[...new Set([...S.cfg.vehicles,...st.places.flatMap(p=>p.types)])];
  put($('#sPl'),ORDER.map(k=>`<section><h4>${KINDS[k].many}</h4>${st.places.map((p,i)=>p.kind!==k?'':`<div class="plr"><div class="add"><input id="pn${i}" data-pn="${i}" value="${esc(p.name)}" maxlength="40" aria-label="Nazwa: ${esc(p.name)}" autocomplete="off"><button type="button" class="x44" data-do="plDel" data-i="${i}" aria-label="Usuń ${esc(p.name)} z tego etapu">${IX}</button></div>${k==='gate'?`<div class="ty" role="group" aria-label="Transporty, które przyjmuje ${esc(p.name)}"><button type="button" data-do="ty" data-i="${i}" data-t="" data-k="ty${i}" aria-pressed="${!p.types.length}">Wszystkie</button>${V2.map((t,n)=>`<button type="button" data-do="ty" data-i="${i}" data-t="${esc(t)}" data-k="ty${i}.${n}" aria-pressed="${p.types.includes(t)}">${esc(t)}</button>`).join('')}</div>`:''}</div>`).join('')}<button type="button" class="b" data-do="plAdd" data-kind="${k}" data-k="pa${k}">${KINDS[k].add}</button></section>`).join(''));
  if(focus!=null)$('#pn'+focus)?.select();
}
function openPin(q){
  const s=stageOf(q.sid);if(!s)return;
  openSheet('pin',`<div class="sh"><div><h2>${q.fresh?'Nowy punkt na planie':'Edytuj punkt'}</h2></div>${X}</div><div class="sb"><fieldset class="pick"><legend>Rodzaj</legend><div class="kinds">${Object.entries(PINS).map(([t,n])=>`<button type="button" data-do="pt" data-t="${t}" aria-pressed="${t===q.t}"><i class="pin sm ${t}"></i>${n}</button>`).join('')}</div></fieldset><label>Dotyczy<select id="nRef"><option value="">całego placu</option>${s.places.map(p=>`<option value="${esc(p.id)}"${p.id===q.ref?' selected':''}>${esc(p.name)}</option>`).join('')}</select></label><label>Treść<textarea id="nText" maxlength="300" placeholder="np. wjazd tyłem, rozładunek po prawej stronie">${esc(q.text)}</textarea></label></div>${foot(q.fresh?'Dodaj punkt':'Zapisz punkt',`<div class="btns"><button type="button" class="b" data-do="pinMove">Przesuń na planie</button>${q.fresh?'':'<button type="button" class="b bad" data-do="pinDel">Usuń punkt</button>'}</div>`)}`,{pin:q});
}

/* ---------- powiększanie planu i stawianie punktów ---------- */
let Z=null;const zoom=$('#zoom');
function openZoom(s,pic,draft){ /* draft: punkt, który czeka na wskazanie miejsca */
  zoom.innerHTML=`<div class="zc"><div class="zi" style="--a:${(pic.w/pic.h).toFixed(4)}"><img alt="${esc(pic.name||'Plan placu, '+s.name)}" src="${esc(pic.url)}" draggable="false"><div class="zp"></div></div></div><div class="zb"><button data-do="zc" aria-label="Zamknij">${IX}</button><button data-do="zi" aria-label="Powiększ">${IP}</button><button data-do="zo" aria-label="Pomniejsz">${IM}</button></div><div class="zt" role="status"></div>`;
  zoom.classList.toggle('aim',!!draft);if(!zoom.open)zoom.showModal();Z={k:1,x:0,y:0,at:new Map(),last:0,tap:null,sid:s.id,pid:pic.id,draft:draft||null};zPaint();zPins();
}
function zPins(){
  const s=stageOf(Z.sid),pic=s?.plans.find(p=>p.id===Z.pid);if(!pic)return zoom.close();
  const P=pinsOf(pic).filter(p=>p.id!==Z.draft?.id),sel=!Z.draft&&P.find(p=>p.id===S.pin);
  put($('.zp',zoom),P.map(p=>pinBtn(p,s)).join(''));
  put($('.zt',zoom),Z.draft?'<p>Wskaż na planie miejsce, którego dotyczy punkt. Możesz go najpierw powiększyć.</p><button type="button" class="b" data-do="zMid">Postaw na środku</button>':sel?`<div><b>${sel.n}. ${esc(pinHead(sel,s))}</b><p>${esc(sel.text)}</p></div>`:P.length?'<p>Wybierz punkt, żeby zobaczyć opis.</p>':'');
}
const zPaint=()=>{const w=zoom.clientWidth,h=zoom.clientHeight,c=$('.zc',zoom);Z.x=Math.min(0,Math.max(w*(1-Z.k),Z.x));Z.y=Math.min(0,Math.max(h*(1-Z.k),Z.y));c.style.transform=`translate(${Z.x}px,${Z.y}px) scale(${Z.k})`;c.style.setProperty('--k',(1/Z.k).toFixed(4))};
const zAt=(f,x=zoom.clientWidth/2,y=zoom.clientHeight/2)=>{const k=Math.min(10,Math.max(1,Z.k*f)),r=k/Z.k;Z.x=x-(x-Z.x)*r;Z.y=y-(y-Z.y)*r;Z.k=k;zPaint()};
function aim(x,y){const r=$('.zi',zoom).getBoundingClientRect(),u=(x-r.left)/r.width,v=(y-r.top)/r.height,d=Z.draft;if(u<0||v<0||u>1||v>1)return;Z.draft=null;zoom.close();openPin({...d,x:+u.toFixed(4),y:+v.toFixed(4)})}
/* punkt wybieram przy puszczeniu palca: po szybkim przesunięciu planu telefon potrafi nie wysłać kliknięcia */
zoom.addEventListener('wheel',e=>{e.preventDefault();zAt(e.deltaY<0?1.18:1/1.18,e.clientX,e.clientY)},{passive:false});
zoom.addEventListener('pointerdown',e=>{if(!Z||e.target.closest('.zb,.zt'))return;const t=performance.now(),x=e.clientX,y=e.clientY,pin=e.target.closest('.pin')?.dataset.id;Z.at.set(e.pointerId,[x,y]);zoom.setPointerCapture(e.pointerId);Z.tap=Z.at.size===1?{x,y,pin}:null;
  if(Z.tap&&!Z.draft&&!pin){if(t-Z.last<300){Z.k>1.05?zAt(.01,x,y):zAt(3,x,y);Z.tap=null}Z.last=t}});
zoom.addEventListener('pointermove',e=>{const o=Z?.at.get(e.pointerId);if(!o)return;const n=[e.clientX,e.clientY],other=[...Z.at].find(([k])=>k!==e.pointerId)?.[1];if(Z.tap&&Math.hypot(n[0]-Z.tap.x,n[1]-Z.tap.y)>8)Z.tap=null;
  if(other){const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),mx=(n[0]+other[0])/2,my=(n[1]+other[1])/2;Z.x+=mx-(o[0]+other[0])/2;Z.y+=my-(o[1]+other[1])/2;zAt(d(n,other)/(d(o,other)||1),mx,my)}
  else{Z.x+=n[0]-o[0];Z.y+=n[1]-o[1];zPaint()}Z.at.set(e.pointerId,n)});
for(const t of['pointerup','pointercancel'])zoom.addEventListener(t,e=>{if(!Z||!Z.at.delete(e.pointerId))return;const p=t==='pointerup'&&Z.tap;Z.tap=null;if(!p)return;if(Z.draft)aim(p.x,p.y);else if(p.pin||S.pin){S.pin=S.pin===p.pin?'':p.pin||'';Z.done=performance.now();paint()}});
zoom.addEventListener('close',()=>{const d=Z?.draft;Z=null;zoom.innerHTML='';if(d?.x!=null)openPin(d);soon()}); /* rezygnacja z przesuwania wraca do formularza */
document.addEventListener('error',e=>{if(e.target.matches?.('.plan img')){const p=e.target.closest('.plan');p.classList.add('none');p.innerHTML='<div><p>Nie udało się wczytać tego obrazu.</p></div>'}},true);

/* ---------- panel administratora ---------- */
let cfgVeh=[],cfgSrc='',cfg0=''; /* z czego powstał formularz ustawień i jakie miał wtedy wartości */
const timeOpts=(v,a,b)=>{let h='';for(let m=a;m<=b;m+=30)h+=`<option value="${m}"${m===v?' selected':''}>${hm(m)}</option>`;return h};
const cfgHtml=c=>`<form id="cfgForm" novalidate><fieldset class="set"><div class="two"><label>Pierwsza dostawa od<select id="cOpen">${timeOpts(c.open,0,1380)}</select></label><label>Ostatni wyjazd do<select id="cClose">${timeOpts(c.close,60,1440)}</select></label></div>
<div><label style="margin-bottom:6px">Dni z dostawami</label><div class="wdays">${[1,2,3,4,5,6,0].map(i=>`<label><input type="checkbox" id="cD${i}" value="${i}"${c.days.includes(i)?' checked':''}>${WD[i]}</label>`).join('')}</div></div>
<div class="two"><label>Terminy co<select id="cStep">${[15,30,60].map(s=>`<option value="${s}"${s===c.step?' selected':''}>${len(s)}</option>`).join('')}</select></label>
<label>Dźwigi i windy rezerwuje<select id="cGear"><option value="">tylko administrator</option><option value="1"${c.gearOpen?' selected':''}>administrator i firmy</option></select></label>
<label>Firmy rezerwują najpóźniej<select id="cNotice">${[...new Set([0,2,4,12,24,48,72,c.notice])].sort((a,b)=>a-b).map(h=>`<option value="${h}"${h===c.notice?' selected':''}>${h?h+' h przed':'bez limitu'}</option>`).join('')}</select></label>
<label>Firmy zmieniają dane najpóźniej<select id="cCut">${[...new Set([0,30,60,120,180,1440,c.cutoff])].sort((a,b)=>a-b).map(m=>`<option value="${m}"${m===c.cutoff?' selected':''}>${m?len(m)+' przed':'do przyjazdu'}</option>`).join('')}</select></label>
<label>Telefon koordynatora<input id="cTel" type="tel" maxlength="80" value="${esc(c.contact)}" placeholder="widoczny dla firm i gości" autocomplete="off"></label>
<label>E-mail koordynatora<input id="cMail" type="email" maxlength="120" value="${esc(c.mail)}" placeholder="widoczny dla firm i gości" autocomplete="off"></label></div>
<div><label style="margin-bottom:6px" for="vehNew">Typy transportów</label><div id="pVe" class="tags"></div><div class="add" style="margin-top:9px"><input id="vehNew" maxlength="40" placeholder="np. Dźwig samojezdny" autocomplete="off"><button type="button" class="b" data-do="vehAdd">Dodaj typ</button></div></div>
<p id="cfgErr" class="warn" role="alert"></p><button class="b go" data-k="cs" style="justify-self:start">Zapisz ustawienia</button></fieldset></form>`;
const readCfg=()=>({open:+$('#cOpen').value,close:+$('#cClose').value,days:$$('.wdays input:checked').map(x=>+x.value),step:+$('#cStep').value,notice:+$('#cNotice').value,cutoff:+$('#cCut').value,contact:$('#cTel').value.trim(),mail:$('#cMail').value.trim(),vehicles:[...cfgVeh],gearOpen:!!$('#cGear').value});
function paintPanel(){
  if(!isAdmin())return S.demo||S.got.admins?go('dzien'):put(V,'<p class="empty">Łączę z grafikiem…</p>');
  if(!$('#pCo')){
    V._h=null;cfgSrc='';
    V.innerHTML=`<div class="page"><h2>Firmy</h2><p>Każda firma ma w grafiku pasek swojego koloru. Kolor zmienisz, klikając w niego.</p><div id="pCo"></div>
<form class="add" id="addCo"><input id="coName" maxlength="60" placeholder="Nazwa firmy" aria-label="Nazwa nowej firmy" autocomplete="off"><button class="b go">Dodaj firmę</button></form>
<h2 class="nx">Link dla firm i gości</h2><p>Kto otworzy ten link, widzi grafik, plac i kontakty. Po podaniu imienia, telefonu, e-maila i firmy sam rezerwuje dostawy.</p><div id="pLi"></div>
<h2 class="nx">Ludzie</h2><p>Każdy zmienia tylko swoje rezerwacje. Komu ufasz, temu możesz pozwolić zmieniać dostawy całej firmy.</p><div id="pPe"></div>
<h2 class="nx">Budowa</h2><p>Bramy, dźwigi i windy ustawiasz w zakładce Plac, osobno dla każdego etapu.</p><p><button class="b" data-do="go" data-v="plac">Otwórz Plac</button></p>
<div id="pCfg"><p class="sub">Łączę z grafikiem…</p></div>
<h2 class="nx">Konto i dane</h2><p class="btns"><button class="b" data-do="pass">Zmień hasło</button> <a class="b" href="/api/backup" download>Pobierz kopię danych</a> <button class="b" data-do="demo">Zobacz przykład</button> <button class="b" data-do="logout">Wyloguj</button></p><p class="sub" id="pRe"></p><p class="sub" style="margin-top:14px">Wizualizacje wieży: Resi Capital, libertytower.pl</p></div>`;
  }
  const busy=el=>el.contains(document.activeElement)&&document.activeElement.matches('input,select');
  /* formularz rysuję dopiero z danymi z bazy i nie ruszam go, gdy ktoś właśnie coś w nim zmienia */
  if((S.demo||S.got.config)&&cfgSrc!==JSON.stringify(S.cfg)&&!busy($('#pCfg'))&&(!$('#cfgForm')||JSON.stringify(readCfg())===cfg0)){cfgSrc=JSON.stringify(S.cfg);cfgVeh=[...S.cfg.vehicles];put($('#pCfg'),cfgHtml(S.cfg));paintVeh();cfg0=JSON.stringify(readCfg())}
  const cnt=id=>S.jobs.filter(j=>j.company===id&&j.status!=='off').length;
  if(!busy($('#pCo')))put($('#pCo'),S.companies.map(c=>{const n=cnt(c.id),p=S.people.filter(x=>x.company===c.id).length;return`<div class="row"><button class="sw" style="--c:${c.color}" data-do="color" data-id="${esc(c.id)}" data-k="w${esc(c.id)}" aria-label="Zmień kolor: ${esc(c.name)}"></button><input data-co="${esc(c.id)}" value="${esc(c.name)}" maxlength="60" aria-label="Nazwa firmy">${n?`<span class="sub">${plural(n,'rezerwacja','rezerwacje','rezerwacji')}</span>`:p?`<span class="sub">${plural(p,'osoba','osoby','osób')}</span>`:`<button class="x44" data-do="coDel" data-id="${esc(c.id)}" aria-label="Usuń firmę ${esc(c.name)}">${IX}</button>`}</div>`}).join('')||'<p class="sub">Nie ma jeszcze żadnej firmy.</p>');
  if(!busy($('#pPe')))put($('#pPe'),S.people.map(p=>{return`<div class="row p"><div><b>${esc(p.name)}</b><div class="sub">${esc([p.phone,p.mail].filter(Boolean).join(', '))}</div></div><select data-pe="${esc(p.id)}" aria-label="Firma: ${esc(p.name)}">${S.companies.map(c=>`<option value="${esc(c.id)}"${c.id===p.company?' selected':''}>${esc(c.name)}</option>`).join('')}</select><select data-ok="${esc(p.id)}" aria-label="Co może zmieniać: ${esc(p.name)}"><option value="">zmienia swoje</option><option value="1"${p.ok?' selected':''}>zmienia całą firmę</option></select><button class="x44" data-do="peDel" data-id="${esc(p.id)}" aria-label="Usuń: ${esc(p.name)}">${IX}</button></div>`}).join('')||'<p class="sub">Nikt jeszcze nie wszedł z linku.</p>');
  put($('#pLi'),S.demo?'<p class="sub">W przykładzie nie ma linku.</p>':S.link?`<div class="link"><input readonly id="gLink" value="${esc(S.link)}" aria-label="Link dla firm i gości"><button class="b go" data-do="copyLink" data-k="gl">Kopiuj link</button></div><p class="sub" style="margin-top:9px">Link trafił do niewłaściwej osoby? <button class="lnk" data-do="newLink" data-k="nl">Utwórz nowy</button>. Stary przestanie działać, a osoby bez podanych danych stracą dostęp.</p>`:'<p class="sub">Pobieram link…</p>');
  $('#pRe').textContent=S.region==='eu'?'Dane są przechowywane w Unii Europejskiej.':'';
}
const paintVeh=()=>put($('#pVe'),cfgVeh.map((t,i)=>`<span>${esc(t)}<button type="button" data-do="vehDel" data-i="${i}" aria-label="Usuń typ ${esc(t)}">${IX}</button></span>`).join(''));

/* ========== 6. Arkusz: rezerwacja, szczegóły, zmiana terminu ========== */
let Q={};
const X=`<button type="button" class="x44" data-do="close" aria-label="Zamknij">${IX}</button>`;
function openSheet(kind,html,more={}){Q={kind,...more};sheet.innerHTML=`<form novalidate>${html}</form>`;if(!sheet.open)sheet.showModal();const h=$('h2',sheet);h.tabIndex=-1;h.focus({preventScroll:true});if(Q.pick)paintPick()}
const closeSheet=()=>sheet.open&&sheet.close();
const coOpts=sel=>`<option value="">Wybierz firmę</option>${S.companies.map(c=>`<option value="${esc(c.id)}"${c.id===sel?' selected':''}>${esc(c.name)}</option>`).join('')}<option value="+"${sel==='+'?' selected':''}>Dodaj nową firmę…</option>`;
const coField=(sel,lab)=>`<label>${lab}<select id="fCo" name="company">${coOpts(sel)}</select></label><label id="newCo" hidden>Nazwa nowej firmy<input id="fNew" name="newco" maxlength="60" autocomplete="organization"></label>`;
const vehField=v=>`<label id="lVeh">Typ transportu<select id="fVeh" name="vehicle"><option value="">Wybierz</option>${[...new Set([...S.cfg.vehicles,v].filter(Boolean))].map(t=>`<option${t===v?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
const needField=v=>`<label id="lNeed">Rozładunek<select id="fNeed" name="need"><option value="">bez dźwigu i windy</option><option value="crane"${v==='crane'?' selected':''}>${NEED.crane}</option><option value="lift"${v==='lift'?' selected':''}>${NEED.lift}</option></select></label>`;
const WHAT={job:['Materiał','np. kable, stal zbrojeniowa, płyty g-k'],gear:['Do czego','np. podanie zbrojenia na 3 piętro']};
const whatField=(v,m)=>`<label id="lWhat"><span id="tWhat">${WHAT[m][0]}</span><input id="fWhat" name="what" maxlength="120" value="${esc(v)}" placeholder="${WHAT[m][1]}" autocomplete="off"></label>`;
const entryFields=(j,d)=>`<div class="two"><label>Telefon kierowcy<input id="fPhone" name="phone" type="tel" maxlength="24" value="${esc(d.phone)}" autocomplete="off"></label>
<label>Nr rejestracyjny<input id="fPlate" name="plate" maxlength="20" value="${esc(d.plate)}" autocapitalize="characters" autocomplete="off"></label>
<label>Odległość od załadunku (km)<input id="fKm" name="km" inputmode="numeric" maxlength="5" value="${esc(j.km)}" autocomplete="off"></label></div><p class="sub">Dane kierowcy możesz uzupełnić później, najpóźniej ${len(S.cfg.cutoff)||'0 min'} przed przyjazdem.</p>`;
const noteField=v=>`<label>Uwagi<textarea id="fNote" name="note" maxlength="400">${esc(v)}</textarea></label>`;
/* Kto rezerwuje: firma podpisuje się swoimi danymi, administrator wpisuje osobę z firmy, dla której rezerwuje. */
const whoFields=d=>`<fieldset class="pick"><legend>Kto rezerwuje</legend><div class="two"><label>Imię i nazwisko<input id="fName" name="name" list="ppl" maxlength="80" value="${esc(d.name)}" autocomplete="off"></label><label>Telefon<input id="fTel" name="tel" type="tel" maxlength="24" value="${esc(d.tel)}" autocomplete="off"></label><label>E-mail<input id="fMail" name="mail" type="email" maxlength="120" value="${esc(d.mail)}" autocomplete="off"></label></div><datalist id="ppl"></datalist></fieldset>`;
const asMe=p=>`<p class="box">Rezerwujesz jako <b>${esc(p.name)}</b>, ${esc([p.phone,p.mail].filter(Boolean).join(', '))}${S.demo?'':' <button type="button" class="lnk" data-do="meFrom">Zmień</button>'}</p>`;
const SEEN='<p class="sub">Kontakt, telefon kierowcy i uwagi widzi każdy, kto ma dostęp do grafiku.</p>';
const pickBox='<fieldset class="pick" id="pick"><div class="pw"></div><div class="pd"></div><p class="sub" id="pStage"></p><div class="two"></div><div class="pg" id="pg0"></div><div class="ph" role="group" aria-label="Godzina"></div><p class="sub" id="pNote"></p><div class="pg" id="pg1"></div></fieldset>';
const foot=(t,rest='')=>`<div class="sf"><p id="err" role="alert"></p><button class="b go" id="ok">${t}</button>${rest}</div>`;
const MODES={job:['Dostawa','Nowa dostawa'],gear:['Dźwig lub winda','Rezerwacja sprzętu'],block:['Blokada','Blokada okna']};

function openBook(p={}){
  if(!canBook())return;
  if(!isAdmin()&&!meNow())return openMe(p);
  const dr=p.values||S.draft||{},cal=S.view==='dzien'||S.view==='tydzien';
  const pick={mode:p.mode||(cal&&(S.group==='crane'||S.group==='lift')?'gear':'job'),date:p.date||S.date,dur:p.dur||60,gate:p.gate||'',gear:p.gear||[],target:'all',veh:dr.vehicle||'',start:p.start??null,skip:'',...(p.pick||{})};
  if(pick.mode==='gear'&&!canGear()){pick.mode='job';pick.gear=[]}
  if(!canGear())pick.gear=[];
  if(pick.start==null&&!p.pick){const f=nextFree(pick,pick.date<siteNow().d?siteNow().d:pick.date);if(f)pick.date=f.date}
  pick.week=monday(pick.date);
  const M=['job',canGear()&&'gear',isAdmin()&&'block'].filter(Boolean);
  openSheet('book',`<div class="sh"><div><h2 id="bh"></h2></div>${X}</div><div class="sb">
${M.length>1?`<div class="seg">${M.map(m=>`<button type="button" data-do="mode" data-m="${m}">${MODES[m][0]}</button>`).join('')}</div>`:''}
${vehField(dr.vehicle)}${pickBox}${canGear()?NEED[dr.need]?`<input type="hidden" name="need" value="${dr.need}">`:'':needField(dr.need)}<div id="fJob" class="fs">${isAdmin()?coField(dr.company??myCo(),'Firma'):''}${whatField(dr.what,'job')}<div id="entry" class="fs">${entryFields(dr,dr)}</div>${noteField(dr.note)}${isAdmin()?whoFields(dr):asMe(meNow())}${SEEN}</div><label id="lWhy">Powód blokady<input id="fWhy" name="why" maxlength="80" value="${esc(dr.why)}" placeholder="np. święto, montaż dźwigu" autocomplete="off"></label></div>${foot('Zarezerwuj')}`,{pick});
  setMode(pick.mode);coToggle();if(dr.newco&&$('#fNew'))$('#fNew').value=dr.newco;fillWho();
}
function setMode(m){
  const p=Q.pick;p.mode=m;$$('.seg [data-m]',sheet).forEach(x=>x.setAttribute('aria-pressed',x.dataset.m===m));$('#bh').textContent=MODES[m][1];
  $('#lVeh').hidden=m!=='job';$('#fJob').hidden=m==='block';$('#entry').hidden=m!=='job';$('#lWhy').hidden=m!=='block';if($('#lNeed'))$('#lNeed').hidden=m!=='job';
  const w=WHAT[m]||WHAT.job;$('#tWhat').textContent=w[0];$('#fWhat').placeholder=w[1];
  if(m!=='block'&&p.dur>=S.cfg.close-S.cfg.open)p.dur=60;paintPick();
}
const coToggle=()=>{const s=$('#fCo');if(s)$('#newCo').hidden=s.value!=='+'};
/* Administrator: podpowiedz osobę, która ostatnio zamawiała dla tej firmy */
const contacts=c=>{const m=new Map();for(const p of S.people)if(p.company===c)m.set(p.name,{name:p.name,tel:p.phone||'',mail:p.mail||''});for(const j of[...S.jobs].sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))))if(j.company===c){const d=S.drivers.get(j.id);if(d?.name&&!m.has(d.name))m.set(d.name,{name:d.name,tel:d.tel||'',mail:d.mail||''})}return[...m.values()]};
const putWho=(c,auto)=>{for(const[i,k]of[['#fName','name'],['#fTel','tel'],['#fMail','mail']])$(i).value=c?.[k]||'';$('#fName').dataset.auto=auto?c?.name||'':''};
function fillWho(){const n=$('#fName'),f=$('#fCo');if(!n||!f||!$('#ppl'))return;const L=contacts(f.value);$('#ppl').innerHTML=L.map(c=>`<option value="${esc(c.name)}">`).join('');if(n.dataset.auto&&n.dataset.auto===n.value)putWho(L[0],true);else if(L[0]&&!n.value&&!$('#fTel').value&&!$('#fMail').value)putWho(L[0],true)}

function paintPick(){
  const p=Q.pick,box=$('#pick');if(!box)return;
  const d=p.date,full=S.cfg.close-S.cfg.open,W=[0,1,2,3,4,5,6].map(i=>add(p.week,i)).filter(works),blk=p.mode==='block',o=Q.kind==='move'&&job(Q.id);
  if(p.gate&&!exists(p.gate,d)&&p.mode==='job')p.gate='';p.gear=p.gear.filter(id=>exists(id,d));
  const thisW=monday(siteNow().d);
  put($('.pw',box),`<button type="button" class="x44" data-do="pw" data-n="-7" data-k="pw-" aria-label="Poprzedni tydzień"${p.week<=thisW?' disabled style="visibility:hidden"':''}>${IL}</button><b class="t">${W.length?dm(W[0])+' – '+dm(W.at(-1)):''}</b><button type="button" class="x44" data-do="pw" data-n="7" data-k="pw+" aria-label="Następny tydzień">${IR}</button>`);
  put($('.pd',box),W.map(x=>{const n=starts(p,x).filter(h=>h.at).length;return`<button type="button" data-do="pd" data-d="${x}" data-k="pd${x}" class="${n||p.mode==='gear'&&!p.gear.length?'':'none'}" aria-pressed="${x===d}" aria-label="${day(x)}, ${n?'wolne terminy: '+n:'brak wolnych terminów'}">${WD[dow(x)]}<b>${D(x).getUTCDate()}</b></button>`}).join(''));
  put($('#pStage'),S.stages.length>1?`W tym dniu obowiązuje etap: ${esc(stageAt(d).name)}`:'');
  const durs=[];for(let m=S.cfg.step;m<=Math.min(full,blk?full:480);m+=m<180?S.cfg.step:60)durs.push(m);if(!durs.includes(p.dur))durs.push(p.dur);if(blk&&!durs.includes(full))durs.push(full);durs.sort((a,b)=>a-b);
  const two=$('.two',box),G=placesAt(d,'gate'),opt=(v,t,sel,dis)=>`<option value="${esc(v)}"${sel?' selected':''}${dis?' disabled':''}>${esc(t)}</option>`;
  if(!two.contains(document.activeElement))put(two,`<label>${p.mode==='job'?'Czas rozładunku':'Jak długo'}<select id="pDur">${durs.map(m=>opt(m,m===full&&blk?'cały dzień':len(m),m===p.dur)).join('')}</select></label>`+
    (p.mode==='job'?`<label>Brama<select id="pGate">${opt('','Dowolna wolna',!p.gate)}${G.map(x=>opt(x.id,x.name+(takes(x.id,d,p.veh)?'':' (nie przyjmuje)'),x.id===p.gate,!takes(x.id,d,p.veh))).join('')}</select></label>`
    :blk&&!Array.isArray(p.target)?`<label>Co zamknąć<select id="pTarget">${opt('all','Cały plac',p.target==='all')}${opt('gates','Wszystkie bramy',p.target==='gates')}${placesAt(d).map(x=>opt(x.id,x.name,x.id===p.target)).join('')}</select></label>`:''));
  if(p.mode==='job'&&p.gate&&!takes(p.gate,d,p.veh)){p.gate='';two._h='';return paintPick()}
  const H=starts(p,d),sel=H.find(x=>x.s===p.start);
  if(p.start!=null){p.lost='';if(ready()&&!sel?.at){p.lost=abs(d,p.start)<openFrom()?`Na ${hm(p.start)} jest już za późno. Wybierz inną godzinę.`:`O ${hm(p.start)} nie ma już miejsca. Wybierz inną godzinę${p.gate?' albo bramę':''}.`;p.start=null}}
  let note=p.lost||'';
  /* dźwigi i windy: przy samym sprzęcie wybór jest przed godziną, przy dostawie po niej */
  const gear=placesAt(d).filter(x=>x.kind!=='gate'),chips=t=>gear.length&&canGear()?`<b>${t}</b><div class="ty" role="group" aria-label="${t}">${gear.map(x=>{const on=p.gear.includes(x.id),busy=!on&&p.start!=null&&!fits(d,x.id,p.start,p.start+p.dur,p.skip);return`<button type="button" data-do="pgear" data-id="${esc(x.id)}" data-k="pg${esc(x.id)}" aria-pressed="${on}"${busy?' disabled':''}>${esc(x.name)}${busy?', zajęte':''}</button>`}).join('')}</div>`:'';
  put($('#pg0'),p.mode==='gear'?chips('Który dźwig lub winda'):'');put($('#pg1'),p.mode==='job'?chips('Dźwig lub winda w tym samym czasie (opcjonalnie)'):'');
  const cur=x=>o&&d===o.date&&x.s===o.start;
  put($('.ph',box),p.mode==='gear'&&!p.gear.length?'':H.map(x=>`<button type="button" class="t${cur(x)?' cur':''}" data-do="ph" data-s="${x.s}" data-k="ph${x.s}" aria-pressed="${x.s===p.start}"${x.at?'':' disabled'}>${hm(x.s)}${cur(x)?'<br>teraz':''}</button>`).join(''));
  if(p.mode==='gear'&&!p.gear.length)note='Najpierw wybierz dźwig lub windę, wtedy pokażę wolne godziny.';
  else if(p.mode==='job'&&p.veh&&!G.some(x=>takes(x.id,d,p.veh)))note=`W tym dniu żadna brama nie przyjmuje: ${esc(p.veh)}.`;
  else if(!H.some(x=>x.at)){const f=nextFree(p,d<siteNow().d?siteNow().d:d);note=`${day(d)}: brak wolnego okna ${len(p.dur)}.`+(f?` <button type="button" class="b" data-do="pj" data-d="${f.date}" data-s="${f.s}">Najbliższe: ${day(f.date)}, ${hm(f.s)}</button>`:'')}
  else if(!note&&!isAdmin()&&S.cfg.notice&&abs(d,S.cfg.open)<openFrom())note=`Rezerwacja najpóźniej ${S.cfg.notice} h przed przyjazdem. Wcześniejszy termin ustawi tylko administrator${S.cfg.contact?': '+esc(S.cfg.contact):'.'}`;
  if(o&&!canGear()&&o.gear.length)note+=(note?' ':'')+'Po zmianie terminu administrator przydzieli sprzęt od nowa.';
  put($('#pNote'),note);
  const at=p.start==null?'':`${day(d)}, ${hm(p.start)}–${hm(p.start+p.dur)}`,ok=$('#ok');
  if(ok&&!Q.busy)ok.textContent=o?(!at||!changed(o,p)?'Wybierz nowy termin':d!==o.date||p.start!==o.start||p.dur!==o.end-o.start?'Przenieś na '+at:'Zapisz zmianę'):!at?'Wybierz godzinę':(blk?'Zablokuj ':'Zarezerwuj ')+at;
}
const changed=(j,p)=>{const t=slotOf(p);return t.date!==j.date||t.start!==j.start||t.end!==j.end||t.gate!==j.gate||canGear()&&!same(t.gear||[],j.gear)};

/* Szczegóły zajętego terminu: widzi je każdy, kto ma dostęp do grafiku */
const telTo=v=>/\d{3}/.test(v||'')?`<a href="tel:${esc(v.replace(/[^\d+]/g,''))}">${esc(v)}</a>`:esc(v), mailTo=v=>mailOk(v)?`<a href="mailto:${esc(v)}">${esc(v)}</a>`:esc(v);
function openJob(id){
  const j=job(id);if(!j)return;
  const c=co(j.company),can=canEdit(j),see=own(j),d=S.drivers.get(id)||{},m=lacks(j)?missing(j):[],bad=see&&clash(j),wt=waits(j),w=contact(j),btn=(a,t,k='')=>`<button type="button" class="b ${k}" data-do="${a}" data-id="${esc(id)}">${t}</button>`;
  const map=stageAt(j.date).plans.length?btn('onPlan','Pokaż na planie placu'):'';
  if(j.kind==='block')return openSheet('job',`<div class="sh"><div><h2>${esc(j.what||'Zamknięte')}</h2><p>${day(j.date)}, ${span(j)}, ${esc(where(j))}</p></div>${X}</div>${can?`<div class="sf"><p id="err" role="alert"></p>${btn('move','Zmień termin','go')}${btn('cancel','Usuń blokadę','bad')}</div>`:'<div class="sb"><p class="sub">To okno jest zamknięte przez administratora.</p></div>'}`,{id});
  const desk=[telTo(S.cfg.contact),mailTo(S.cfg.mail)].filter(Boolean),lines=a=>a.filter(Boolean).map(x=>`<span>${x}</span>`).join('');
  const kv=[['Miejsce',esc(where(j))+(wt?`<span class="warn">${wt==='Czeka na dźwig'?'czeka na przydział dźwigu':'czeka na przydział windy'}</span>`:'')],j.gate&&['Typ transportu',esc(j.vehicle||'brak')],[WHAT[j.gate?'job':'gear'][0],esc(j.what||'brak')],
    ['Rezerwuje',w?lines([esc(w.name),telTo(w.tel),mailTo(w.mail)]):lines(['nie podano',desk.length&&'<small>koordynator: '+desk.join(', ')+'</small>'])],j.gate&&['Kierowca',lines([telTo(d.phone)||'brak telefonu',d.plate&&esc(d.plate)])],
    see&&j.gate&&j.km!==''&&j.km!=null&&['Odległość',esc(j.km)+' km'],j.note&&['Uwagi',esc(j.note)]].filter(Boolean);
  const late=!can&&canWrite()&&see&&future(j),gearOnly=late&&!j.gate&&!canGear();
  openSheet('job',`<div class="sh co" style="${paint2(c.color)}"><div><h2>${esc(c.name)}</h2><p class="t">${day(j.date)}, ${span(j)}</p></div>${X}</div><div class="sb"><dl class="kv">${kv.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
${bad?`<p class="warn">${esc(bad)}. Zmień termin albo miejsce.</p>`:''}${wt&&isAdmin()?`<p class="warn">Firma potrzebuje ${j.need==='crane'?'dźwigu':'windy'}. Przydzielisz w „Zmień termin lub miejsce”.</p>`:''}${m.length?`<p class="warn">Do wjazdu brakuje: ${m.join(', ')}. Uzupełnij najpóźniej ${len(S.cfg.cutoff)||'0 min'} przed przyjazdem.</p>`:''}${late?`<p class="box">${gearOnly?'Rezerwacje sprzętu zmienia':`Do przyjazdu zostało mniej niż ${len(S.cfg.cutoff)}. Zmiany robi już`} tylko administrator${S.cfg.contact?': '+esc(S.cfg.contact):'.'}</p>`:''}${map}</div>
${can?`<div class="sf"><p id="err" role="alert"></p>${btn('move','Zmień termin lub miejsce','go')}<div class="btns">${btn('edit','Edytuj dane')}${btn('copy','Zarezerwuj podobną')}${btn('cancel','Odwołaj','bad')}</div></div>`:''}`,{id});
}
function openMove(id,pk){
  const j=job(id);if(!j||!canEdit(j))return;
  const pick=pk||{mode:j.kind==='block'?'block':j.gate?'job':'gear',date:j.date,dur:j.end-j.start,gate:j.gate,gear:canGear()&&j.kind!=='block'?[...j.gear]:[],target:ids(j),veh:j.vehicle||'',start:j.start,skip:id};
  if(!pk){if(!exists(pick.gate,pick.date)||!takes(pick.gate,pick.date,pick.veh))pick.gate='';if(!fit(pick,j.date,j.start)){pick.start=null;if(!starts(pick,j.date).some(x=>x.at)||j.date<siteNow().d)pick.date=nextFree(pick,siteNow().d>j.date?siteNow().d:j.date)?.date||j.date}pick.week=monday(pick.date)}
  openSheet('move',`<div class="sh"><div><h2>Zmień termin lub miejsce</h2><p class="t">${j.kind==='block'?esc(j.what):esc(co(j.company).name)}, teraz: ${day(j.date)}, ${span(j)}, ${esc(where(j))}</p></div>${X}</div><div class="sb">${pickBox}</div>${foot('Przenieś')}`,{id,pick});
}
function openEdit(id,v){
  const j=job(id);if(!j||!canEdit(j))return;const x=v||{...j,...S.drivers.get(id),...contact(j)},g=!j.gate;
  openSheet('edit',`<div class="sh"><div><h2>${g?'Dane rezerwacji':'Dane dostawy'}</h2><p class="t">${day(j.date)}, ${span(j)}, ${esc(where(j))}</p></div>${X}</div><div class="sb">${isAdmin()?coField(x.company,'Firma'):''}${g?'':vehField(x.vehicle)}${whatField(x.what,g?'gear':'job')}${g?'':(canGear()||j.gear.length?'':needField(x.need))+entryFields(x,x)}${noteField(x.note)}${isAdmin()?whoFields(x):''}${SEEN}</div>${foot('Zapisz dane')}`,{id});coToggle();fillWho();
}
function openMe(then,v){
  const p=v||person()||{},old=person();
  openSheet('me',`<div class="pic" role="img" aria-label="Wizualizacja wieży Liberty Tower"></div><div class="sh"><div><h2>${old?'Twoje dane':'Kto rezerwuje'}</h2><p>${old?'Zmiana telefonu i e-maila obejmie też Twoje przyszłe rezerwacje.':'Dane podajesz raz, potem rezerwujesz od razu.'}</p></div>${X}</div><div class="sb"><label>Imię i nazwisko<input id="fName" name="name" maxlength="80" value="${esc(p.name)}" autocomplete="name"></label><label>Telefon<input id="fTel" name="tel" type="tel" maxlength="24" value="${esc(p.phone??p.tel)}" autocomplete="tel"></label><label>E-mail<input id="fMail" name="mail" type="email" maxlength="120" value="${esc(p.mail)}" autocomplete="email"></label>${coField(p.company||(p.newco?'+':''),'Firma')}<p class="sub">Przy Twoich rezerwacjach te dane zobaczy każdy, kto ma dostęp do grafiku.</p></div>${foot(old?'Zapisz':then?'Dalej':'Zapisz i przejdź do grafiku',old&&!then?'<div class="btns"><button type="button" class="b" data-do="pair">Użyj na drugim urządzeniu</button><button type="button" class="b" data-do="logout">Wyloguj</button></div>':'')}`,{then});coToggle();if(p.newco)$('#fNew').value=p.newco;
}
function openColor(id){
  const c=co(id),used=new Map(S.companies.filter(x=>x.id!==id).map(x=>[x.color.toLowerCase(),x.name]));
  openSheet('color',`<div class="sh"><div><h2>Kolor firmy</h2><p>${esc(c.name)}</p></div>${X}</div><div class="sb"><div class="pal">${PAL.map(h=>`<button type="button" style="${paint2(h)}" data-do="setColor" data-c="${h}" aria-pressed="${h===c.color.toLowerCase()}" aria-label="${h}${used.has(h)?', używa '+esc(used.get(h)):''}">${used.has(h)?'zajęty':''}</button>`).join('')}</div><label>Inny kolor<input type="color" id="fColor" value="${c.color}"></label></div><div class="sf"><p id="err" role="alert"></p></div>`,{id});
}

/* ---------- hasło administratora i linki ---------- */
function openPass(k){
  const f=(id,n,t,a)=>`<label>${t}<input id="${id}" name="${n}" type="password" maxlength="200" autocomplete="${a}"></label>`,two=f('pw','password',k==='pass'?'Nowe hasło':'Hasło (co najmniej 10 znaków)','new-password')+f('pw2','again','Powtórz hasło','new-password');
  openSheet(k,`<div class="sh"><div><h2>${{setup:'Ustaw hasło administratora',login:'Logowanie administratora',pass:'Zmień hasło'}[k]}</h2>${k==='setup'?'<p>Zapisz je w bezpiecznym miejscu, na przykład w menedżerze haseł.</p>':''}</div>${X}</div><div class="sb"><input type="text" name="username" value="administrator" autocomplete="username" hidden>${k==='login'?f('pw','password','Hasło','current-password'):k==='pass'?f('pw0','old','Obecne hasło','current-password')+two:two}</div>${foot({setup:'Ustaw hasło',login:'Zaloguj',pass:'Zmień hasło'}[k])}`);
  $('#pw0,#pw',sheet)?.focus();
}
function openLink(l){openSheet('link',`<div class="sh"><div><h2>Drugie urządzenie</h2><p>Otwórz ten link na telefonie lub komputerze w ciągu 15 minut. Będzie tam działać Twoje konto, więc nie wysyłaj go nikomu.</p></div>${X}</div><div class="sb"><label>Link<input readonly value="${esc(l)}"></label></div><div class="sf"><p id="err" role="alert"></p><button type="button" class="b go" data-do="copyPair">Kopiuj link</button></div>`,{text:l})}
const copy=(t,b)=>Promise.resolve().then(()=>navigator.clipboard.writeText(t)).then(()=>{const o=b.textContent;b.textContent='Skopiowano';setTimeout(()=>b.isConnected&&(b.textContent=o),2500)},()=>{const i=b.parentElement.querySelector('input')||$('input',sheet);i?.focus();i?.select();toast('Link jest zaznaczony, skopiuj go ręcznie')});

/* ---------- zapisywanie z arkusza ---------- */
const val=()=>Object.fromEntries([...new FormData($('form',sheet))].map(([k,v])=>[k,String(v).trim()]));
const say=(t,el)=>{const e=$('#err');if(e)e.textContent=t;el?.focus();return false};
async function run(fn){
  if(Q.busy)return;const me=Q,ok=$('#ok'),t=ok?.textContent;me.busy=true;if($('#err'))$('#err').textContent='';if(ok){ok.disabled=true;ok.textContent='Zapisuję…'}
  try{await fn()}catch(e){if(Q===me&&sheet.open)say(why(e));else toast(why(e))}
  me.busy=false;if(ok){ok.disabled=false;ok.textContent=t}if(Q===me&&Q.pick)paintPick();
}
async function needCo(v){ /* zwraca id firmy; nową zakłada od razu z wolnym kolorem */
  if(v.company!=='+')return v.company;
  const has=S.companies.find(c=>c.name.toLowerCase()===v.newco.toLowerCase());if(has)return has.id;
  const id=newId();await S.store.put('companies/'+id,{name:v.newco,color:nextColor(),at:new Date().toISOString()});return id;
}
const nextColor=()=>PAL.find(h=>!S.companies.some(c=>c.color.toLowerCase()===h))||PAL[S.companies.length%PAL.length];
const okCo=v=>!v.company?say('Wybierz firmę.',$('#fCo')):v.company==='+'&&!v.newco?say('Wpisz nazwę firmy.',$('#fNew')):true;
const short7=v=>v.replace(/\D/g,'').length<7;
function okData(v,gear){
  if(!gear&&!v.vehicle)return say('Wybierz typ transportu.',$('#fVeh'));
  if(!v.what)return say(gear?'Wpisz, do czego potrzebny jest sprzęt.':'Wpisz materiał.',$('#fWhat'));
  if(!gear&&v.phone&&short7(v.phone))return say('Telefon kierowcy jest za krótki.',$('#fPhone'));
  if(!gear&&v.km&&!/^\d{1,5}$/.test(v.km))return say('Odległość wpisz jako liczbę kilometrów.',$('#fKm'));
  if(v.tel&&short7(v.tel))return say('Telefon osoby rezerwującej jest za krótki.',$('#fTel'));
  if(v.mail&&!mailOk(v.mail))return say('Sprawdź adres e-mail osoby rezerwującej.',$('#fMail'));return true}
const jobData=(v,gear)=>gear?{what:v.what,note:v.note}:{what:v.what,vehicle:v.vehicle,km:v.km===''?'':+v.km,note:v.note};
const whoOf=v=>isAdmin()?{name:v.name,tel:v.tel,mail:v.mail}:{name:meNow()?.name||'',tel:meNow()?.phone||'',mail:meNow()?.mail||''};
const drvData=(v,date,who,gear)=>({plate:gear?'':v.plate.toUpperCase(),phone:gear?'':v.phone,date,name:who.name||'',tel:who.tel||'',mail:who.mail||''});
const save={
  async book(){
    const v=val(),p=Q.pick,gear=p.mode==='gear',stamp=()=>({by:S.me.id,status:'on',at:new Date().toISOString()});
    if(p.mode==='job'&&!v.vehicle)return say('Wybierz typ transportu.',$('#fVeh'));
    if(gear&&!p.gear.length)return say('Wybierz dźwig lub windę.',$('#pg0 button'));
    if(p.start==null)return say('Wybierz godzinę.',$('.ph button:not([disabled])',sheet));
    if(p.mode==='block'){if(!v.why)return say('Podaj powód blokady.',$('#fWhy'));
      return run(async()=>{const id=newId(),t=slotOf(p);await reserve(id,t,()=>S.store.put('deliveries/'+id,{...t,kind:'block',what:v.why,...stamp()}));Q.done=true;closeSheet();show(p.date);toast(`Zablokowano: ${day(t.date)}, ${span(t)}, ${where({...t,kind:'block'})}`,()=>S.store.del('deliveries/'+id),'Blokada usunięta')})}
    if(isAdmin()&&!okCo(v)||!okData(v,gear))return;
    const t=slotOf(p),who=whoOf(v);if(!ids(t).length)return say('To okno jest już zajęte. Wybierz inną godzinę.');
    await run(async()=>{const company=isAdmin()?await needCo(v):myCo(),id=newId(),drv=drvData(v,t.date,who,gear);
      await reserve(id,t,async()=>{await S.store.put('deliveries/'+id,{...t,kind:'job',company,...jobData(v,gear),need:gear?'':v.need||'',notice:isAdmin()&&company!==myCo()?{t:'new'}:null,...stamp()});await S.store.put('drivers/'+id,drv)});
      S.draft=null;Q.done=true;closeSheet();show(t.date);toast(`Zarezerwowano: ${day(t.date)}, ${span(t)}, ${where(t)}`,async()=>{await S.store.del('deliveries/'+id);await S.store.del('drivers/'+id)},'Rezerwacja cofnięta')});
  },
  async move(){const j=job(Q.id),p=Q.pick;if(!j)return say('Tej rezerwacji już nie ma w grafiku.');if(p.start==null)return say('Wybierz godzinę.',$('.ph button:not([disabled])',sheet));if(!changed(j,p))return say('Nic się nie zmieniło. Wybierz inny termin lub miejsce.');
    await run(async()=>{const t=slotOf(p);await moveJob(j,t);closeSheet();show(t.date)})},
  async edit(){const j=job(Q.id),v=val();if(!j)return say('Tej rezerwacji już nie ma w grafiku.');const g=!j.gate;if(isAdmin()&&!okCo(v)||!okData(v,g))return;
    if(!g&&v.vehicle!==j.vehicle&&!takes(j.gate,j.date,v.vehicle))return say(`${place(j.gate,j.date).name} nie przyjmuje: ${v.vehicle}. Najpierw zmień bramę.`,$('#fVeh'));
    await run(async()=>{const company=isAdmin()?await needCo(v):j.company,who=isAdmin()?whoOf(v):contact(j)||whoOf(v);await S.store.patch('deliveries/'+j.id,{company,...jobData(v,g),...('need'in v?{need:v.need}:{})});await S.store.put('drivers/'+j.id,drvData(v,j.date,who,g));Q.done=true;closeSheet();toast('Zapisano dane')})},
  async me(){
    const v=val();if(!v.name)return say('Podaj imię i nazwisko.',$('#fName'));if(short7(v.tel))return say('Podaj numer telefonu.',$('#fTel'));if(!mailOk(v.mail))return say('Podaj adres e-mail.',$('#fMail'));if(!okCo(v))return;
    await run(async()=>{const then=Q.then,g={name:v.name,phone:v.tel,mail:v.mail};
      const company=await needCo(v);await S.store.put('people/'+S.me.id,{name:g.name,phone:g.phone,mail:g.mail,company});S.me.write=true;
      for(const j of S.jobs)if(j.by===S.me.id&&j.status!=='off'&&future(j)&&S.drivers.has(j.id))await S.store.patch('drivers/'+j.id,{name:g.name,tel:g.phone,mail:g.mail});
      closeSheet();await wait(60);if(then)openBook(then);else toast('Zapisano. Możesz rezerwować dostawy')})},
  async stage(){
    const st=Q.st;st.name=st.name.trim();if(!st.name)return say('Podaj nazwę etapu.',$('#sName'));
    if($('#sFrom')){if(!dateOk(st.from))return say('Podaj, od kiedy obowiązuje etap.',$('#sFrom'));if(S.stages.some(s=>s.id!==st.id&&s.from===st.from))return say('Inny etap zaczyna się tego samego dnia.',$('#sFrom'))}
    const no=st.places.findIndex(p=>!p.name.trim());if(no>=0)return say('Każde miejsce musi mieć nazwę.',$('#pn'+no));
    if(!st.places.some(p=>p.kind==='gate'))return say('Etap musi mieć przynajmniej jedną bramę.');
    await run(async()=>{const v={name:st.name,from:st.from,note:st.note.trim(),places:st.places.map(p=>({...p,name:p.name.trim()}))};
      if(st.fresh)await S.store.put('stages/'+st.id,{...v,plans:[]});else{const s=stageOf(st.id);if(!s)throw{say:'Tego etapu już nie ma.'};await saveStage(s,v)}
      if(st.fresh||S.stage!==st.id){S.stage=st.id;S.pi=0;S.pin=''}Q.done=true;closeSheet();await wait(80);const n=S.jobs.filter(j=>j.status!=='off'&&clash(j)).length;
      toast(n?`Etap zapisany. ${plural(n,'rezerwacja wymaga','rezerwacje wymagają','rezerwacji wymaga')} zmiany miejsca, są zaznaczone na liście`:'Etap zapisany')})
  },
  async pin(){const{sid,pid,fresh,...p}=Q.pin;p.text=p.text.trim();if(!p.text)return say('Wpisz treść.',$('#nText'));
    await run(async()=>{await setPins(sid,pid,L=>fresh?[...L,p]:L.map(x=>x.id===p.id?p:x));S.pin=p.id;Q.done=true;closeSheet();toast(fresh?'Punkt dodany':'Punkt zapisany')})},
  /* hasła idą tylko na serwer, strona ich nie zapamiętuje */
  async setup(){const v=val();if(v.password.length<10)return say('Hasło musi mieć co najmniej 10 znaków.',$('#pw'));if(v.password!==v.again)return say('Hasła się różnią.',$('#pw2'));await run(async()=>{await api('setup',{password:v.password});location.replace('/')})},
  async login(){const v=val();if(!v.password)return say('Wpisz hasło.',$('#pw'));await run(async()=>{await api('login',{password:v.password});location.replace('/')})},
  async pass(){const v=val();if(v.password.length<10)return say('Nowe hasło musi mieć co najmniej 10 znaków.',$('#pw'));if(v.password!==v.again)return say('Nowe hasła się różnią.',$('#pw2'));await run(async()=>{await api('password',{old:v.old,password:v.password});closeSheet();toast('Hasło zmienione. Inne urządzenia administratora zostały wylogowane')})},
  async job(){},async color(){},async link(){}
};
/* pokaż dzień, w którym właśnie coś się zmieniło */
function show(d){if(S.view==='dzien'||S.view==='tydzien'){S.date=d;hash()}soon()}

/* ========== 7. Komunikat z cofaniem ========== */
let tt;
function toast(msg,undo,done){clearTimeout(tt);const t=$('#toast');t.innerHTML=`<div><span></span>${undo?'<button>Cofnij</button>':''}</div>`;$('span',t).textContent=msg;
  if(undo)$('button',t).onclick=async e=>{e.target.disabled=true;clearTimeout(tt);try{await undo();toast(done||'Cofnięto')}catch(x){toast(why(x))}};
  tt=setTimeout(()=>t.innerHTML='',undo?10000:msg.length>60?7000:4500)}

/* ========== 8. Przeciąganie pasków myszą ========== */
let drag=null,noClick=0;
addEventListener('pointerdown',e=>{const b=e.target.closest?.('.job.can');if(!b||e.pointerType!=='mouse'||e.button)return;const r=b.getBoundingClientRect(),l=b.closest('.lane'),x=l.classList.contains('x');drag={j:job(b.dataset.id),b,x,from:l.dataset.g,x0:e.clientX,y0:e.clientY,off:x?e.clientX-r.left:e.clientY-r.top}});
addEventListener('pointermove',e=>{
  const f=e.target.closest?.('button.free[data-do=free]');
  if(!drag){if(e.pointerType==='mouse')hint(f,e);return}
  if(!drag.on){if(Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<6)return;drag.on=true;drag.b.classList.add('lift');hint();drag.g=document.createElement('div');document.body.style.cursor='grabbing'}
  const L=document.elementsFromPoint(e.clientX,e.clientY).find(n=>n.classList.contains('lane'));drag.to=null;if(!L)return drag.g.remove();
  const j=drag.j,r=L.getBoundingClientRect(),a=+L.dataset.a,b=+L.dataset.b,n=j.end-j.start,k=drag.x?(e.clientX-drag.off-r.left)/r.width:(e.clientY-drag.off-r.top)/r.height;
  const s=Math.max(S.cfg.open,Math.min(S.cfg.close-n,Math.round((a+k*(b-a))/S.cfg.step)*S.cfg.step)),d=L.dataset.d,to=L.dataset.g;
  /* upuszczenie na sąsiednim pasie tego samego rodzaju zmienia bramę, dźwig albo windę */
  const use=to===drag.from?{gate:j.gate,gear:j.gear}:j.kind!=='block'&&place(to,d).kind===place(drag.from,j.date).kind?j.gate===drag.from?{gate:to,gear:j.gear}:{gate:j.gate,gear:[...new Set(j.gear.map(x=>x===drag.from?to:x))]}:null;
  const need=use?j.kind==='block'||canGear()?ids(use):[use.gate]:[],wrong=!use?'nie tutaj':!inTime(d,s)?'za późno':use.gate&&!takes(use.gate,d,j.vehicle)?'nie ten transport':need.every(id=>fits(d,id,s,s+n,j.id))?'':'zajęte';
  drag.g.className='ghost t'+(wrong?' bad':'');drag.g.style.cssText=`--s:${s-a};--l:${n}`;drag.g.textContent=drag.g.dataset.t=wrong||hm(s)+'–'+hm(s+n);L.append(drag.g);if(!wrong)drag.to={date:d,start:s,end:s+n,...use};
});
const drop=ok=>{if(!drag)return;const{on,g,b,j,to}=drag;drag=null;if(!on)return;g.remove();b.classList.remove('lift');document.body.style.cursor='';noClick=performance.now();
  if(ok&&to&&!(to.date===j.date&&to.gate===j.gate&&to.start===j.start&&same(to.gear,j.gear)))moveJob(j,to).catch(e=>toast(why(e)));soon()};
addEventListener('pointerup',()=>drop(true));addEventListener('pointercancel',()=>drop(false));addEventListener('keydown',e=>{if(e.key==='Escape'&&drag?.on)drop(false)});
/* podpowiedź godziny pod kursorem w wolnym oknie */
let hg=null;
const atPoint=(el,e)=>{const r=el.getBoundingClientRect(),s=+el.dataset.s,n=el.dataset.e-s,k=el.closest('.x')?(e.clientX-r.left)/r.width:(e.clientY-r.top)/r.height;return Math.max(s,Math.min(el.dataset.e-S.cfg.step,floorS(s+k*n)))};
function hint(el,e){if(!el){hg?.remove();hg=null;return}const L=el.parentElement,s=atPoint(el,e),n=Math.min(60,el.dataset.e-s);hg??=document.createElement('div');hg.className='ghost t';hg.style.cssText=`--s:${s-L.dataset.a};--l:${n}`;hg.textContent=hg.dataset.t='+ '+hm(s);if(hg.parentElement!==L)L.append(hg)}
document.documentElement.addEventListener('pointerleave',()=>hint());

/* ========== 9. Kliknięcia i formularze ========== */
function go(v){if(S.hint){S.hint=false;$('#toast').innerHTML=''}S.view=v;keep('view',v);V._h=null;V.innerHTML='';main.scrollTop=0;scrolled=v!=='dzien';hash();paint()}
const has=b=>{const j=job(b.dataset.id);if(j&&j.status!=='off')return true;closeSheet();toast('Tej rezerwacji już nie ma w grafiku');return false};
const draftOf=s=>({id:s.id,name:s.name,from:s.from,note:s.note,places:s.places.map(p=>({...p,types:[...p.types]}))});
const acts={
  go:b=>go(b.dataset.v),new:()=>openBook(),close:closeSheet,
  day:b=>{S.date=b.dataset.d;if(S.view!=='dzien')return go('dzien');scrolled=isAdmin();hash();soon()},
  week:b=>{const m=add(monday(S.date),+b.dataset.n);S.date=workday(m);scrolled=isAdmin();if(m<S.base&&!S.demo){S.base=m;listen()}hash();soon()},
  today:()=>{S.date=workday(siteNow().d);scrolled=false;hash();soon()},
  only:b=>{S.only=S.only===b.dataset.c?'':b.dataset.c;soon()},
  group:b=>{S.group=b.dataset.g;keep('group',S.group);soon()},
  me:()=>isAdmin()?go('panel'):S.demo?0:openMe(),meFrom:()=>{const p=Q.pick;S.draft=val();Q.done=true;openMe({pick:p})},
  ask:()=>toast('Dźwigi i windy rezerwuje administrator. W swojej dostawie zaznacz, że potrzebujesz dźwigu lub windy.'),
  free:(b,e)=>{const s=e.detail?atPoint(b,e):+b.dataset.s,g=b.dataset.g,k=place(g,b.dataset.d).kind;openBook({date:b.dataset.d,start:s,dur:Math.min(60,b.dataset.e-s),...(k==='gate'?{mode:'job',gate:g}:{mode:'gear',gear:[g]})})},
  job:b=>openJob(b.dataset.id),move:b=>has(b)&&openMove(b.dataset.id),edit:b=>has(b)&&openEdit(b.dataset.id),
  copy:b=>{if(!has(b))return;const j=job(b.dataset.id),{id,date,...d}={...S.drivers.get(j.id),...contact(j)};void id;void date;openBook({mode:j.gate?'job':'gear',date:j.date,dur:j.end-j.start,gate:j.gate,gear:canGear()?[...j.gear]:[],values:{company:j.company,what:j.what,vehicle:j.vehicle,km:j.km,note:j.note,need:j.need,...d}})},
  cancel:b=>has(b)&&run(async()=>{await cancelJob(job(b.dataset.id));closeSheet()}),
  seen:b=>{const j=job(b.dataset.id);S.store.patch('deliveries/'+j.id,{notice:null}).catch(e=>toast(why(e)))},
  mode:b=>setMode(b.dataset.m),
  pw:b=>{Q.pick.week=add(Q.pick.week,+b.dataset.n);const d=workday(Q.pick.week);if(monday(d)===Q.pick.week){Q.pick.date=d<siteNow().d?workday(siteNow().d):d;Q.pick.start=null;Q.pick.lost=''}paintPick()},
  pd:b=>{Q.pick.date=b.dataset.d;Q.pick.lost='';paintPick()},ph:b=>{Q.pick.start=+b.dataset.s;$('#err').textContent='';paintPick()},
  pj:b=>{Q.pick.date=b.dataset.d;Q.pick.week=monday(b.dataset.d);Q.pick.start=+b.dataset.s;paintPick()},
  pgear:b=>{const g=Q.pick.gear,i=g.indexOf(b.dataset.id);i<0?g.push(b.dataset.id):g.splice(i,1);$('#err').textContent='';paintPick()},
  stage:b=>{S.stage=b.dataset.id;S.pi=0;S.pin='';if(S.view!=='plac')go('plac');else soon()},
  stageNew:()=>{const l=S.stages.at(-1);openStage({...draftOf(l),id:newId(),name:'Etap '+(S.stages.length+1),from:'',note:'',fresh:true})},
  stageEdit:b=>openStage(draftOf(stageOf(b.dataset.id))),
  stageDel:()=>{const s=stageOf(Q.st.id);if(!s)return closeSheet();run(async()=>{const v={name:s.name,from:s.from,note:s.note,places:s.places,plans:s.plans.map(bare)};let back=false;await S.store.del('stages/'+s.id);S.stage='';S.pi=0;S.pin='';Q.done=true;closeSheet();
    toast('Usunięto: '+s.name,async()=>{back=true;await S.store.put('stages/'+s.id,v)},'Etap przywrócony');if(!S.demo)setTimeout(()=>back||purge(s.plans),11000)})},
  plAdd:b=>{const k=b.dataset.kind,P=Q.st.places,n=P.filter(p=>p.kind===k).length+1;P.push({id:k[0]+newId(),kind:k,name:KINDS[k].one+' '+n,types:[]});paintPlaces(P.length-1)},
  plDel:b=>{Q.st.places.splice(+b.dataset.i,1);paintPlaces()},
  ty:b=>{const p=Q.st.places[+b.dataset.i],t=b.dataset.t,i=p.types.indexOf(t);if(!t)p.types=[];else i<0?p.types.push(t):p.types.splice(i,1);paintPlaces()},
  upload:()=>$('#files').click(),pic:b=>{S.pi=+b.dataset.i;S.pin='';soon()},picDel:b=>delPic(+b.dataset.i),
  zoom:b=>{const s=curStage(),p=curPic(s);if(!p)return;if(S.pin&&!b.dataset.force){S.pin='';return paint()}openZoom(s,p)},zi:()=>zAt(1.6),zo:()=>zAt(1/1.6),zc:()=>zoom.close(),zMid:()=>{const r=zoom.getBoundingClientRect();aim(r.left+r.width/2,r.top+r.height/2)},
  pin:b=>{const id=b.dataset.id,l=b.dataset.from;if(Z&&performance.now()-(Z.done||-1e3)<600)return; /* już wybrany przy puszczeniu palca */
    S.pin=S.pin===id&&!l?'':id;paint();if(l)$('.plan',V)?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})},
  pinNew:()=>{const s=curStage(),p=curPic(s);S.pin='';if(p)openZoom(s,p,{id:newId(),t:'tip',x:null,y:null,ref:'',text:'',fresh:true,sid:s.id,pid:p.id})},
  pinEdit:b=>{const s=curStage(),p=curPic(s),q=p?.pins.find(x=>x.id===b.dataset.id);if(q)openPin({...q,sid:s.id,pid:p.id})},
  pinMove:()=>{const d=Q.pin,s=stageOf(d.sid),p=s?.plans.find(x=>x.id===d.pid);if(!p)return say('Tego planu już nie ma.');closeSheet();openZoom(s,p,d)},
  pinDel:()=>{const q=Q.pin;run(async()=>{let old=[];await setPins(q.sid,q.pid,L=>{old=L;return L.filter(x=>x.id!==q.id)});S.pin='';Q.done=true;closeSheet();toast('Punkt usunięty',()=>setPins(q.sid,q.pid,()=>old),'Punkt przywrócony')})},
  pinCopy:()=>{const s=curStage(),p=curPic(s),o=oldPins(s);setPins(s.id,p.id,()=>o.map(q=>({...q,id:newId()}))).then(()=>toast('Punkty skopiowane, sprawdź ich miejsca',()=>setPins(s.id,p.id,()=>[]),'Punkty usunięte')).catch(e=>toast(why(e)))},
  pt:b=>{Q.pin.t=b.dataset.t;$$('.kinds [data-t]',sheet).forEach(x=>x.setAttribute('aria-pressed',x===b))},
  onPlan:b=>{const j=job(b.dataset.id),s=j&&stageAt(j.date);if(!s)return;let i=0,pin='';s.plans.forEach((p,n)=>{const q=!pin&&pinsOf(p).find(x=>x.ref&&ids(j).includes(x.ref));if(q){i=n;pin=q.id}});closeSheet();S.stage=s.id;S.pi=i;S.pin=pin;go('plac')},
  color:b=>openColor(b.dataset.id),setColor:b=>run(async()=>{await S.store.patch('companies/'+Q.id,{color:b.dataset.c});closeSheet()}),
  coDel:b=>{const c=co(b.dataset.id);S.store.del('companies/'+c.id).then(()=>toast('Usunięto firmę '+c.name,()=>S.store.put('companies/'+c.id,{name:c.name,color:c.color}),'Firma przywrócona')).catch(e=>toast(why(e)))},
  peDel:b=>{const{id,...p}=S.people.find(x=>x.id===b.dataset.id);S.store.del('people/'+id).then(()=>toast('Usunięto: '+p.name,()=>S.store.put('people/'+id,p),'Osoba przywrócona')).catch(e=>toast(why(e)))},
  setup:()=>openPass('setup'),login:()=>openPass('login'),pass:()=>openPass('pass'),
  logout:()=>api('logout',{}).then(()=>location.replace('/'),e=>toast(why(e))),
  pair:()=>run(async()=>openLink((await api('pair',{})).link)),
  copyLink:b=>copy(S.link||$('#gLink')?.value,b),copyPair:b=>copy(Q.text,b),
  newLink:()=>api('link',{}).then(r=>{S.link=r.link;soon();toast('Nowy link gotowy. Stary już nie działa')},e=>toast(why(e))),
  vehAdd:()=>{const i=$('#vehNew'),t=i.value.trim();if(!t)return i.focus();if(!cfgVeh.some(x=>x.toLowerCase()===t.toLowerCase()))cfgVeh.push(t);i.value='';paintVeh();i.focus()},
  vehDel:b=>{cfgVeh.splice(+b.dataset.i,1);paintVeh()},
  demo:()=>{demoOn();S.date=workday(siteNow().d);go(S.view==='plac'?'plac':wide()?'tydzien':'dzien')},
  demoOff:()=>{S.demo=false;S.only='';S.stage='';S.pi=0;S.pin='';S.companies=[];S.people=[];S.admins=[];S.jobs=[];S.byDay=new Map();S.drivers=new Map();S.raw=[];S.cfg=cleanCfg();setStages();S.off.forEach(f=>f());S.off=[];S.got={};if(S.live){S.store=S.live;listen()}else{S.store=null;S.err=S.shut||'link'}go(S.view==='plac'?'plac':wide()?'tydzien':'dzien')},
  again:()=>{S.err='';S.live?.again();listen()}
};
document.addEventListener('click',e=>{if(performance.now()-noClick<80){e.preventDefault();return}
  const b=e.target.closest('[data-do]');if(b)acts[b.dataset.do]?.(b,e);
  else if(e.target===sheet&&!['book','edit','me','stage','pin','link','login','setup','pass'].includes(Q.kind))closeSheet()});
document.addEventListener('submit',e=>{e.preventDefault();
  if(e.target.id==='addCo'){const i=$('#coName'),name=i.value.trim();if(!name)return i.focus();if(S.companies.some(c=>c.name.toLowerCase()===name.toLowerCase()))return toast('Firma '+name+' już jest na liście');
    i.value='';S.store.put('companies/'+newId(),{name,color:nextColor(),at:new Date().toISOString()}).catch(x=>{i.value=name;toast(why(x))});return}
  if(e.target.id==='cfgForm')return saveCfg();
  if(sheet.contains(e.target))save[Q.kind]?.()});
function saveCfg(){ /* zapisuję tylko to, co zmieniono w formularzu, reszta zostaje taka jak w bazie */
  const f=readCfg(),was=JSON.parse(cfg0),v={...S.cfg},er=$('#cfgErr');er.textContent='';for(const k in f)if(JSON.stringify(f[k])!==JSON.stringify(was[k]))v[k]=f[k];
  if(v.close-v.open<60)return er.textContent='Ostatni wyjazd musi być co najmniej godzinę po pierwszej dostawie.';
  if(!v.days.length)return er.textContent='Zaznacz przynajmniej jeden dzień.';
  if(!v.vehicles.length)return er.textContent='Zostaw przynajmniej jeden typ transportu.';
  if(v.mail&&!mailOk(v.mail))return er.textContent='Sprawdź adres e-mail koordynatora.';
  S.store.put('config/site',v).then(()=>{cfg0=JSON.stringify(f);toast('Ustawienia zapisane');soon()}).catch(e=>er.textContent=why(e));
}
document.addEventListener('input',e=>{const t=e.target,st=Q.st;if(t.id==='q'){S.q=t.value;paintList()}else if(t.id==='nText')Q.pin.text=t.value;else if(st){if(t.id==='sName')st.name=t.value;else if(t.id==='sFrom')st.from=t.value;else if(t.id==='sNote')st.note=t.value;else if(t.dataset.pn)st.places[t.dataset.pn].name=t.value}});
document.addEventListener('change',e=>{const t=e.target,p=Q.pick,bad=x=>toast(why(x)),pickBy=(k,v)=>{p[k]=v;t.blur();paintPick()};
  if(t.id==='pDur')pickBy('dur',+t.value);else if(t.id==='pGate')pickBy('gate',t.value);else if(t.id==='pTarget')pickBy('target',t.value);
  else if(t.id==='fVeh'&&p){p.veh=t.value;$('#err').textContent='';paintPick()}
  else if(t.id==='files'){const f=[...t.files];t.value='';upload(f,curStage().id)}
  else if(t.id==='fCo'){coToggle();fillWho();if(t.value==='+')$('#fNew').focus()}
  else if(t.id==='fName'&&$('#ppl')){const c=contacts($('#fCo').value).find(c=>c.name===t.value.trim());if(c)putWho(c)}
  else if(t.id==='nRef')Q.pin.ref=t.value;
  else if(t.id==='role'){S.role=t.value;if(S.role!=='admin'&&S.view==='panel')go('dzien');else{V._h=null;soon()}}
  else if(t.id==='fColor')run(async()=>{await S.store.patch('companies/'+Q.id,{color:t.value});closeSheet()});
  else if(t.dataset.co){const name=t.value.trim(),c=co(t.dataset.co);if(!name)t.value=c.name;else if(name!==c.name)S.store.patch('companies/'+c.id,{name}).catch(bad)}
  else if(t.dataset.ok)S.store.patch('people/'+t.dataset.ok,{ok:!!t.value}).then(()=>toast('Zapisano')).catch(bad);
  else if(t.dataset.pe)S.store.patch('people/'+t.dataset.pe,{company:t.value}).catch(bad)});
/* plan można też upuścić myszą na zakładce Plac */
addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect=S.view==='plac'&&canUpload()?'copy':'none'}});
addEventListener('drop',e=>{if(!e.dataTransfer?.files.length)return;e.preventDefault();if(S.view==='plac'&&canUpload())upload([...e.dataTransfer.files],curStage().id)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='vehNew'){e.preventDefault();acts.vehAdd()}});
document.addEventListener('focusout',()=>{if(S.view==='panel')soon()});
sheet.addEventListener('close',()=>{if(sheet.open)return;if(Q.kind==='book'&&!Q.done){const v=val();S.draft=v.what||v.note||v.plate||v.phone||v.why?v:null}Q={};sheet.innerHTML='';soon()});

/* ========== 10. Adres, zegar, start ========== */
const VIEWS=['dzien','tydzien','lista','plac','panel'];
function hash(){const h='#'+S.view+(S.view==='dzien'||S.view==='tydzien'?'-'+S.date:'');if(location.hash!==h)location.hash=h}
function readHash(){const m=/^#(dzien|tydzien|lista|plac|panel)(?:-(\d{4}-\d\d-\d\d))?$/.exec(location.hash);if(!m)return false;if(m[2]&&dateOk(m[2]))S.date=m[2];S.view=m[1];return true}
addEventListener('hashchange',()=>{const v=S.view,d=S.date;if(readHash()&&(v!==S.view||d!==S.date)){if(v!==S.view){V._h=null;V.innerHTML=''}soon()}});
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(soon,120)});
setInterval(()=>{if(!document.hidden)soon()},30000);document.addEventListener('visibilitychange',()=>document.hidden||soon());

/* Przykład: wymyślone firmy, dwa etapy i schematyczny rysunek placu */
function planPic(gates,big){
  const G=gates.map((n,i)=>{const[x,y]=[[70,560],[930,560],[930,190]][i];return`<rect x="${x-46}" y="${y-17}" width="92" height="34" rx="8" fill="#17374f"/><text x="${x}" y="${y+6}" text-anchor="middle" font-size="18" font-weight="600" fill="#fff">${n}</text>`}).join('');
  const C=[['Dźwig 1',395,235],['Dźwig 2',640,430]].map(([n,x,y])=>`<circle cx="${x}" cy="${y}" r="190" fill="none" stroke="#f0a400" stroke-width="2.5" stroke-dasharray="9 9"/><path d="M${x-15} ${y}h30M${x} ${y-15}v30" stroke="#b97700" stroke-width="7"/><text x="${x+22}" y="${y-12}" font-size="18" font-weight="600" fill="#7d5000">${n}</text>`).join('');
  const s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 720" width="1600" height="1152" font-family="Arial,sans-serif"><rect width="1000" height="720" fill="#eef2f4"/><path d="M0 640h1000v80H0z" fill="#cfd8dd"/><path d="M0 680h1000" stroke="#fff" stroke-width="4" stroke-dasharray="28 20"/><text x="500" y="708" text-anchor="middle" font-size="18" fill="#576a79">ulica</text><path d="M70 90h860v520H70z" fill="#fff" stroke="#8ea0ac" stroke-width="5"/><path d="M118 560h764v-370h48" fill="none" stroke="#dbe3e8" stroke-width="54"/><path d="M300 170h380v290H300z" fill="${big?'#b9d0e2':'#dfe9f0'}" stroke="#6d8ba3" stroke-width="3"/><text x="490" y="${big?300:330}" text-anchor="middle" font-size="26" font-weight="600" fill="#23475f">${big?'Wieża':'Wykop'}</text><path d="M740 240h130v120H740z" fill="#f5ecd6" stroke="#cbb27a" stroke-width="2"/><text x="805" y="306" text-anchor="middle" font-size="18" fill="#7d6530">Składowisko</text>${big?[0,1].map(i=>`<rect x="${682}" y="${200+i*70}" width="38" height="50" fill="#6a45d8"/><text x="701" y="${231+i*70}" text-anchor="middle" font-size="16" font-weight="600" fill="#fff">W${i+1}</text>`).join(''):''}${C}${G}<text x="500" y="52" text-anchor="middle" font-size="22" font-weight="600" fill="#17374f">Przykładowy rysunek placu</text></svg>`;
  return'data:image/svg+xml,'+encodeURIComponent(s);
}
function sample(){
  const m=monday(workday(siteNow().d)),T={config:{},stages:{},companies:{},people:{},admins:{},deliveries:{},drivers:{}};
  ['Elektra Montaż','Stal-Zbroj','Klimawent','Fasady Północ','Beton Wola','Suche Zabudowy'].forEach((name,i)=>{T.companies['c'+i]={name,color:PAL[i]};T.people['u'+i]={name:['Anna Lis','Piotr Dąb','Ewa Sowa','Jan Klon','Marek Bór','Olga Mak'][i],phone:'+48 555 010 10'+i,mail:['anna','piotr','ewa','jan','marek','olga'][i]+'@example.com',company:'c'+i}});
  const who=c=>({name:T.people['u'+c].name,tel:T.people['u'+c].phone,mail:T.people['u'+c].mail}),pin=(id,t,x,y,text,ref='')=>({id,t,x,y,text,ref}),size={w:1600,h:1152};
  const g=(id,name,types=[])=>({id,kind:'gate',name,types});
  T.stages.base={name:'Stan zero',from:'',note:'Wjazd bramą 1, wyjazd bramą 2. Zawracanie na placu jest niemożliwe.',places:[g('g1','Brama 1'),g('g2','Brama 2'),...GEAR.filter(x=>x.kind==='crane')],plans:[{id:'demo0001',url:planPic(['Brama 1','Brama 2'],false),name:'Plan placu, stan zero',...size,pins:[pin('p1','tip',.07,.71,'Wjazd od ulicy przodem. Przed bramą zadzwoń do koordynatora, szlaban otwiera ochrona.','g1'),pin('p2','warn',.49,.62,'Głęboki wykop. Nie zjeżdżaj z płyt drogowych.')]}]};
  T.stages.s2={name:'Konstrukcja wieży',from:add(m,2),note:'Od tego etapu działa brama od podwórza, tylko dla małych aut.',places:[g('g1','Brama 1',['Betonomieszarka','Pompa do betonu','Tir z naczepą','Niskopodwozie']),g('g2','Brama 2'),g('g3','Brama 3',['Bus do 3,5 t','Solówka']),...GEAR],plans:[{id:'demo0002',url:planPic(['Brama 1','Brama 2','Brama 3'],true),name:'Plan placu, konstrukcja wieży',...size,pins:[
    pin('p1','tip',.07,.71,'Wjazd od ulicy przodem. Przed bramą zadzwoń do koordynatora, szlaban otwiera ochrona.','g1'),pin('p2','tip',.93,.2,'Tylko auta do 3,5 t i solówki. Wycofaj pod windę, rozładunek z lewej strony.','g3'),
    pin('p3','warn',.45,.27,'Praca dźwigu nad drogą. Nie stój pod ładunkiem, czekaj na znak hakowego.','c1'),pin('p4','warn',.62,.78,'Droga ma 4 m szerokości. Nie zostawiaj auta na przejeździe.'),pin('p5','info',.8,.35,'Składowisko stali. Palety i drobnica jadą od razu na piętra.'),pin('p6','info',.7,.33,'Udźwig windy 2 t, platforma 1,5 × 3,2 m.','l1')]}]};
  [[0,1,6,2,4,'Beton C30/37, strop P2',4,14],[0,1,8.5,1,0,'Trasy kablowe',1,60],[0,2,7,1.5,1,'Stal zbrojeniowa fi 16',2,220,['c1']],[0,2,10,1,2,'Kanały wentylacyjne',1,85],[0,1,12,1.5,3,'Panele elewacyjne',2,310,['c2']],[0,2,14,1,5,'Płyty g-k, 6 palet',3,40],
   [1,1,7,1,0,'Rozdzielnice 0,4 kV',3,130],[1,2,6.5,2,3,'Panele elewacyjne',2,310,['c2']],[1,1,9,1,5,'Profile stalowe',1,40],[1,2,11,2,1,'Siatki zbrojeniowe',2,220,['c1']],[1,1,13,1.5,2,'Centrala wentylacyjna',6,410,[],'crane'],
   [2,1,6,3,4,'Beton C35/45, ściany P3',4,14],[2,2,8,1,0,'Kable 400 V, 12 bębnów',2,'',[],'crane'],[2,2,10,1.5,5,'Wełna mineralna',2,95,['l1']],[2,3,11,1,3,'Konsole fasadowe',1,310,['l2']],[2,3,13.5,1,2,'Klapy pożarowe',0,85],
   [3,1,7,1.5,1,'Stal zbrojeniowa fi 20',2,220,['c1']],[3,2,7,1,0,'Szynoprzewody',2,240,['l1']],[3,1,10,2,3,'Szkło elewacyjne',2,520,['c2']],[3,2,12,1,5,'Płyty g-k, 4 palety',3,40,['l1']],
   [5,1,7,2,4,'Beton C30/37, strop P3',4,14],[5,3,9,1,0,'Oprawy LED',0,60],[7,1,7,1,0,'Agregat, części',2,60],[7,2,8,2,1,'Stal zbrojeniowa fi 12',2,220,['c1']],[8,3,9,1,2,'Kanały wentylacyjne',1,85],[9,2,7,1.5,3,'Panele elewacyjne',2,310,['c2']]]
  .forEach(([d,gt,h,n,c,what,v,km,gear=[],need=''],i)=>{T.deliveries['d'+i]={date:add(m,d),gate:'g'+gt,gear,need,start:h*60,end:(h+n)*60,company:'c'+c,what,vehicle:VEH[v],km,note:'',by:'u'+c,status:'on',kind:'job',notice:null};T.drivers['d'+i]={date:add(m,d),...(i%5!==2?{plate:'XX '+(1001+i*7),phone:'+48 555 010 '+(200+i)}:{plate:'',phone:''}),...who(c)}});
  [[0,'c1',12,3,1,'Podanie zbrojenia na płytę'],[1,'c2',12,2,4,'Szalunki ścian P1'],[2,'c1',9,4,1,'Zbrojenie ścian P3'],[2,'l1',6.5,2,5,'Profile na 3 piętro'],[3,'l2',9,2,0,'Rozdzielnice na 5 piętro']].forEach(([d,id,h,n,c,what],i)=>{T.drivers['e'+i]={date:add(m,d),plate:'',phone:'',...who(c)};T.deliveries['e'+i]={date:add(m,d),gate:'',gear:[id],start:h*60,end:(h+n)*60,company:'c'+c,what,note:'',by:'u'+c,status:'on',kind:'job',notice:null}});
  T.deliveries.b1={date:add(m,4),gate:'',gear:['g1','g2','g3','c1','c2','l1','l2'],start:360,end:1080,kind:'block',what:'Dzień bez dostaw',status:'on'};
  T.deliveries.d17.notice={t:'moved',date:add(m,3),gate:'g1',start:360,end:420};
  return T;
}
const demoOn=()=>{S.demo=true;S.role='admin';S.only='';S.stage='';S.pi=0;S.pin='';S.store=memStore(sample());listen()};
function start(){
  const t=siteNow().d;S.base=add(monday(t),-14);S.date=workday(t);S.view=keep('view')||(wide()?'tydzien':'dzien');
  if(!VIEWS.includes(S.view))S.view='dzien';
  readHash();if(S.date<S.base)S.base=monday(S.date);S.group=keep('group')||'gate';if(S.group!=='all'&&!KINDS[S.group])S.group='gate';scrolled=S.view!=='dzien';
  paint();connect();
}
start();
}
