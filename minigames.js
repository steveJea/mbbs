(()=>{
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const CATS=window.MBBS_MG_CATEGORIES||[];
const GAMES=window.MBBS_MINIGAMES||[];
const ORDER={telegram:0,web:1,toss:2};
const LABEL={web:"웹",telegram:"텔레그램",toss:"토스"};
const TOSS_LABEL="토스에서 하기";
const PHONE_MQ=window.matchMedia("(max-width: 768px)");
const HAND_MQ=window.matchMedia("(pointer: coarse) and (hover: none)");
function phonePlay(){return PHONE_MQ.matches||HAND_MQ.matches;}
function isPlayUrl(p){
  if(p.type==="toss"&&/^intoss:\/\/\S+$/.test(p.url))return true;
  return /^https:\/\/\S+$/.test(p.url);
}
function pubs(g){return (g.platforms||[]).filter(p=>p&&p.public===true&&LABEL[p.type]&&typeof p.url==="string"&&isPlayUrl(p)).slice().sort((a,b)=>(ORDER[a.type]??9)-(ORDER[b.type]??9));}
function catalog(){return GAMES.filter(g=>pubs(g).length);}
function count(id){const L=catalog();return id==="all"?L.length:L.filter(g=>g.category===id).length;}
function catId(){const q=new URLSearchParams(location.search).get("mg")||"all";return CATS.some(c=>c.id===q)?q:"all";}
function apply(){
  const cat=catId();
  const tabs=$$("#mgTabs [role=tab]");
  tabs.forEach(t=>{
    const on=t.dataset.cat===cat;
    t.setAttribute("aria-selected",on?"true":"false");
    t.tabIndex=on?0:-1;
    const n=t.querySelector(".mg-n");
    if(n)n.textContent=String(count(t.dataset.cat));
  });
  const active=$("#mgTabs [aria-selected=true]");
  const panel=$("#mgGrid");
  if(panel&&active)panel.setAttribute("aria-labelledby",active.id);
  let n=0;
  $$("#mgGrid .mg-card").forEach(card=>{
    const show=cat==="all"||card.dataset.cat===cat;
    card.hidden=!show;
    if(show)n++;
  });
  const empty=$("#mgEmpty");
  if(empty)empty.hidden=n!==0;
  const live=$("#mgLive");
  const label=(CATS.find(c=>c.id===cat)||{}).label||"";
  if(live)live.textContent=n?`${label} ${n}개`:`${label}, 표시할 게임이 없어요`;
}
function setCat(id,mode){
  const url=new URL(location.href);
  if(id==="all")url.searchParams.delete("mg");else url.searchParams.set("mg",id);
  const keep=new Set(["#news","#dex","#top"]);
  url.hash=keep.has(location.hash)?location.hash.slice(1):"games";
  history[mode==="replace"?"replaceState":"pushState"](null,"",url);
  apply();
}
let qrDlg=null,qrOpener=null,qrLoading=null;
function josa(name,batchim,plain){
  const c=name.charCodeAt(name.length-1);
  const has=c>=0xac00&&c<=0xd7a3&&(c-0xac00)%28!==0;
  return name+(has?batchim:plain);
}
function qrDialog(){
  if(qrDlg)return qrDlg;
  const dlg=document.createElement("dialog");
  dlg.className="toss-qr";
  dlg.setAttribute("aria-labelledby","tossQrTitle");
  dlg.setAttribute("aria-describedby","tossQrLead");
  dlg.innerHTML='<div class="toss-qr-card"><p class="kicker" id="tossQrGame"></p><h2 id="tossQrTitle">토스에서 하기</h2><p class="toss-qr-lead" id="tossQrLead"></p><div class="toss-qr-code" id="tossQrCode"></div><p class="toss-qr-err" id="tossQrErr" hidden>QR을 만들지 못했어요. 잠시 후 다시 눌러 주세요.</p><button type="button" class="toss-qr-close">닫기</button></div>';
  dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close();});
  dlg.querySelector(".toss-qr-close").addEventListener("click",()=>dlg.close());
  dlg.addEventListener("close",()=>{if(qrOpener){qrOpener.focus();qrOpener=null;}});
  document.body.appendChild(dlg);
  qrDlg=dlg;
  return dlg;
}
function loadQrLib(){
  if(typeof qrcode==="function")return Promise.resolve();
  if(qrLoading)return qrLoading;
  qrLoading=new Promise((resolve,reject)=>{
    const s=document.createElement("script");
    s.src="assets/qrcode.js?v=18ae399f8118";
    s.onload=()=>typeof qrcode==="function"?resolve():reject(new Error("qr"));
    s.onerror=()=>reject(new Error("qr"));
    document.head.appendChild(s);
  });
  return qrLoading;
}
function paintQr(url,gameName){
  const box=$("#tossQrCode");
  const err=$("#tossQrErr");
  if(qrcode.stringToBytesFuncs&&qrcode.stringToBytesFuncs["UTF-8"])qrcode.stringToBytes=qrcode.stringToBytesFuncs["UTF-8"];
  const qr=qrcode(0,"M");
  qr.addData(url);
  qr.make();
  box.innerHTML=qr.createSvgTag({cellSize:4,margin:2,scalable:true,alt:josa(gameName,"을","를")+" 토스에서 여는 QR 코드",title:gameName});
  if(err)err.hidden=true;
}
function openQr(a,card){
  const url=a.getAttribute("href");
  if(!url)return;
  const nameEl=card&&card.querySelector("h4");
  const gameName=nameEl?nameEl.textContent.replace(/\s+/g," ").trim():"VR 오델로";
  const dlg=qrDialog();
  $("#tossQrGame").textContent=gameName;
  $("#tossQrLead").textContent="휴대폰으로 스캔하면 토스에서 "+josa(gameName,"이","가")+" 열려요.";
  $("#tossQrCode").replaceChildren();
  const err=$("#tossQrErr");
  if(err)err.hidden=true;
  qrOpener=a;
  if(typeof dlg.showModal==="function")dlg.showModal();else dlg.setAttribute("open","");
  dlg.querySelector(".toss-qr-close").focus();
  loadQrLib().then(()=>{if(dlg.open)paintQr(url,gameName);}).catch(()=>{if(err)err.hidden=false;});
}
function bindToss(){
  const byId=new Map(GAMES.map(g=>[g.id,g]));
  const phone=phonePlay();
  $$(".mg-card").forEach(card=>{
    const g=byId.get(card.dataset.id);
    const toss=g?pubs(g).filter(p=>p.type==="toss"):[];
    const slot=card.querySelector(".mg-plats");
    if(!slot)return;
    let a=slot.querySelector("a.p-toss");
    if(!toss.length){if(a)a.remove();return;}
    if(!a){
      a=document.createElement("a");
      a.className="plat p-toss";
      a.dataset.plat="toss";
      a.textContent=TOSS_LABEL;
      slot.appendChild(a);
    }else a.textContent=TOSS_LABEL;
    a.href=toss[0].url;
    if(phone)a.removeAttribute("aria-haspopup");
    else a.setAttribute("aria-haspopup","dialog");
  });
  if(!phone&&document.querySelector("a.p-toss"))loadQrLib().catch(()=>{});
}
function onTossClick(e){
  const a=e.target&&e.target.closest?e.target.closest("a.p-toss"):null;
  if(!a||!a.getAttribute("href"))return;
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;
  if(phonePlay()){a.dataset.tossAction="link";return;}
  e.preventDefault();
  a.dataset.tossAction="qr";
  openQr(a,a.closest(".mg-card"));
}
bindToss();
document.addEventListener("click",onTossClick,true);
[PHONE_MQ,HAND_MQ].forEach(mq=>{if(mq.addEventListener)mq.addEventListener("change",bindToss);});
const tabs=$("#mgTabs");
if(!tabs)return;
tabs.addEventListener("click",e=>{
  const a=e.target.closest("[role=tab]");
  if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;
  e.preventDefault();
  setCat(a.dataset.cat,"push");
});
tabs.addEventListener("keydown",e=>{
  const items=$$("#mgTabs [role=tab]");
  const i=items.indexOf(document.activeElement);
  if(i<0)return;
  let n=null;
  if(e.key==="ArrowRight")n=(i+1)%items.length;
  else if(e.key==="ArrowLeft")n=(i-1+items.length)%items.length;
  else if(e.key==="Home")n=0;
  else if(e.key==="End")n=items.length-1;
  else return;
  e.preventDefault();
  items[n].focus();
  setCat(items[n].dataset.cat,"push");
});
const reset=$("#mgReset");
if(reset)reset.addEventListener("click",e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;
  e.preventDefault();
  setCat("all","push");
  const all=$("#mgcat-all");
  if(all)all.focus();
});
window.addEventListener("popstate",apply);
apply();
})();
