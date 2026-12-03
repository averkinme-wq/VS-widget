// VS Widget 2.0.16
const URL="https://vs.belregion.ru/schools/diary";
const fm=FileManager.local(), path=fm.joinPath(fm.documentsDirectory(),"vs-v2.json");
const date=(offset=0)=>new Date(Date.now()+10800000+offset*86400000);
const key=d=>d.toISOString().slice(0,10);
const today=key(date()), tomorrow=key(date(1));
const weekdays=["Вс","Пн","Вт","Ср","Чт","Пт","Сб"];
const months=["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const label=d=>d.getUTCDate()+" "+months[d.getUTCMonth()];
const min=s=>{const [h,m]=s.split(":").map(Number);return h*60+m};

function lessonCount(n){return n+" "+(n%100>=11&&n%100<=14?"уроков":n%10===1?"урок":n%10>=2&&n%10<=4?"урока":"уроков");}
function timeline(lessons){
 const sorted=lessons.slice().sort((a,b)=>min(a.start)-min(b.start));
 const slots=[];
 sorted.forEach((l,i)=>{
  slots.push({...l,type:"lesson"});
  const next=sorted[i+1];
  if(next&&min(next.start)>min(l.end))slots.push({type:"break",subject:"Перемена",start:l.end,end:next.start});
 });
 return slots;
}
function state(l,m){return m>=min(l.end)?"done":m>=min(l.start)?"current":"future";}
function progress(l,m){return Math.max(0,Math.min(1,(m-min(l.start))/Math.max(1,min(l.end)-min(l.start))));}
function crossed(s){return Array.from(String(s)).map(c=>/\s/.test(c)?c:c+"\u0336").join("");}
function displaySubject(s){
 const name=String(s).trim();
 return /^(?:россия\s*[-–—:]\s*мои\s+горизонты|мои\s+горизонты|горизонты|разговоры(?:\s+о\s+важном)?)(?:\s|$|\()/i.test(name)?"Классный час":name;
}
function emoji(s){
 s=displaySubject(s);
 const pairs=[[/^классный час$/i,"💬"],[/огэ/i,"✍️"],[/алгебр|математик/i,"🧮"],[/геометр/i,"📐"],[/вероятност|статист/i,"📊"],[/информат|python/i,"💻"],[/русск/i,"📝"],[/литератур/i,"📚"],[/истори/i,"🏛️"],[/географ/i,"🌍"],[/биологи/i,"🧬"],[/хими/i,"🧪"],[/физическ/i,"🏃"],[/физик/i,"⚡"],[/иностран|англий/i,"🇬🇧"],[/труд/i,"🛠️"],[/горизонт/i,"🧭"]];
 return pairs.find(x=>x[0].test(s))?.[1]||"📘";
}
function shortSubject(s){return displaySubject(s).replace(/Россия\s*[-–—]\s*мои горизонты/i,"Горизонты").replace(/Подготовка к ОГЭ по русскому языку/i,"ОГЭ русский").replace(/Физическая культура/i,"Физкультура").replace(/Вероятность и статистика/i,"Вер. и статистика").replace(/Трудные вопросы математики/i,"Доп. математика").replace(/Иностранный язык/i,"Иностранный");}

function parse(raw){
 const a=raw.split("\n").map(x=>x.trim()).filter(Boolean), out=[];
 const re=/^(\d{2}:\d{2})\s*[-–—]\s*(\d{2}:\d{2})$/;
 for(let i=0;i<a.length;i++){
 const m=a[i].match(re);if(!m)continue;
 const subject=a[i+1]||"";if(!subject||/основы программирования на python/i.test(subject))continue;
 const room=a.slice(Math.max(0,i-4),i).reverse().find(x=>/каб\./i.test(x))||"";
 let hw=[];for(let j=i+2;j<a.length;j++){if(/^\d+\s*мин\.|^\d{1,2}$|Скачать расписание/i.test(a[j])||re.test(a[j]))break;hw.push(a[j]);}
 out.push({subject:displaySubject(subject.replace(/\s*\(.*\)$/,"")),start:m[1],end:m[2],room,hw:hw.join(" ")});
 }return out;
}
let cache={};
try {
 if(fm.fileExists(path)) {
  const saved=JSON.parse(fm.readString(path));
  if(saved && typeof saved==="object" && !Array.isArray(saved)) cache=saved;
 }
} catch(e) { console.log("Cache: "+String(e)); }
for(const k of Object.keys(cache)) {
 if(!cache[k] || !Array.isArray(cache[k].lessons)) delete cache[k];
 else cache[k].lessons=cache[k].lessons.map(l=>({...l,subject:displaySubject(l.subject)}));
}

function homework(){
 const hw=(cache[tomorrow]?.lessons||[]).filter(x=>x.hw&&!/ещ[её] не задано|^не задано$/i.test(x.hw));
 return hw.filter((x,i)=>hw.findIndex(y=>y.subject===x.subject&&y.hw===x.hw)===i);
}
async function showHomework(){
 const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const linkify=x=>String(x).split(/(https?:\/\/[^\s<>]+)/g).map((v,i)=>i%2?'<a href="'+esc(v)+'">'+esc(v)+'</a>':esc(v)).join("");
 const items=homework();
 const cards=items.map(x=>'<article><h2>'+esc(x.subject)+'</h2><p>'+linkify(x.hw)+'</p></article>').join("");
 const web=new WebView();
 await web.loadHTML('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font:17px -apple-system,sans-serif;color:white;background:linear-gradient(160deg,#39104f,#671c79,#96357e) fixed;margin:0;padding:24px 18px 40px}h1{font-size:30px;margin:0 0 6px}header{color:#ebc7f2;margin-bottom:24px}article{background:#ffffff19;border:1px solid #ffffff25;border-radius:18px;padding:16px;margin:0 0 12px}h2{font-size:19px;margin:0 0 8px}p{line-height:1.5;margin:0;white-space:pre-wrap;overflow-wrap:anywhere}a{color:#ffc2ef}</style></head><body><h1>ДЗ на завтра</h1><header>'+esc(label(date(1)))+' · '+items.length+' заданий</header>'+(cards||'<article>'+ (cache[tomorrow]?'Нет заданий':'Нет сохранённых данных. Запусти VC для обновления.')+'</article>')+'</body></html>');
 await web.present();
}
if(!config.runsInWidget && !config.runsInShortcut && (args.queryParameters||{}).view==="homework"){
 await showHomework();
 Script.complete();
 return;
}

let error="";
const sleep=ms=>new Promise(resolve=>Timer.schedule(ms,false,resolve));
async function bounded(fn,ms,name){
 let timer;
 try{
  return await Promise.race([
   new Promise((_,reject)=>{timer=Timer.schedule(ms,false,()=>reject(Error(name+": время ожидания истекло")));}),
   Promise.resolve().then(fn)
  ]);
 }finally{if(timer)timer.invalidate();}
}
function inspectPage(t,d){
 const heading=t.split("\n").find(x=>/^(Понедельник|Вторник|Среда|Четверг|Пятница|Суббота|Воскресенье)\s*,/i.test(x.trim()))||"";
 const actual=heading.toLowerCase().match(/,\s*0?(\d{1,2})\s+([а-яё]+)/i);
 const matches=!!actual&&Number(actual[1])+" "+actual[2]===label(d);
 const hasLessons=/\d{2}:\d{2}\s*[-–—]\s*\d{2}:\d{2}/.test(t);
 const empty=/нет уроков|нет занятий|уроков нет|занятий нет|выходной/i.test(t);
 const loading=/информация загружается/i.test(t);
 const auth=!/ДНЕВНИК/i.test(t)&&/Войти|Авторизация|Госуслуги/i.test(t)&&!loading;
 return {ready:matches&&!loading&&(hasLessons||empty),auth,matches,loading,hasLessons,empty};
}
async function readDay(web,d,click=false){
 const target=weekdays[d.getUTCDay()]+d.getUTCDate();
 const deadline=Date.now()+9000;
 const remaining=()=>Math.max(1,deadline-Date.now());
 const read=()=>bounded(()=>web.evaluateJavaScript("String(document.body ? document.body.innerText : '')"),Math.min(2500,remaining()),"Чтение ВШ");
 const select=()=>bounded(()=>web.evaluateJavaScript('(()=>{const target='+JSON.stringify(target)+';const nodes=[...document.querySelectorAll("*")].filter(e=>e.getClientRects().length&&(e.innerText||"").replace(/\\s/g,"")===target);if(!nodes.length)return "missing";nodes[nodes.length-1].click();return "ok";})()'),Math.min(2500,remaining()),"Переключение дня");
 let selected=false, last={};
 while(Date.now()<deadline){
  const t=await read();
  last=inspectPage(t,d);
  if(last.auth)throw Error("AUTH_REQUIRED");
  if(last.ready)return t;
  if(!last.matches&&!selected&&(click||/ДНЕВНИК/i.test(t))){
   const result=await select();
   if(result==="ok"){selected=true;await sleep(600);continue;}
  }
  await sleep(Math.min(350,remaining()));
 }
 throw Error("ВШ: "+label(d)+" не загрузилось"+(last.loading?" (сервер ещё загружает данные)":last.matches?" (уроки не найдены)":" (дата не найдена)"));
}
function saveDay(k,raw){
 const lessons=parse(raw);
 const next={...cache,[k]:{lessons,updated:Date.now()}};
 for(const id of Object.keys(next))if(id<today)delete next[id];
 fm.writeString(path,JSON.stringify(next));cache=next;
}
if(!config.runsInWidget){
 try{
  const web=new WebView();
  await bounded(()=>web.loadURL(URL),8000,"Открытие ВШ");
  let raw;
  try{raw=await readDay(web,date());}
  catch(e){
   if(!String(e).includes("AUTH_REQUIRED"))throw e;
   if(config.runsInShortcut)throw Error("Требуется вход в ВШ: открой VC");
   const login=new Alert();login.title="Вход в ВШ";login.message="Сессия ВШ истекла. Войди в открывшемся окне, перейди в дневник и закрой окно кнопкой Готово.";login.addAction("Открыть ВШ");login.addCancelAction("Использовать кэш");
   if(await login.presentAlert()!==0)throw Error("Вход отменён");
   await web.present();
   // Считываем уже открытую страницу без повторной загрузки сайта.
   raw=await readDay(web,date());
  }
  saveDay(today,raw);
  try{saveDay(tomorrow,await readDay(web,date(1),true));}
  catch(e){error="Завтра: "+String(e);console.log(error);}
 }catch(e){error=String(e);console.log(error);}
}
const w=new ListWidget();w.setPadding(10,12,10,12);
const g=new LinearGradient();g.colors=["#39104F","#671C79","#96357E"].map(x=>new Color(x));g.locations=[0,.6,1];w.backgroundGradient=g;
const white=new Color("#FFFFFF"), muted=new Color("#EBC7F2"), accent=new Color("#FFC2EF");
function txt(s,v,n,c=white,b=false,l=1){const t=s.addText(String(v));t.font=b?Font.boldSystemFont(n):Font.mediumSystemFont(n);t.textColor=c;t.lineLimit=l;t.minimumScaleFactor=.75;return t;}
const parameter=String(args.widgetParameter||"").trim().toLowerCase();
const forceLarge=parameter==="large" || parameter.startsWith("large:");
if(forceLarge || ["large","extraLarge"].includes(config.widgetFamily) || (!config.runsInWidget && !config.runsInShortcut)){
 w.setPadding(10,12,10,12);
 const largeText=(parent,value,size,color=white,bold=false,lines=1)=>{const t=txt(parent,value,size,color,bold,lines);t.minimumScaleFactor=.95;return t;};
 const mode=forceLarge?(parameter.split(":")[1]||"1"):(parameter||"1");
 const ls=(cache[today]?.lessons||[]).slice().sort((a,b)=>min(a.start)-min(b.start));
 const tm=(cache[tomorrow]?.lessons||[]).slice().sort((a,b)=>min(a.start)-min(b.start));
 const n=date(), m=n.getUTCHours()*60+n.getUTCMinutes();
 const slots=timeline(ls), cur=slots.find(x=>state(x,m)==="current"), next=ls.find(x=>m<min(x.start)), done=ls.filter(x=>state(x,m)==="done").length;
 const activeDay=ls.length>0&&done<ls.length;
 const showToday=mode!=="3"&&(activeDay||!cache[today]);
 const list=showToday?ls:tm;
 const sched=timeline(list);
 const h=w.addStack();largeText(h,label(n).toUpperCase(),15,muted,true);h.addSpacer();largeText(h,"ВШ",15,accent,true);
 w.addSpacer(4);
 let title,detail,p=0;
 if(cur){title=(cur.type==="break"?"☕ Перемена":emoji(cur.subject)+" "+cur.subject);detail=(cur.type==="break"?"До урока ":"До звонка ")+(min(cur.end)-m)+" мин";p=progress(cur,m);}
 else if(next){title=emoji(next.subject)+" "+next.subject;detail="Начало в "+next.start;}
 else if(ls.length){title="✅ Уроки окончены";detail="Конец в "+ls[ls.length-1].end;p=1;}
 else{title=cache[today]?"☀️ Нет уроков":"Нет данных";detail=cache[today]?"Свободный день":"Обнови VC";}
 largeText(w,title,25,white,true,1);
 const info=w.addStack();largeText(info,detail+" · "+done+"/"+ls.length+" уроков",15,accent,true);info.addSpacer();if(cur)largeText(info,Math.round(p*100)+"%",14,accent,true);
 w.addSpacer(4);
 const bar=w.addStack();bar.layoutHorizontally();bar.size=new Size(270,6);bar.backgroundColor=new Color("#FFFFFF",.18);bar.cornerRadius=3;bar.spacing=0;
 if(p>0){const f=bar.addStack();f.size=new Size(270*p,6);f.cornerRadius=3;f.backgroundColor=cur?.type==="break"?new Color("#FDD58D"):accent;}if(p<1)bar.addSpacer();
 const section=name=>{w.addSpacer(4);const a=w.addStack();a.backgroundColor=new Color("#FFFFFF",.12);a.cornerRadius=5;a.setPadding(3,6,3,6);largeText(a,name,14,accent,true);a.addSpacer();};
 if(mode!=="2"){
  section((showToday?"РАСПИСАНИЕ НА СЕГОДНЯ":"РАСПИСАНИЕ НА ЗАВТРА")+(cache[showToday?today:tomorrow]?", "+lessonCount(list.length):""));
  if(!sched.length)largeText(w,cache[showToday?today:tomorrow]?"Нет уроков":"Не загружено",12,muted);
  const cols=w.addStack();cols.layoutHorizontally();const split=Math.ceil(list.length/2);
  for(let i=0;i<2;i++){
   if(i)cols.addSpacer(8);
   const c=cols.addStack();c.layoutVertically();c.size=new Size(143,0);
   for(const l of list.slice(i*split,(i+1)*split)){
    const st=showToday?state(l,m):"future";
    const row=c.addStack();row.layoutHorizontally();row.centerAlignContent();
    if(st==="current"){row.backgroundColor=new Color("#FFFFFF",.15);row.cornerRadius=4;}
    largeText(row,emoji(l.subject),15,white);
    row.addSpacer(3);
    const name=shortSubject(l.subject).replace("Русский язык","Русский").replace("Вер. и статистика","Вер. и стат.").replace("Доп. математика","Доп. матем.").replace("Иностранный","Иностр. язык").replace("Физкультура","Физ-ра");largeText(row,st==="done"?crossed(name):name,mode==="3"?19:17,st==="done"?new Color("#EBC7F2",.65):white,true);
    const clock=l.start+"–"+l.end+(l.room?" · "+l.room.replace(/\s*каб\.?/i,""):"");
    largeText(c,st==="done"?crossed(clock):clock,mode==="3"?15:13,muted);
    const br=sched.find(x=>x.type==="break"&&x.start===l.end);
    if(br){
     const bs=showToday?state(br,m):"future";
     const rr=c.addStack();rr.layoutHorizontally();if(bs==="current"){rr.backgroundColor=new Color("#FDD58D",.18);rr.cornerRadius=4;}
     const str=br.start+"–"+br.end;
     largeText(rr,"☕",13,white);rr.addSpacer(2);largeText(rr,bs==="done"?crossed(str):str,12,bs==="current"?new Color("#FDD58D"):new Color("#EBC7F2",bs==="done"?.55:.85),bs==="current");
    }
    c.addSpacer(1);
   }
  }
 }
 const hw=homework();
 if(mode!=="3"){
  section("ДЗ НА ЗАВТРА · "+label(date(1)));
  const start=mode==="2"?4:0;
  const items=hw.slice(start,mode==="2"?start+6:start+4);
  if(!items.length)largeText(w,cache[tomorrow]?"Нет заданий на этой странице":"Не загружено",12,muted);
  const drawTask=(parent,l)=>{parent.addSpacer(2);largeText(parent,emoji(l.subject)+" "+l.subject,17,white,true);largeText(parent,l.hw,15,muted,false,mode==="2"?4:2);};
  if(mode!=="2"&&items.length>2&&list.length>=6){
   for(let i=0;i<items.length;i+=2){
    const row=w.addStack();row.layoutHorizontally();
    for(let j=0;j<2;j++){if(j)row.addSpacer(8);const c=row.addStack();c.layoutVertically();c.size=new Size(143,0);if(items[i+j])drawTask(c,items[i+j]);}
   }
  }else for(const l of items)drawTask(w,l);
  if(mode!=="2"&&hw.length>4)largeText(w,"+"+(hw.length-4)+" заданий · страница 2",10,accent);
 }
 w.addSpacer();
 const f=w.addStack();const u=cache[tomorrow]?.updated||cache[today]?.updated;largeText(f,u?"Данные "+new Date(u+10800000).toISOString().slice(11,16):"Нет сохранённых данных",10,muted);f.addSpacer();largeText(f,error?"Кэш · 2.0.16":"2.0.16",10,accent,true);
 const nextBoundary=slots.flatMap(x=>[min(x.start),min(x.end)]).filter(x=>x>m).sort((a,b)=>a-b)[0];
 w.refreshAfterDate=new Date(Date.now()+Math.min(cur?60:300,nextBoundary===undefined?900:Math.max(10,(nextBoundary-m)*60-n.getUTCSeconds()))*1000);
 if(config.runsInWidget)Script.setWidget(w);else if(!config.runsInShortcut){if(error&&!cache[today]&&!cache[tomorrow]){const a=new Alert();a.title="Ошибка ВШ";a.message=error;a.addAction("OK");await a.present();}await w.presentLarge();}
 Script.complete();return;
}
if(String(args.widgetParameter||"").trim()==="3"){
 const h=w.addStack();txt(h,"РАСПИСАНИЕ НА ЗАВТРА"+(cache[tomorrow]?", "+lessonCount(cache[tomorrow].lessons.length):""),12,white,true);h.addSpacer();txt(h,label(date(1)),11,muted,true);
 w.addSpacer(4);
 const ls=cache[tomorrow]?.lessons||[];
 if(!ls.length)txt(w,cache[tomorrow]?"Нет уроков":"Нет данных · обнови VC",14,white,true);
 const cols=w.addStack();cols.layoutHorizontally();
 const split=Math.ceil(ls.length/2);
 for(const group of [ls.slice(0,split),ls.slice(split)]){
  const c=cols.addStack();c.layoutVertically();
  for(const l of group){
   const row=c.addStack();txt(row,l.subject,11,white,true);row.addSpacer();
   txt(c,l.start+"–"+l.end+"  "+l.room,10,muted);c.addSpacer(2);
  }
  if(group.length===split)cols.addSpacer(8);
 }
 w.addSpacer();w.refreshAfterDate=new Date(Date.now()+15*60000);
 if(config.runsInWidget)Script.setWidget(w);else if(!config.runsInShortcut)await w.presentMedium();
 Script.complete();return;
}
const header=w.addStack();txt(header,label(date()).toUpperCase(),11,muted,true);header.addSpacer();txt(header,"ВШ",12,accent,true);
w.addSpacer(5);
const body=w.addStack();body.layoutHorizontally();const left=body.addStack();left.layoutVertically();left.size=new Size(132,0);
const lessons=cache[today]?.lessons||[], now=date(), m=now.getUTCHours()*60+now.getUTCMinutes(), current=lessons.find(x=>m>=min(x.start)&&m<min(x.end)), next=lessons.find(x=>m<min(x.start)), done=lessons.filter(x=>m>=min(x.end)).length;
txt(left,current?"СЕЙЧАС":next?"СЛЕДУЮЩИЙ":"УЧЕБНЫЙ ДЕНЬ",10,muted,true);
left.addSpacer(3);
txt(left,current?.subject||next?.subject||(lessons.length?"Уроки окончены":cache[today]?"Нет уроков":"Нет данных"),19,white,true,2);
txt(left,current?"До звонка "+(min(current.end)-m)+" мин":next?"Через "+(min(next.start)-m)+" мин":lessons.length?"Конец в "+lessons[lessons.length-1].end:"Обнови в Scriptable",12,accent,true);
if(current||next)txt(left,(current||next).room,11,muted);
left.addSpacer(4);txt(left,done+"/"+lessons.length+" уроков",11,muted);
const bar=left.addStack();bar.size=new Size(118,5);bar.backgroundColor=new Color("#FFFFFF",.2);bar.cornerRadius=3;bar.spacing=0;if(done&&lessons.length){const fill=bar.addStack();fill.size=new Size(118*done/lessons.length,5);fill.backgroundColor=accent;fill.cornerRadius=3;}if(done<lessons.length||!lessons.length)bar.addSpacer();
body.addSpacer(10);const right=body.addStack();right.layoutVertically();
const unique=homework();
const pages=Math.max(1,Math.ceil(unique.length/2));
const requested=Math.max(1,Math.floor(Number(args.widgetParameter)||1));
const page=Math.min(requested,pages);
txt(right,"ДЗ НА ЗАВТРА",11,muted,true);right.addSpacer(4);
for(const l of unique.slice((page-1)*2,page*2)){txt(right,l.subject,13,white,true);txt(right,l.hw,12,muted,false,2);right.addSpacer(3);}
if(!unique.length)txt(right,cache[tomorrow]?"Нет заданий":"Не загружено",13,white,true,2);
w.addSpacer();const foot=w.addStack();const updated=cache[today]?.updated;txt(foot,updated?"Данные "+new Date(updated+10800000).toISOString().slice(11,16):"Нет сохранённых данных",10,muted);foot.addSpacer();if(error)txt(foot,"Ошибка загрузки",10,accent);else txt(foot,"ДЗ "+page+"/"+pages,10,accent,true);
w.refreshAfterDate=new Date(Date.now()+15*60000);
if(config.runsInWidget)Script.setWidget(w);else if(!config.runsInShortcut){if(error&&!cache[today]&&!cache[tomorrow]){const a=new Alert();a.title="Ошибка ВШ";a.message=error;a.addAction("OK");await a.present();}await w.presentMedium();}
Script.complete();
