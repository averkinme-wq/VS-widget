// VS Widget 2.0.11
const URL="https://vs.belregion.ru/schools/diary";
const fm=FileManager.local(), path=fm.joinPath(fm.documentsDirectory(),"vs-v2.json");
const date=(offset=0)=>new Date(Date.now()+10800000+offset*86400000);
const key=d=>d.toISOString().slice(0,10);
const today=key(date()), tomorrow=key(date(1));
const weekdays=["Вс","Пн","Вт","Ср","Чт","Пт","Сб"];
const months=["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const label=d=>d.getUTCDate()+" "+months[d.getUTCMonth()];
const min=s=>{const [h,m]=s.split(":").map(Number);return h*60+m};
function parse(raw){
 const a=raw.split("\n").map(x=>x.trim()).filter(Boolean), out=[];
 const re=/^(\d{2}:\d{2})\s*[-–—]\s*(\d{2}:\d{2})$/;
 for(let i=0;i<a.length;i++){
 const m=a[i].match(re);if(!m)continue;
 const subject=a[i+1]||"";if(!subject||/основы программирования на python/i.test(subject))continue;
 const room=a.slice(Math.max(0,i-4),i).reverse().find(x=>/каб\./i.test(x))||"";
 let hw=[];for(let j=i+2;j<a.length;j++){if(/^\d+\s*мин\.|^\d{1,2}$|Скачать расписание/i.test(a[j])||re.test(a[j]))break;hw.push(a[j]);}
 out.push({subject:subject.replace(/\s*\(.*\)$/,""),start:m[1],end:m[2],room,hw:hw.join(" ")});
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
if(!config.runsInWidget && !config.runsInShortcut && args.queryParameters.view==="homework"){
 await showHomework();
 Script.complete();
 return;
}

let error="";
async function readDay(web,d,click){
 const target=weekdays[d.getUTCDay()]+d.getUTCDate();
 const expected=label(d);
 async function ready(expected){
  let diagnostic="Страница пустая";
  const normalize=x=>x.toLowerCase().replace(/\s+/g," ").trim();
  for(let i=0;i<60;i++){
   const t=await web.evaluateJavaScript("String(document.body ? document.body.innerText : '')");
   const heading=t.split("\n").find(x=>/^(Понедельник|Вторник|Среда|Четверг|Пятница|Суббота|Воскресенье)\s*,/i.test(x.trim()))||"";
   const actual=normalize(heading).match(/,\s*0?(\d{1,2})\s+([а-яё]+)/i);
   const wanted=normalize(expected);
   const matches=actual && (Number(actual[1])+" "+actual[2]===wanted);
   const hasLessons=/\d{2}:\d{2}\s*[-–—]\s*\d{2}:\d{2}/.test(t);
   const empty=/нет уроков|нет занятий|уроков нет|занятий нет|выходной/i.test(t);
   const loading=t.includes("Информация загружается");
   diagnostic="Дата: "+(actual?Number(actual[1])+" "+actual[2]:"не найдена")+"; уроки: "+hasLessons+"; загрузка: "+loading+"; дневник: "+/ДНЕВНИК/i.test(t)+"; вход: "+/Войти|Авторизация|Госуслуги/i.test(t);
   if(matches&&!loading&&(hasLessons||empty))return t;
   if(!/ДНЕВНИК/i.test(t)&&/Войти|Авторизация|Госуслуги/i.test(t)&&!loading)throw Error("AUTH_REQUIRED");
   await new Promise(resolve=>Timer.schedule(500,false,resolve));
  }
  throw Error("Ожидалось: "+expected+". "+diagnostic);
 }
 try{
  if(click){
   await ready(label(date()));
   const clicked=await web.evaluateJavaScript(`(()=>{const target=${JSON.stringify(target)};const nodes=[...document.querySelectorAll("*")].filter(e=>e.getClientRects().length&&(e.innerText||"").replace(/\\s/g,"")===target);if(!nodes.length)return "missing";nodes[nodes.length-1].click();return "ok";})()`);
   if(clicked!=="ok")throw Error("Кнопка даты не найдена: "+target);
  }
  return {text:await ready(expected)};
 }catch(e){return {error:String(e)};}
}
if(!config.runsInWidget){
 try{
 const web=new WebView();await web.loadURL(URL);
 let a=await readDay(web,date(),false);
 if(a.error && a.error.includes("AUTH_REQUIRED") && !config.runsInShortcut){
  const login=new Alert();login.title="Вход в ВШ";login.message="Войди через Госуслуги в открывшемся окне, перейди в дневник и закрой окно кнопкой Готово.";login.addAction("Открыть ВШ");login.addCancelAction("Отмена");
  if(await login.presentAlert()!==0)throw Error("Вход отменён");
  await web.present();
  await web.loadURL(URL);
  a=await readDay(web,date(),false);
 }
 if(a.error)throw Error(a.error.includes("AUTH_REQUIRED")?"Вход в ВШ не выполнен. Запусти VC и авторизуйся в его окне.":a.error);
 cache[today]={lessons:parse(a.text),updated:Date.now()};
 fm.writeString(path,JSON.stringify(cache));
 const b=await readDay(web,date(1),true);if(b.error)throw Error(b.error);
 cache[tomorrow]={lessons:parse(b.text),updated:Date.now()};
 for(const k of Object.keys(cache))if(k<today)delete cache[k];
 fm.writeString(path,JSON.stringify(cache));
 }catch(e){error=String(e);console.log(error);}
}
const w=new ListWidget();w.setPadding(10,12,10,12);
const g=new LinearGradient();g.colors=["#39104F","#671C79","#96357E"].map(x=>new Color(x));g.locations=[0,.6,1];w.backgroundGradient=g;
const white=new Color("#FFFFFF"), muted=new Color("#EBC7F2"), accent=new Color("#FFC2EF");
function txt(s,v,n,c=white,b=false,l=1){const t=s.addText(String(v));t.font=b?Font.boldSystemFont(n):Font.mediumSystemFont(n);t.textColor=c;t.lineLimit=l;t.minimumScaleFactor=.75;return t;}
const parameter=String(args.widgetParameter||"").trim().toLowerCase();
const forceLarge=parameter==="large" || parameter.startsWith("large:");
if(forceLarge || ["large","extraLarge"].includes(config.widgetFamily) || (!config.runsInWidget && !config.runsInShortcut)){
 w.setPadding(10,14,10,14);
 const h=w.addStack();txt(h,label(date()).toUpperCase(),13,muted,true);h.addSpacer();txt(h,"ВШ",14,accent,true);
 const ls=cache[today]?.lessons||[], n=date(), m=n.getUTCHours()*60+n.getUTCMinutes(), done=ls.filter(x=>m>=min(x.end)).length, cur=ls.find(x=>m>=min(x.start)&&m<min(x.end)), next=ls.find(x=>m<min(x.start));
 const hw=homework(), tm=cache[tomorrow]?.lessons||[];
 w.addSpacer(4);
 txt(w,cur?.subject||next?.subject||(ls.length?"Уроки окончены":cache[today]?"Нет уроков":"Нет данных"),20,white,true,1);
 txt(w,(cur?"До звонка "+(min(cur.end)-m)+" мин":next?"Начало в "+next.start:ls.length?"Конец в "+ls[ls.length-1].end:"Обнови VC")+"  ·  "+done+"/"+ls.length+" уроков",12,accent,true);
 w.addSpacer(5);
 const section=(name)=>{const a=w.addStack();a.backgroundColor=new Color("#FFFFFF",.10);a.cornerRadius=5;a.setPadding(3,6,3,6);txt(a,name,11,accent,true);a.addSpacer();};
 const mode=forceLarge?(parameter.split(":")[1]||"1"):parameter;
 if(mode!=="3"){
 section("ДЗ НА ЗАВТРА · "+label(date(1)));
 const limit=mode==="2"?hw.length:Math.min(hw.length,4), start=mode==="2"?4:0;
 const items=hw.slice(start,limit);
 if(!items.length)txt(w,cache[tomorrow]?"Нет заданий на этой странице":"Не загружено",13,muted);
 for(const l of items.slice(0,mode==="2"?6:4)){w.addSpacer(2);txt(w,l.subject,13,white,true);txt(w,l.hw,12,muted,false,mode==="2"?3:2);}
 if(mode!=="2"&&hw.length>4)txt(w,"+"+(hw.length-4)+" заданий · страница 2",11,accent);
 }
 if(mode!=="2"){
 w.addSpacer(4);section("РАСПИСАНИЕ НА ЗАВТРА");
 if(!tm.length)txt(w,cache[tomorrow]?"Нет уроков":"Не загружено",13,muted);
 const cols=w.addStack();cols.layoutHorizontally();const split=Math.ceil(tm.length/2);
 for(let i=0;i<2;i++){if(i)cols.addSpacer(8);const c=cols.addStack();c.layoutVertically();c.size=new Size(0,0);for(const l of tm.slice(i*split,(i+1)*split)){c.addSpacer(1);txt(c,l.subject,mode==="3"?15:11,white,true);txt(c,l.start+"–"+l.end+" · "+l.room,mode==="3"?12:10,muted);}}
 }
 w.addSpacer();const f=w.addStack();const u=cache[tomorrow]?.updated||cache[today]?.updated;txt(f,u?"Данные "+new Date(u+10800000).toISOString().slice(11,16):"Нет сохранённых данных",10,muted);f.addSpacer();txt(f,error?"Ошибка загрузки":"ВШ",10,accent,true);
 w.refreshAfterDate=new Date(Date.now()+15*60000);
 if(config.runsInWidget)Script.setWidget(w);else {if(error){const a=new Alert();a.title="Ошибка ВШ";a.message=error;a.addAction("OK");await a.present();}await w.presentLarge();}
 Script.complete();return;
}
if(String(args.widgetParameter||"").trim()==="3"){
 const h=w.addStack();txt(h,"РАСПИСАНИЕ НА ЗАВТРА",12,white,true);h.addSpacer();txt(h,label(date(1)),11,muted,true);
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
if(config.runsInWidget)Script.setWidget(w);else if(!config.runsInShortcut){if(error){const a=new Alert();a.title="Ошибка ВШ";a.message=error;a.addAction("OK");await a.present();}await w.presentMedium();}
Script.complete();
