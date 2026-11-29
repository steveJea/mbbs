(()=>{const $=s=>document.querySelector(s);
const TL={update:"업데이트",event:"이벤트",patch:"패치노트"};
let nt="all";function news(){const L=(window.MBBS_NEWS||[]).filter(n=>nt=="all"||n.type==nt).sort((a,b)=>b.date.localeCompare(a.date));
$("#newsList").innerHTML=L.length?L.map(n=>{const inner=`<div class="nh"><span class="nt t-${n.type}">${TL[n.type]||n.type}</span>${n.sample?'<span class="smp">샘플</span>':''}<time>${n.date}</time></div><h4>${n.title}</h4><p>${n.body}</p>`;return n.href?`<li><a class="news-a" href="${n.href}">${inner}</a></li>`:`<li>${inner}</li>`;}).join(""):'<li class="empty">아직 글이 없어요.</li>';}
document.querySelectorAll("#newsTabs button").forEach(b=>b.onclick=()=>{nt=b.dataset.t;document.querySelectorAll("#newsTabs button").forEach(x=>x.classList.toggle("on",x==b));news();});news();
const G=["N","R","HR","SR","UR","MR","LR"],C=[["wind","바람"],["ice","얼음"],["fire","불"],["dark","DARK"],["light","빛"],["abyss","ABYSS"],["void","VOID"]],CL=Object.fromEntries(C);
let g="all",c="all";const chip=(v,l,cur,k)=>`<button data-${k}="${v}" class="${cur==v?'on':''}">${l}</button>`;
const esc=s=>String(s).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[ch]));
/* 이름→스토리. data/character-stories.json 에 {"name","story"} 를 추가하면 도감 이름과 완전 일치할 때만 붙는다. */
const storiesReady=fetch("data/character-stories.json?v=dexstory1",{credentials:"same-origin"}).then(r=>r.ok?r.json():[]).then(list=>{
if(!Array.isArray(list))return;
const byName=new Map();
for(const row of list){
if(!row||typeof row.name!=="string"||typeof row.story!=="string"||row.story.length===0)continue;
if(!byName.has(row.name))byName.set(row.name,row.story);
}
for(const ch of window.VR_CHARACTERS||[]){
if(byName.has(ch.name))ch.story=byName.get(ch.name);
}
}).catch(()=>{});
function dex(){$("#fGrade").innerHTML=chip("all","전체",g,"g")+G.map(x=>chip(x,x,g,"g")).join("");
$("#fCls").innerHTML=chip("all","전체",c,"c")+C.map(([v,l])=>chip(v,l,c,"c")).join("");
const L=(window.VR_CHARACTERS||[]).filter(x=>(g=="all"||x.grade==g)&&(c=="all"||x.cls==c));
$("#dexCnt").textContent=`${L.length}명`;
$("#dexGrid").innerHTML=L.length?L.map(x=>`<button type="button" class="cc" data-img="${esc(x.img)}"><img src="assets/img/${esc(x.img)}" alt="${esc(x.name)}" loading="lazy"><span class="cc-cap"><b><em class="gr gr-${esc(x.grade.toLowerCase())}">[${esc(x.grade)}]</em> ${esc(x.name)}</b><span class="el el-${esc(x.cls)}">${esc(CL[x.cls]||"")}</span></span></button>`).join(""):'<p class="empty">해당 조건의 캐릭터가 아직 없어요.</p>';
document.querySelectorAll("#fGrade button").forEach(b=>b.onclick=()=>{g=b.dataset.g;dex()});
document.querySelectorAll("#fCls button").forEach(b=>b.onclick=()=>{c=b.dataset.c;dex()});}
dex();
const dlg=$("#dexDlg"),sec=$("#dexStory"),body=$("#dexStoryBody"),more=$("#dexMore");
function fitStory(){
if(!dlg||!dlg.open||sec.hidden||more.getAttribute("aria-expanded")==="true")return;
body.classList.add("is-clip");
const overflow=body.scrollHeight>body.clientHeight+2;
more.hidden=!overflow;
if(!overflow)body.classList.remove("is-clip");
}
async function openDex(ch){
await storiesReady;
$("#dexImg").src="assets/img/"+ch.img;
$("#dexImg").alt=ch.name;
const grade=$("#dexGrade");
grade.textContent="["+ch.grade+"]";
grade.className="gr gr-"+String(ch.grade||"").toLowerCase();
$("#dexName").textContent=ch.name;
const cls=$("#dexCls");
cls.textContent=CL[ch.cls]||"";
cls.className="el el-"+(ch.cls||"");
const story=typeof ch.story==="string"?ch.story:"";
if(story){
body.textContent=story;
body.classList.add("is-clip");
more.hidden=true;
more.textContent="더 보기";
more.setAttribute("aria-expanded","false");
sec.hidden=false;
}else{
sec.hidden=true;
body.textContent="";
more.hidden=true;
more.setAttribute("aria-expanded","false");
}
if(!dlg.open)dlg.showModal();
requestAnimationFrame(()=>requestAnimationFrame(fitStory));
}
$("#dexGrid").addEventListener("click",e=>{
const btn=e.target.closest("button.cc");
if(!btn)return;
const ch=(window.VR_CHARACTERS||[]).find(x=>x.img===btn.dataset.img);
if(ch)openDex(ch);
});
more.addEventListener("click",()=>{
const expand=more.getAttribute("aria-expanded")!=="true";
if(expand){
body.classList.remove("is-clip");
more.textContent="접기";
more.setAttribute("aria-expanded","true");
}else{
body.classList.add("is-clip");
more.textContent="더 보기";
more.setAttribute("aria-expanded","false");
sec.scrollIntoView({block:"nearest"});
}
});
$("#dexClose").addEventListener("click",()=>dlg.close());
dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close();});
dlg.addEventListener("close",()=>{body.classList.add("is-clip");more.setAttribute("aria-expanded","false");more.textContent="더 보기";});
window.addEventListener("resize",fitStory);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitStory);
})();
(function(){document.addEventListener("contextmenu",function(e){e.preventDefault()});document.addEventListener("dragstart",function(e){if(e.target&&e.target.tagName==="IMG")e.preventDefault()});})();
