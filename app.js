"use strict";
const $=id=>document.getElementById(id);
const KEY="vocab-python-flashcards:v1", DAY=86400000, INTERVALS=[1,3,7,14,30,60,120];
let cards=[], reviews=Object.create(null), queue=[], index=0, revealed=false, ready=false, mode="due";
let selectedTopic="";
let correct=0, missed=0, theme=null, storageOK=true;
function warnStorage(){storageOK=false;$("storage-warning").hidden=false;}
function load(){
  try{
    const saved=JSON.parse(localStorage.getItem(KEY)||"{}");
    if(saved&&typeof saved==="object"){
      if(["light","dark"].includes(saved.theme))theme=saved.theme;
      if(typeof saved.selectedTopic==="string")selectedTopic=saved.selectedTopic;
      if(saved.reviews&&typeof saved.reviews==="object"&&!Array.isArray(saved.reviews)){
        for(const [id,r] of Object.entries(saved.reviews)){
          if(/^pyfc-[0-9]+$/.test(id)&&r&&Number.isFinite(r.due)&&Number.isInteger(r.streak)&&r.streak>=0&&r.streak<=INTERVALS.length&&["known","missed"].includes(r.rating))reviews[id]=r;
        }
      }
    }
  }catch{warnStorage();}
}
function save(){if(!storageOK)return;try{localStorage.setItem(KEY,JSON.stringify({reviews,theme,selectedTopic}));}catch{warnStorage();}}
function isDue(c,now=Date.now()){return !reviews[c.id]||reviews[c.id].due<=now;}
function isMissed(c){return reviews[c.id]?.rating==="missed";}
function refreshStats(){
  const now=Date.now();$("total").textContent=cards.length;
  $("due").textContent=cards.filter(c=>isDue(c,now)).length;
  $("known").textContent=cards.filter(c=>reviews[c.id]?.rating==="known").length;
}
function message(title,detail,label,action){
  $("study").hidden=true;const panel=$("message");panel.replaceChildren();
  const h=document.createElement("h2");h.textContent=title;panel.append(h);
  const p=document.createElement("p");p.textContent=detail;panel.append(p);
  if(action){const b=document.createElement("button");b.type="button";b.textContent=label;b.addEventListener("click",action);panel.append(b);}
  panel.hidden=false;
}
function start(nextMode){
  if(!ready)return;
  mode=nextMode;index=0;revealed=false;correct=0;missed=0;
  document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===mode)));
  const now=Date.now();queue=cards.filter(c=>(!selectedTopic||c.topic===selectedTopic)&&(mode==="all"||(mode==="missed"?isMissed(c):isDue(c,now))));
  if(mode==="due")queue.sort((a,b)=>(reviews[a.id]?.due??0)-(reviews[b.id]?.due??0));
  render();
}
function render(){
  refreshStats();
  if(index>=queue.length){
    if(queue.length)message("Прохід завершено","Знаю: "+correct+" · Не знаю: "+missed,missed?"Повторити помилки":"Усі картки",()=>start(missed?"missed":"all"));
    else message(mode==="missed"?"Помилок немає":mode==="all"?"Немає карток":"На сьогодні все!",selectedTopic?"Для вибраної теми немає карток у цьому режимі.":"Можна повторити всі картки у довільний час.",mode==="all"?"Усі теми":"Усі картки",()=>{if(mode==="all"){selectedTopic="";$("topic-filter").value="";save();}start("all");});
    return;
  }
  const c=queue[index];$("message").hidden=true;$("study").hidden=false;
  $("position").textContent=(index+1)+" / "+queue.length;$("topic").textContent=c.topic;
  $("progress").max=queue.length;$("progress").value=index;
  $("side").textContent=revealed?"ВІДПОВІДЬ":"ЗАПИТАННЯ";renderCardText(revealed?c.back:c.front,revealed?c.back_uk:c.front_uk);
  $("card").setAttribute("aria-pressed",String(revealed));$("card").setAttribute("aria-label",revealed?"Показати запитання":"Показати відповідь");
  $("miss").disabled=!revealed;$("know").disabled=!revealed;
}
function renderCardText(english,ukrainian){
  const root=$("card-text");root.replaceChildren();
  for(const [lang,value] of [["en",english],["uk",ukrainian]]){
    const block=document.createElement("span");block.className="card-language";block.lang=lang;
    const label=document.createElement("span");label.className="language-label";label.textContent=lang==="en"?"EN":"UK";label.setAttribute("aria-hidden","true");
    const el=document.createElement("span");el.className="language-text";
    appendCardText(el,value);
    block.append(label,el);root.append(block);
  }
}
function appendCardText(el,value){
  // Only text nodes and code elements: never interpret card content as HTML.
  for(const part of value.split(/(```[\s\S]*?```|`[^`\n]+`)/g)){
    if(part.startsWith("```")&&part.endsWith("```")){
      const code=document.createElement("code");code.className="code-block";
      code.textContent=part.slice(3,-3).replace(/^(?:python|py)?\n/,"").replace(/\n$/,"");el.append(code);
    }else if(part.startsWith("`")&&part.endsWith("`")&&part.length>1){
      const code=document.createElement("code");code.textContent=part.slice(1,-1);el.append(code);
    }else el.append(document.createTextNode(part));
  }
}
function populateTopics(){
  const select=$("topic-filter"), topics=[...new Set(cards.map(c=>c.topic))].sort((a,b)=>a.localeCompare(b,"en"));
  select.replaceChildren();
  const all=document.createElement("option");all.value="";all.textContent="Усі теми";select.append(all);
  for(const topic of topics){const option=document.createElement("option");option.value=topic;option.textContent=topic;option.lang="en";select.append(option);}
  if(!topics.includes(selectedTopic))selectedTopic="";
  select.value=selectedTopic;select.disabled=false;
}
function rate(known){
  if(!revealed||index>=queue.length)return;
  const c=queue[index], now=Date.now(), previous=reviews[c.id];
  const early=known&&previous?.rating==="known"&&previous.due>now;
  const streak=known?Math.min((previous?.streak||0)+1,INTERVALS.length):0;
  reviews[c.id]={rating:known?"known":"missed",streak:early?previous.streak:streak,due:known?(early?previous.due:now+INTERVALS[streak-1]*DAY):now};
  known?correct++:missed++;save();index++;revealed=false;render();
  if(!$("study").hidden)$("card").focus({preventScroll:true});
}
const systemTheme=matchMedia("(prefers-color-scheme: dark)");
function applyTheme(){
  if(theme)document.documentElement.dataset.theme=theme;else delete document.documentElement.dataset.theme;
  const dark=theme?theme==="dark":systemTheme.matches;
  $("theme").textContent=dark?"☀":"☾";$("theme").setAttribute("aria-label",dark?"Увімкнути світлу тему":"Увімкнути темну тему");
}
load();applyTheme();
if(systemTheme.addEventListener)systemTheme.addEventListener("change",()=>{if(!theme)applyTheme();});
$("theme").addEventListener("click",()=>{const dark=theme?theme==="dark":systemTheme.matches;theme=dark?"light":"dark";applyTheme();save();});
document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>start(b.dataset.mode)));
$("topic-filter").addEventListener("change",()=>{selectedTopic=$("topic-filter").value;save();start(mode);});
$("card").addEventListener("click",()=>{revealed=!revealed;render();});
$("know").addEventListener("click",()=>rate(true));$("miss").addEventListener("click",()=>rate(false));
async function init(){
  try{
    const response=await fetch("./cards.json?v=50");if(!response.ok)throw Error("HTTP "+response.status);
    const data=await response.json();
    if(!Array.isArray(data)||!data.length||data.some(c=>!c||!["id","topic","front","back","front_uk","back_uk"].every(k=>typeof c[k]==="string"&&c[k].trim())||!/^pyfc-[0-9]+$/.test(c.id))||new Set(data.map(c=>c.id)).size!==data.length)throw Error("Invalid deck");
    cards=data;populateTopics();ready=true;start("due");
  }catch{message("Не вдалося завантажити картки","Перевір підключення до інтернету та повтори спробу.","Спробувати ще раз",init);}
}
init();

/* Installation and offline readiness are independent of review storage. */
let installPrompt=null, registration=null, applyUpdate=false, workerReady=false, workerFailed=false;
const standalone=matchMedia("(display-mode: standalone)");
function installed(){return standalone.matches||navigator.standalone===true;}
function updateInstallUI(){
  $("install").hidden=installed();
  if(installed()){$("install-help").hidden=true;$("install").setAttribute("aria-expanded","false");}
}
window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault();installPrompt=event;updateInstallUI();
});
window.addEventListener("appinstalled",()=>{installPrompt=null;$("install").hidden=true;$("install-help").hidden=true;});
if(standalone.addEventListener)standalone.addEventListener("change",updateInstallUI);
$("install").addEventListener("click",async()=>{
  if(installPrompt){
    const prompt=installPrompt;installPrompt=null;
    try{await prompt.prompt();await prompt.userChoice;}catch{$("install-help").hidden=false;}
  }else{$("install-help").hidden=!$("install-help").hidden;}
  $("install").setAttribute("aria-expanded",String(!$("install-help").hidden));
});
updateInstallUI();
function updateOfflineStatus(){
  const el=$("offline-status");
  el.dataset.ready=String(workerReady);
  if(workerReady)el.textContent=navigator.onLine?"Офлайн готовий":"Офлайн · картки доступні";
  else if(workerFailed)el.textContent="Офлайн недоступний";
  else el.textContent=navigator.onLine?"Підготовка офлайн…":"Немає з’єднання";
}
window.addEventListener("online",updateOfflineStatus);
window.addEventListener("offline",updateOfflineStatus);
function showUpdate(){if(registration?.waiting&&navigator.serviceWorker.controller)$("update").hidden=false;}
$("update").addEventListener("click",()=>{
  if(!registration?.waiting)return;
  applyUpdate=true;$("update").disabled=true;$("update").textContent="Оновлення…";
  registration.waiting.postMessage({type:"ACTIVATE_UPDATE"});
});
async function setupOffline(){
  if(!("serviceWorker" in navigator)){workerFailed=true;updateOfflineStatus();return;}
  navigator.serviceWorker.addEventListener("controllerchange",()=>{
    if(applyUpdate){location.reload();return;}
    workerReady=Boolean(navigator.serviceWorker.controller);updateOfflineStatus();
  });
  try{
    registration=await navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"});
    workerReady=Boolean(navigator.serviceWorker.controller);updateOfflineStatus();showUpdate();
    const watch=worker=>{
      if(!worker)return;
      const check=()=>{
        if(worker.state==="installed")showUpdate();
        if(worker.state==="redundant"&&!navigator.serviceWorker.controller){workerFailed=true;updateOfflineStatus();}
      };
      worker.addEventListener("statechange",check);check();
    };
    watch(registration.installing);
    registration.addEventListener("updatefound",()=>watch(registration.installing));
    navigator.serviceWorker.ready.then(()=>{workerReady=Boolean(navigator.serviceWorker.controller);updateOfflineStatus();});
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&navigator.onLine)registration.update().catch(()=>{});});
  }catch{workerFailed=true;updateOfflineStatus();}
}
setupOffline();
