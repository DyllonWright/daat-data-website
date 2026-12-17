/* ── TRANSCRIPTURE: the reader ──────────────────────────────────────────────
   Ported from the hub's read-along mockup D (round seven), unchanged but for
   its data, which assets/read-along-data.js builds into window.CANON from the
   site's own published files before loading this script.
   ────────────────────────────────────────────────────────────────────────── */
/* ROUND SEVEN. The book binds itself from whatever ClipPipeline hands it:
   the books, their chapter counts, the contents pages, the thumb cuts and
   the reserve all come from the data, so a rebuild with more videos never
   needs this file edited. Anything a reader saves keys on chapter ids and
   timestamps, never on a page number or a place in the list. */
const KNOWN=[["L","Arikh Anpin","the Long Countenance: the first talks, unhurried"],["M","The Middle Pillar","the weekly canon, held in balance"],["S","Zeir Anpin","the Short Countenance: proverbs, filed by sephira"],["OO","The Genizah","the storeroom: one-offs, specials, and the cat"],["DD","The Golem","her channel: the talks decoded, by the one he built to explain him"]];
// pages of entries a book binds in at a time (a "gathering"); see build()
const GATHER={L:2,M:4,S:4,OO:2,DD:2},GATHER_NEW=2;
const SEPH=["Keter","Chokhmah","Binah","Da'at","Chesed","Gevurah","Tiferet","Netzach","Hod","Yesod","Malkuth"],UNFILED="Unfiled";
const HEB={Keter:"כתר",Chokhmah:"חכמה",Binah:"בינה","Da'at":"דעת",Chesed:"חסד",Gevurah:"גבורה",Tiferet:"תפארת",Netzach:"נצח",Hod:"הוד",Yesod:"יסוד",Malkuth:"מלכות"};
const BLANK_LINE="This page intentionally left blank,<br>for the sayings not yet spoken.";
// page geometry in page units (--u, 1% of a page's width), measured from the CSS:
// a page's entry area runs 110u; a video entry takes 21.8u, a proverb 14.8u, a
// contents row 3.4u at the narrowest spread. The counts follow the layout, not the data.
const ROOM=110,PER_V=2*Math.floor(ROOM/21.8),PER_S=2*Math.floor(ROOM/14.8),ROWS=Math.floor(ROOM/4.5),HEADW=1.5,RIB_PER=14;
const TONES={papyrus:{bg:"#0a0907",ink:"#2b1d0e",dim:"#8c8476"},ink:{bg:"#0c0b09",ink:"#d9d1bf",dim:"#8c8476"},ash:{bg:"#1c1c1b",ink:"#dcd9d2",dim:"#8e8a83"},lamp:{bg:"#221b12",ink:"#e6d8bb",dim:"#9a8b70"}};
const roman=n=>{let r="";for(const [v,s] of [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]])while(n>=v){r+=s;n-=v}return r};
const mmss=s=>s>=3600?`${s/3600|0}:${String((s%3600)/60|0).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`:`${s/60|0}:${String(s%60).padStart(2,"0")}`;
const thumb=(id,q="mqdefault")=>`https://i.ytimg.com/vi/${id}/${q}.jpg`;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const $=id=>document.getElementById(id);
const WORD=/[\p{L}\p{N}]+/gu;
const snip=(t,n)=>{t=String(t);if(t.length<=n)return t;const c=t.slice(0,n);return c.slice(0,Math.max(c.lastIndexOf(" "),n*.6|0))+"…"};

/* ── the data, tidied: whatever arrives, the book gets ids, titles and paragraphs it can trust ── */
const CAN=window.CANON||{},seenId=new Set();
function tidy(v,short){
  if(!v||v.id==null)return null;const id=String(v.id);if(seenId.has(id))return null;seenId.add(id);
  const sections=(Array.isArray(v.sections)?v.sections:[]).filter(s=>s&&Array.isArray(s.p))
    .map(s=>({h:s.h?String(s.h):null,p:s.p.filter(x=>Array.isArray(x)&&x.length>1).map(([t,x])=>[Math.max(0,+t||0),String(x)])})).filter(s=>s.p.length);
  const words=+v.words||sections.reduce((a,s)=>a+s.p.reduce((b,p)=>b+p[1].split(/\s+/).length,0),0);
  return {...v,id,short,series:short?"S":String(v.series||(id.match(/^[A-Za-z]+/)||["X"])[0]).toUpperCase(),
    title:String(v.title||id).trim()||id,sections,quotes:Array.isArray(v.quotes)?v.quotes:[],words,yt:v.yt||null,sha:v.sha?String(v.sha):null}}
const sephRank=s=>SEPH.indexOf(s)+1||99;
const VIDEOS=(CAN.videos||[]).map(v=>tidy(v,false)).filter(Boolean);
// a short with no sephira, or one the book does not list, files at the end of Book III as Unfiled
const SH=(CAN.shorts||[]).map(v=>tidy(v,true)).filter(Boolean).map(s=>({...s,filed:SEPH.includes(s.sephira)?s.sephira:UNFILED}))
  .sort((a,b)=>sephRank(a.filed)-sephRank(b.filed)||String(a.date||"").localeCompare(String(b.date||"")));
// a series the book has never seen becomes a book of its own, after the ones it knows
const extra=[...new Set(VIDEOS.map(v=>v.series))].filter(k=>!KNOWN.some(([x])=>x===k)).sort();
const BOOKS=[...KNOWN.map(([k,name,blurb])=>({k,name,blurb})),...extra.map(k=>({k,name:`The Book of ${k}`,blurb:"a new series; the binder has not named it yet"}))];
const V=[];
BOOKS.forEach((b,i)=>{b.rn=roman(i+1);b.vs=b.k==="S"?SH:VIDEOS.filter(v=>v.series===b.k);b.vs.forEach((v,j)=>{v.n=j+1;V.push(v)});
  b.per=b.k==="S"?PER_S:PER_V});
const BK=Object.fromEntries(BOOKS.map(b=>[b.k,b])),VID=Object.fromEntries(V.map(v=>[v.id,v]));
const VIDS=V.filter(v=>!v.short);
const mins=v=>Math.max(1,Math.round(v.words/230));
const cite=v=>`${BK[v.series].rn} · ${roman(v.n)}`;               // "II · XLIV"
const citeLong=v=>`Book ${BK[v.series].rn} · Chapter ${roman(v.n)}`;
const readTime=w=>{const h=w/230/60;return h>=1.5?`${Math.round(h)} HOURS`:h>=.75?"AN HOUR":`${Math.max(1,Math.round(w/230))} MINUTES`};
const romanOr=(n,z)=>n?roman(n):z;
// Coptic numerals: a letter with a stroke over it (alpha 1, vida 2, gamma 3 ...)
const COPNUM=["ⲁ̅","ⲃ̅","ⲅ̅","ⲇ̅","ⲉ̅","ⲋ̅","ⲍ̅","ⲏ̅","ⲑ̅"];
// art: a thumbnail, or a sigil where there is none yet (every short; a video awaiting its YouTube id)
const ST=CAN.stills;
const still=v=>ST&&ST.at[v.id]?`<i class="still" style="background-image:url(${ST.sprite});background-size:${ST.size};background-position:${ST.at[v.id]}"></i>`:"";
const art=(v,q,num,eager)=>v.short?`<span class="sigil${still(v)?" has-still":""}">${still(v)}<span class="sg">${num?`<i>${roman(v.n)}</i>`:""}<b>${HEB[v.sephira]||"✶"}</b><small>${esc(v.sephira||"unfiled")}</small></span></span>`
  :v.yt?`<img${eager?"":' loading="lazy"'} src="${thumb(v.yt,q)}" width="320" height="180" alt="">`
  :`<span class="sigil">${num?`<i>${roman(v.n)}</i>`:""}<b>✶</b><small>no plate yet</small></span>`;
// a still that will not load gives way to a plain plate, never a broken icon
addEventListener("error",e=>{const i=e.target;if(i&&i.tagName==="IMG"&&/ytimg/.test(i.src)){const s=document.createElement("span");s.className="sigil lost";s.innerHTML="<b>✶</b>";i.replaceWith(s)}},true);
const calm=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const BP="(max-width:960px)";
const single=()=>matchMedia(BP).matches;
// jump without the page's smooth scrolling (Safari ignores behavior:"instant")
const jump=y=>{const h=document.documentElement;h.style.scrollBehavior="auto";scrollTo(0,y);h.style.scrollBehavior=""};
const docTop=el=>el.getBoundingClientRect().top+scrollY;
// headings, in order, wherever the talk changes thread (a repeat later on still counts)
const heads=v=>v.sections.map((s,si)=>({h:s.h,si,t:s.p[0]?.[0]??0})).filter(s=>s.h&&s.h!==v.sections[s.si-1]?.h);
// verses: every paragraph, numbered through the chapter
const paras=v=>v._p||(v._p=(()=>{let n=0;return v.sections.flatMap((s,si)=>s.p.map(([t,txt])=>({t,txt,si,vn:++n})))})());
const shaTag=v=>v.sha?"."+v.sha.slice(0,6):"";
const vhash=(v,p)=>`#${v.id}:${p.vn}@${p.t}${shaTag(v)}`;            // "#M44:12@754.32339a"
// a saved verse {vn, t, sha}: trust the number while the text and timestamp still agree,
// otherwise land on the verse spoken nearest the saved second
function resolve(v,r){
  const ps=paras(v);if(!ps.length)return null;const vn=r.vn|0,ex=ps[vn-1];
  if(r.t==null||isNaN(r.t))return ex||ps[ps.length-1];
  if(ex&&(ex.t===+r.t||(r.sha&&v.sha&&v.sha.startsWith(r.sha))))return ex;
  let best=ps[0],bd=Infinity;for(const p of ps){const d=Math.abs(p.t-r.t)*1000+Math.abs(p.vn-vn);if(d<bd){bd=d;best=p}}return best}
function parseHash(h){
  let s=String(h||"").replace(/^#/,"");try{s=decodeURIComponent(s)}catch{}if(!s)return null;
  const m=/^(.+?)(?::(\d+))?(?:@(\d+)(?:\.([0-9a-f]+))?)?$/i.exec(s);if(!m||!VID[m[1]])return null;
  return {id:m[1],verse:m[2]?{vn:+m[2],t:m[3]!=null?+m[3]:null,sha:m[4]||null}:null}}

/* memory: settings, progress, the place in each chapter, ribbons, and what is new */
const store={get:(k,d)=>{try{return JSON.parse(localStorage.getItem("nt-"+k))??d}catch{return d}},set:(k,v)=>{try{localStorage.setItem("nt-"+k,JSON.stringify(v))}catch{}}};
let prefs=store.get("prefs",{face:'"Uncial Antiqua",Georgia,serif',size:20,measure:"38em",tone:"papyrus"});
let marks=store.get("marks",{}),last=store.get("last",null),place=store.get("place",{});
let ribbons=store.get("ribbons",[]);if(!Array.isArray(ribbons))ribbons=[];let ribbonsDirty=false;
// new since the last visit: chapters this copy of the book has not seen before, until opened
const fresh=new Set(store.get("fresh",[]));
{const known=store.get("known",null);if(Array.isArray(known)){const k=new Set(known);V.forEach(v=>{if(!k.has(v.id))fresh.add(v.id)})}
 [...fresh].forEach(id=>{if(!VID[id])fresh.delete(id)});store.set("known",V.map(v=>v.id));store.set("fresh",[...fresh])}
const isNew=id=>fresh.has(id);
const NEWMARK='<span class="nw" title="new since your last visit">✶</span>';

/* ── shelf ── */
const words=V.reduce((a,v)=>a+v.words,0);
$("cover-count").textContent=`${romanOr(VIDS.length,"NO")} CHAPTERS · ${romanOr(SH.length,"NO")} PROVERBS`;
$("stats").innerHTML=[[BOOKS.length,"books"],[V.length,"chapters"],[Math.round(words/1000)+"k","words"],[Math.max(1,Math.round(words/230/60))+" h","to read"]].map(([b,s])=>`<div><b>${b}</b><span>${s}</span></div>`).join("");
$("spine-count").textContent=`${BOOKS.length} BOOKS`;
// a different line under the tome on every landing, never the same one twice running
const MOTTOS=["This isn't our first time reading.","Your future self is watching you right now, through your memories.","You were always going to open this.","The book already knows where you'll stop.","None of this got written. All of it got said."];
{let k=Math.floor(Math.random()*MOTTOS.length);const lm=store.get("motto",-1);if(k===lm)k=(k+1+Math.floor(Math.random()*(MOTTOS.length-1)))%MOTTOS.length;store.set("motto",k);$("motto").textContent=MOTTOS[k]}
(()=>{const t=$("cover"),st=t.parentElement;
  // the tilt measures from where the pointer came in, so the tome starts from its resting angle
  // instead of snapping to wherever the pointer happens to sit
  let o=null;const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  st.addEventListener("pointermove",e=>{if(t.classList.contains("gl")||calm()||t.classList.contains("opening")||e.pointerType==="touch")return;const r=st.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    if(!o)o={x,y};t.classList.add("live");t.style.setProperty("--ry",clamp(30+(x-o.x)*90,-15,75)+"deg");t.style.setProperty("--rx",clamp(9-(y-o.y)*26,-6,22)+"deg")});
  st.addEventListener("pointerleave",()=>{o=null;t.classList.remove("live");t.style.removeProperty("--ry");t.style.removeProperty("--rx")});})();
// the tome in the round paints over the CSS one, once the counts it letters exist
{const g=document.createElement("script");g.src="assets/tome.js?v=0e59d7fd";document.body.append(g)}
$("cover").onclick=()=>openBook();
$("skip").onclick=()=>openBook(true,marksAt.C);
let book="all";
[["all","All"],...BOOKS.map(b=>[b.k,b.name.replace(/^The /,"")])].forEach(([k,l])=>{const b=document.createElement("button");b.type="button";b.textContent=l;b.setAttribute("aria-pressed",k===book);b.onclick=()=>{book=k;$("tools").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b));shelf()};$("tools").insertBefore(b,$("q"))});
$("q").oninput=shelf;
function shelf(){
  const q=$("q").value.toLowerCase();
  $("books").innerHTML=BOOKS.filter(b=>book==="all"||b.k===book).map(b=>{const vs=b.vs.filter(v=>!q||v.title.toLowerCase().includes(q));if(!vs.length)return"";
    return `<section class="book"><div class="book-head"><h3>Book ${b.rn} · ${esc(b.name)}</h3><p>${esc(b.blurb)} · ${vs.length}</p></div><div class="plates">${vs.map(v=>{const m=marks[v.id]||0;return `
      <button type="button" class="plate" data-id="${esc(v.id)}">${m>.95?'<span class="flag" title="finished"></span>':""}${isNew(v.id)?'<span class="nw">new</span>':""}
        <div class="img">${art(v)}</div>
        <p class="t"><span class="num">${roman(v.n)}</span>${esc(v.title)}</p><p class="meta"><span>${v.short?esc(v.sephira||"unfiled"):(v.duration?esc(v.duration)+" spoken":"")}</span><span>${m>.02&&m<.95?Math.round(m*100)+"% read":mins(v)+" min read"}</span></p>
        ${m>.02&&m<.95?`<span class="bar" style="--p:${m*100}%"></span>`:""}</button>`}).join("")}</div></section>`}).join("");
  document.querySelectorAll(".plate").forEach(p=>p.onclick=()=>read(p.dataset.id));
  const lv=last&&VID[last],pl=lv&&place[lv.id];
  $("resume").hidden=!lv; if(lv)$("resume").textContent=`Resume ${cite(lv)} · ${pl?"at "+mmss(pl.t):Math.round((marks[lv.id]||0)*100)+"%"}`;
}
$("resume").onclick=()=>read(last,{resume:true});


/* ── the open book: a lectern dictionary ── */
let pages=[],marksAt={},sephAt={},PAGE={},NOTCHES=[];
const ribbonList=()=>{const ix=r=>VID[r.id]?V.indexOf(VID[r.id]):1e9;return [...ribbons].sort((a,b)=>ix(a)-ix(b)||(a.t-b.t))};
/* Binding. Every book binds whole gatherings of entry pages (GATHER) and keeps
   at least one slot free. New chapters fill the ruled slots on its last pages,
   so every page number after the book stays put until the book runs out of
   reserve; then it grows by one gathering. The contents sets aside a row for
   every reserved slot for the same reason. */
function build(){
  pages=[];marksAt={};sephAt={};PAGE={};
  // reserve: a book binds in whole gatherings and always keeps at least one slot free,
  // so new chapters fill ruled slots and nothing after the book moves until it fills
  for(const b of BOOKS){const g=b.per*(GATHER[b.k]||GATHER_NEW);b.cap=g*Math.ceil((b.vs.length+1)/g);b.room=b.cap-b.vs.length}
  const recto=()=>{if(pages.length%2===0)pages.push({k:"blank"})};
  pages.push({k:"endpaper"},{k:"title"});
  const rows=[];let need=0;
  for(const b of BOOKS){rows.push({b});need+=HEADW;
    if(b.k==="S"){[...SEPH,UNFILED].filter(s=>b.vs.some(v=>v.filed===s)).forEach(s=>rows.push({seph:s}));need+=SEPH.length+1}
    else{b.vs.forEach(v=>rows.push({v}));need+=b.cap}}
  rows.push({end:"Colophon",mk:"Z"},{end:"Marked passages",mk:"R"});need+=2*HEADW;
  const cols=[[]];let used=0;
  for(const r of rows){const w=r.v?(r.v.title.length>54?1.65:1):r.seph?1:HEADW;if(used+w>ROWS){cols.push([]);used=0}cols[cols.length-1].push(r);used+=w}
  const np=Math.max(Math.ceil(need/ROWS),cols.length);
  marksAt.C=pages.length;
  for(let i=0;i<np;i++)pages.push({k:"contents",cols:[cols[i]||[]],first:i===0});
  pages.push({k:"epigraph"});
  for(const b of BOOKS){recto();marksAt[b.k]=pages.length;pages.push({k:"half",b});
    for(let i=0;i<b.cap;i+=b.per){const items=b.vs.slice(i,i+b.per);
      for(const v of items){PAGE[v.id]=pages.length;if(b.k==="S"&&!(v.filed in sephAt))sephAt[v.filed]=pages.length}
      pages.push({k:"list",b,items})}
    pages.push({k:"leftblank",b})}
  recto();marksAt.Z=pages.length;pages.push({k:"colophon"});
  const rb=ribbonList();marksAt.R=pages.length;
  for(let i=0;i===0||i<rb.length;i+=RIB_PER)pages.push({k:"marked",items:rb.slice(i,i+RIB_PER),first:i===0});
  if(pages.length%2)pages.push({k:"blank"});
  NOTCHES=[{k:"C",lab:"C",name:"Contents"},...BOOKS.map(b=>({k:b.k,lab:b.rn,name:b.name.replace(/^The /,""),book:true})),{k:"R",lab:"",name:"Marked passages"}];
  ribbonsDirty=false;
}
build();
const pageOf=id=>PAGE[id]??marksAt.C;
const ariaN=n=>n.book?`Book ${n.lab}, ${n.name}`:n.name;
// where a thumb-index section ends: the next notch, or the colophon for the last book
const endOf=i=>{const nx=NOTCHES[i+1];return !nx?pages.length:nx.k==="R"?marksAt.Z:marksAt[nx.k]};
const NW=Math.max(1,...VIDS.map(v=>roman(v.n).length));
const star=VIDS.flatMap(v=>v.quotes.filter(q=>q.star).map(q=>({...q,v})));
function crow(r){
  if(r.v)return `<button type="button" class="crow" data-id="${esc(r.v.id)}" title="${esc(r.v.title)}"><span class="n">${roman(r.v.n)}</span><span class="t">${isNew(r.v.id)?NEWMARK:""}${esc(r.v.title)}</span><span class="d"></span><span class="pgn">${PAGE[r.v.id]}</span></button>`;
  if(r.seph){const c=BK.S.vs.filter(x=>x.filed===r.seph).length;return `<button type="button" class="crow" data-go="${sephAt[r.seph]}"><span class="n heb">${HEB[r.seph]||"✶"}</span><span class="t">${esc(r.seph)} <i>· ${c} proverb${c===1?"":"s"}</i></span><span class="d"></span><span class="pgn">${sephAt[r.seph]}</span></button>`}
  const go=r.b?marksAt[r.b.k]:marksAt[r.mk];
  return `<button type="button" class="crow book" data-go="${go}"><span class="t">${r.b?`Book ${r.b.rn} · ${esc(r.b.name)}`:r.end}</span><span class="d"></span><span class="pgn">${go}</span></button>`}
const ruled=sh=>`<div class="ent ruled${sh?" sh":""}" aria-hidden="true"><i></i><i></i><i></i></div>`;
function entry(v){
  const m=marks[v.id]||0,bar=`${m>.95?'<i class="fl"></i>':""}${m>.02&&m<=.95?`<i class="rd" style="width:${m*100}%"></i>`:""}`;
  const hw=pos=>`<button type="button" class="hw" data-id="${esc(v.id)}" data-full="${esc(v.title)}" title="${esc(v.title)}"><span class="tt">${esc(v.title)}</span> <span class="pos">${pos}</span>${isNew(v.id)?" "+NEWMARK:""}</button>`;
  // the shorts all open on the same stock line, so the sense skips past it
  if(v.short){const p0=(v.sections[0]?.p[0]?.[1]||"").replace(/^upside[- ]down thought of the day[,.:;!]?\s*/i,""),first=(p0.match(/^.*?[.?!](?=\s|$)/)||[p0])[0];
    const sense=`<div class="senses">${first?`“${esc(first)}”`:"<i>the text has not come down to us</i>"}</div>`,meta=`<span class="meta"><b>${roman(v.n)}</b> · ${esc(v.sephira||"unfiled")} · ${esc(v.date||"undated")} · ${mins(v)} min</span>`;
    // a still of the short beside its entry, where the sprite holds one
    if(still(v))return `<article class="ent sh shs">${bar}<div class="eh">${still(v)}<div class="tx">${hw("prov.")}${meta}${sense}</div></div></article>`;
    return `<article class="ent sh">${bar}<div class="eh">${hw("prov.")}
      ${meta}
      </div>${sense}</article>`}
  const hs=heads(v);
  return `<article class="ent">${bar}
    <div class="eh">${art(v,"mqdefault",false,true)}<div>${hw("n.")}
    <span class="meta"><b>${roman(v.n)}</b> · ${esc(v.id)} · ${v.duration?esc(v.duration)+" spoken":"length unknown"} · ${mins(v)} min</span></div></div>
    <div class="senses"${hs.length?` data-n="${hs.length}"`:""}>${hs.length?hs.map((h,i)=>`<span class="sn"><b>${i+1}</b><button type="button" class="sense" data-id="${esc(v.id)}" data-s="${h.si}">${esc(h.h)}</button></span>`).join(" ")+`<button type="button" class="more" data-id="${esc(v.id)}" hidden></button>`:v.sections.length?"<i>one unbroken sermon</i>":"<i>the text has not come down to us</i>"}</div></article>`}
const gw=t=>{const w=t.split(/[:(?!.,]/)[0].trim();if(w.length<=24)return esc(w);const c=w.slice(0,24);return esc(c.slice(0,Math.max(8,c.lastIndexOf(" "))))+"…"};
function pageHTML(i){
  const pg=pages[i];if(!pg)return"";const folio=i>=1?`<div class="folio">${i}</div>`:"";
  switch(pg.k){
    case"endpaper":return `<div class="leather tooled" style="position:absolute;inset:0;box-shadow:inset 0 0 0 9px #2a1509,inset 0 0 0 10px rgba(201,162,75,.4),inset 0 0 40px rgba(0,0,0,.6)"></div>`;
    case"blank":return `<div class="in">${folio}</div>`;
    case"title":return `<div class="in"><div class="ttl"><div class="k">DA'AT DATA'S UNABRIDGED</div><h2>The <em>N</em>ext<br>Testament</h2><div class="cop" lang="cop">ⲁⲡⲟⲕⲣⲩⲫⲟⲛ</div><hr><p>being the spoken word, set down<br>as it got said, chapter and verse</p><hr><div class="orn2">✶ ✶ ✶</div><hr><div class="k">${BOOKS.length} BOOKS · ${V.length} CHAPTERS · ${(Math.round(words/1000)*1000).toLocaleString("en")} WORDS</div><p style="margin-top:calc(var(--u)*6)">MMXXVI</p></div></div>`;
    case"contents":{
      // a later contents page heads itself with the books it lists, not the same line again
      const bs=[...new Set(pg.cols.flat().map(r=>r.b||(r.v&&BK[r.v.series])||(r.seph&&BK.S)).filter(Boolean))];
      const head=pg.first||!bs.length?"Contents":bs.length===1?`Book ${bs[0].rn} · ${esc(bs[0].name)}`:`Books ${bs[0].rn}–${bs[bs.length-1].rn}`;
      return `<div class="in"><div class="rh"><span>${head}</span>${pg.first?`<small>${BOOKS.length} books · ${V.length} chapters</small>`:""}</div><div class="cols" style="--nw:${NW}"><div class="col">${pg.cols[0].map(crow).join("")}</div></div>${folio}</div>`}
    case"epigraph":{const q=star.length?star[Math.floor(Date.now()/864e5)%star.length]:null; // a new epigraph each day
      return `<div class="in">${pageDoodle(i,"br")}<div class="epi">${q?`“${esc(q.q)}”<small>— ${citeLong(q.v).toUpperCase()}, AT ${mmss(q.t)}</small>`:"“Every line got spoken first and transcribed second.”<small>— THE COLOPHON</small>"}</div>${folio}</div>`}
    case"half":{const b=pg.b,n=b.vs.length,w=b.vs.reduce((a,v)=>a+v.words,0),sp=new Set(b.vs.map(v=>v.filed).filter(s=>s&&s!==UNFILED)).size;
      return `<div class="in">${pageDoodle(i,"tr")}<div class="ttl"><div class="k">BOOK</div><div class="big">${b.rn}</div><div class="cop" lang="cop">ⲡϫⲱⲱⲙⲉ ${COPNUM[BOOKS.indexOf(b)]||""}</div><h2 style="font-size:calc(var(--u)*5.6)">${esc(b.name)}</h2><p>${esc(b.blurb)}</p><hr>
        <div class="k">${romanOr(n,"NO")} ${b.k==="S"?"PROVERBS":"CHAPTERS"} · ${b.room?`ROOM FOR ${roman(b.room)} MORE`:"NO ROOM LEFT"}</div>
        <div class="k k2">${n?readTime(w)+" OF READING":"NOTHING TO READ YET"}${b.k==="S"&&sp?` · ${sp===11?"ELEVEN":roman(sp)} SPHERES`:""}</div></div>${folio}</div>`}
    case"list":{const b=pg.b,its=pg.items,half=b.per/2,slots=[...its.map(entry),...Array(b.per-its.length).fill(ruled(b.k==="S"))],f=its[0],l=its[its.length-1];
      const L=!f?"":b.k==="S"?esc(f.filed):gw(f.title),R=!l?"":b.k==="S"?esc(l.filed):gw(l.title);
      return `<div class="in"><div class="rh"><span>${L||"<i>reserved</i>"}</span><small>${esc(b.name)}</small><span>${R===L?"":R}</span></div><div class="cols"><div class="col">${slots.slice(0,half).join("")}</div><div class="col">${slots.slice(half).join("")}</div></div>${folio}</div>`}
    case"leftblank":return `<div class="in">${pageDoodle(i,"mid")}<span class="pnote">reserved — do not write here</span><div class="void"><p>${BLANK_LINE}</p></div>${folio}</div>`;
    case"colophon":return `<div class="in">${pageDoodle(i,"bl")}<div class="ttl"><div class="k">COLOPHON</div><p style="max-width:24em;margin:calc(var(--u)*3) auto">Set from ${VIDS.length} upgraded transcripts and ${SH.length} shorts, in ${BOOKS.length} books. Every line got spoken first and transcribed second. A gilt wash and a ❦ mark the house quotes.</p><hr><div class="k">NO ANGEL · ONE MICROPHONE</div></div>${folio}</div>`;
    case"marked":{const its=pg.items;
      const li=r=>{const v=VID[r.id];if(!v)return `<li class="gone"><i>a passage from a chapter no longer in the book: “${esc(snip(r.q||"",80))}”</i></li>`;
        const p=resolve(v,r);return `<li><button type="button" class="mk" data-hash="${esc(p?vhash(v,p):"#"+v.id)}"><span class="ref">${cite(v)}:${p?p.vn:"?"}</span>“${esc(snip(p?p.txt:r.q||"",96))}”</button></li>`};
      return `<div class="in"><div class="rh"><span>${pg.first?"Marked passages":"Marked passages, continued"}</span><small>kept with the ❦</small></div>${its.length?`<ol class="marked">${its.map(li).join("")}</ol>`:`<div class="void"><p>No passage kept yet.</p></div>`}${folio}</div>`}
  }
}
/* A page fits its entries after it renders: a title too long for three lines
   ends in an ellipsis, and senses that will not fit give way to "& N more",
   which opens the chapter. Nothing gets cut off mid-line. */
function fit(root){
  const one=single();
  root.querySelectorAll(".ent .hw[data-full]").forEach(hw=>{const tt=hw.querySelector(".tt"),full=hw.dataset.full;tt.textContent=full;
    if(one||hw.scrollHeight<=hw.clientHeight+1)return;const w=full.split(" ");let lo=1,hi=w.length-1,best=1;
    while(lo<=hi){const m=(lo+hi)>>1;tt.textContent=w.slice(0,m).join(" ")+"…";if(hw.scrollHeight<=hw.clientHeight+1){best=m;lo=m+1}else hi=m-1}
    tt.textContent=w.slice(0,best).join(" ")+"…"});
  root.querySelectorAll(".ent .senses[data-n]").forEach(s=>{const sn=[...s.querySelectorAll(".sn")],more=s.querySelector(".more");sn.forEach(x=>x.hidden=false);more.hidden=true;
    let k=sn.length;const hide=()=>{sn[--k].hidden=true;more.hidden=false;more.textContent=`& ${sn.length-k} more ›`;more.setAttribute("aria-label",`${sn.length-k} more sections: open the chapter`)};
    while(k>(one?8:sn.length))hide();
    while(!one&&k>0&&s.scrollHeight>s.clientHeight+1)hide()});
}
let at=0, turning=false;
function paintBook(){
  if(ribbonsDirty){build();paintTabs()}
  const one=single();
  $("pgL").innerHTML=one?"":pageHTML(at);$("pgR").innerHTML=pageHTML(one?at:at+1);
  $("bPrev").disabled=$("hitL").disabled=$("cornL").disabled=at<=norm(0);$("bNext").disabled=$("hitR").disabled=$("cornR").disabled=norm(at+step())===at;
  $("bFolio").textContent=folioText(at);
  // the page block shifts from right to left as you read through it
  const f=at/(pages.length-1);$("stackL").style.setProperty("--sw",(8+46*f)+"px");$("stackR").style.setProperty("--sw",(8+46*(1-f))+"px");
  // thumb-index cuts, spaced by how many there are: a section you have passed shows on the left block
  $("stackL").innerHTML="";$("stackR").innerHTML="";
  const here=one?at:at+1;
  NOTCHES.forEach((n,i)=>{const g=marksAt[n.k];
    const b=document.createElement("button");b.type="button";b.className="notch"+(n.k==="R"?" rib":"");b.dataset.go=g;b.style.top=`${5+i*(88/NOTCHES.length)}%`;b.innerHTML=`<span>${n.lab}</span><small>${esc(n.name)}</small>`;
    b.setAttribute("aria-current",here>=g&&here<endOf(i));b.setAttribute("aria-label",ariaN(n));b.onclick=()=>turnTo(g);
    (g<=at?$("stackL"):$("stackR")).append(b)});
  $("tabs").querySelectorAll("button").forEach((b,i)=>{const g=+b.dataset.go;b.setAttribute("aria-current",here>=g&&here<endOf(i))});
  wirePages($("pgL"));wirePages($("pgR"));fit($("pgL"));fit($("pgR"));
  paintScrub();paintLaces();
}
const folioText=p=>{const n=pages.length-1;return single()?`Page ${p} of ${n}`:p===0?`Page 1 of ${n}`:`Pages ${p}–${Math.min(p+1,n)} of ${n}`};
function wirePages(el){
  el.querySelectorAll(".hw[data-id],.crow[data-id],.more[data-id]").forEach(e=>e.onclick=()=>read(e.dataset.id));
  el.querySelectorAll(".sense[data-s]").forEach(e=>e.onclick=()=>read(e.dataset.id,{sec:e.dataset.s}));
  el.querySelectorAll("[data-go]").forEach(e=>e.onclick=()=>turnTo(+e.dataset.go));
  el.querySelectorAll(".mk[data-hash]").forEach(e=>e.onclick=()=>openHash(e.dataset.hash));
}
function norm(i){i=Math.max(single()?1:0,Math.min(pages.length-1,i));return single()?i:i-(i%2)}
function turnTo(i){
  const to=norm(i);if(turning||to===at)return;
  if(calm()){at=to;paintBook();return}
  turning=true;
  const fwd=to>at,sp=$("spread"),leaf=document.createElement("div");leaf.className="leaf "+(fwd?"fwd":"bwd");leaf.setAttribute("aria-hidden","true");leaf.inert=true;
  if(single()){
    leaf.className="leaf fwd";leaf.style.left="0";
    leaf.innerHTML=`<div class="face f papyrus">${pageHTML(fwd?at:to)}</div><div class="face b papyrus"></div>`;
    if(fwd){$("pgR").innerHTML=pageHTML(to);fit($("pgR"))}else leaf.style.transform="rotateY(-180deg)";
  }else if(fwd){leaf.innerHTML=`<div class="face f papyrus">${pageHTML(at+1)}</div><div class="face b papyrus">${pageHTML(to)}</div>`;$("pgR").innerHTML=pageHTML(to+1);fit($("pgR"))}
  else{leaf.innerHTML=`<div class="face f papyrus">${pageHTML(at)}</div><div class="face b papyrus">${pageHTML(to+1)}</div>`;$("pgL").innerHTML=pageHTML(to);fit($("pgL"))}
  sp.append(leaf);fit(leaf);leaf.getBoundingClientRect();leaf.classList.add("turning");
  leaf.style.transform=single()?(fwd?"rotateY(-180deg)":"rotateY(0deg)"):(fwd?"rotateY(-180deg)":"rotateY(180deg)");
  // a hidden book never fires transitionend, so a timer settles the turn too
  let done=false;const settle=()=>{if(done)return;done=true;leaf.remove();at=to;turning=false;paintBook()};
  leaf.addEventListener("transitionend",settle,{once:true});setTimeout(settle,1100);
}
function paintTabs(){
  $("tabs").innerHTML=NOTCHES.map(n=>`<button type="button" data-go="${marksAt[n.k]}" aria-label="${esc(ariaN(n))}">${n.k==="C"?"Contents":n.k==="R"?"Marked":n.lab}</button>`).join("");
  $("tabs").querySelectorAll("button").forEach(b=>b.onclick=()=>turnTo(+b.dataset.go));
  // the closed tome's fore-edge carries the same cuts
  $("fore").innerHTML=NOTCHES.map((n,i,a)=>`<i class="cut${n.k==="R"?" rib":""}" style="top:${7+i*(80/Math.max(1,a.length-1))}%">${n.lab}</i>`).join("");
}
paintTabs();

/* ── ribbons: four silk strings sewn into the headband. Laid in the crease
   they keep their page while the book turns on; the tail of each hangs out
   below the block on the side its page lies. Saved by chapter where a page
   holds one, so a growing book does not move them. ── */
const LACES=[{c:"#9a2a1b",h:"#d4614a",name:"Crimson"},{c:"#a8822f",h:"#ecc76e",name:"Gold"},{c:"#2f5c96",h:"#6f9bd3",name:"Lapis"},{c:"#38704a",h:"#78b089",name:"Green"}];
let laces=store.get("laces",null);if(!Array.isArray(laces)||laces.length!==LACES.length)laces=LACES.map(()=>null);
const lacePage=l=>{if(!l||l.rest)return null;const p=l.id&&PAGE[l.id]!=null?PAGE[l.id]:l.page;return norm(Math.max(0,Math.min(pages.length-1,p|0)))};
const idNear=p=>(pages[p]?.items||[])[0]?.id||(!single()&&(pages[p+1]?.items||[])[0]?.id)||null;
const say=t=>{$("ra-wait").textContent=t};
function layLace(i){laces[i]={page:at,id:idNear(at)};store.set("laces",laces);say(`${LACES[i].name} ribbon laid at ${folioText(at).toLowerCase()}`);paintLaces();paintScrub()}
function liftLace(i){laces[i]=null;store.set("laces",laces);say(`${LACES[i].name} ribbon lifted`);paintLaces();paintScrub()}
// one press: a loose ribbon lays itself here, a ribbon here lifts, a ribbon elsewhere turns to its page
const lhash=l=>`#${l.id}:${l.vn}@${l.t}${l.sha?"."+l.sha:""}`;
function pressLace(i){const l=laces[i],p=lacePage(l);if(p==null)layLace(i);else if(l.vn&&VID[l.id])openHash(lhash(l));else if(p===at)liftLace(i);else turnTo(p)}
let laceDrag=null;
function laceGeo(){
  const cs=$("case").getBoundingClientRect(),sp=$("spread").getBoundingClientRect();if(!cs.width)return null;
  const one=single(),A={x:(one?sp.left+5:sp.left+sp.width/2)-cs.left,y:sp.top-cs.top+1};
  return {cs,sp,one,A,bot:sp.bottom-cs.top,W:cs.width,L:one?38:56}}
/* A ribbon's course: cubic segments [p0,p1,p2,p3]. A loose ribbon rises out of
   the headband, folds over the top edge and falls behind the book; a laid one
   runs down the crease and out below; one laid elsewhere shows only its tail. */
const seg=(a,b,c,d)=>[a,b,c,d],line=(a,b)=>[a,a,b,b],pt=(x,y)=>({x,y});
function lacePath(i,g){
  const {A,one,bot,L}=g,p=lacePage(laces[i]),sway=[-3,2,-2,3][i];
  // held, or set down anywhere off the crease: it hangs from the headband to that spot, sagging with its length
  // a spot set down in the two-page spread means nothing on a phone's single page, and back: there it folds loose
  const held=laceDrag&&laceDrag.i===i&&laceDrag.on,rest=!held&&laces[i]&&laces[i].rest&&!!laces[i].one===one&&laces[i].rest;
  if(held||rest){const P=held?laceDrag.p:pt(rest[0]*g.W,rest[1]*g.cs.height),dx=P.x-A.x,dy=P.y-A.y,sag=Math.min(90,Math.hypot(dx,dy)*.28);
    return {segs:[seg(A,pt(A.x+dx*.12,A.y-14),pt(A.x+dx*.7,A.y+dy*.7+sag),P)],grab:P,st:held?"drag":"set"}}
  if(p==null){
    const side=one?1:i<2?-1:1,k=one?i:i%2,off=(one?10:8)+k*(one?16:14),h=(one?26:36)+((i*5)%3)*7;
    const top=pt(A.x+side*off,A.y-h),fall=pt(A.x+side*(off+12),A.y-5);
    // a crease where the satin folds over: the far side leaves the fold heading down, narrower as it turns away
    const under=seg(top,pt(top.x+side*2,top.y+10),pt(fall.x-side*2,top.y+h*.4),fall);under.under=true;
    return {segs:[seg(A,pt(A.x+side*off*.1,A.y-h*.6),pt(top.x-side*4,top.y+1),top),under],grab:pt(top.x,top.y+h*.3),st:"loose",hidden:true}}
  if(p===at){const here=laces.map((x,j)=>j).filter(j=>lacePage(laces[j])===at),n=here.indexOf(i),x=one?A.x+4+n*9:A.x+(n-(here.length-1)/2)*9;
    const E=pt(x+sway,bot+L);return {segs:[seg(A,pt(A.x,A.y+6),pt(x,A.y+4),pt(x,A.y+14)),line(pt(x,A.y+14),pt(x,bot-6)),seg(pt(x,bot-6),pt(x,bot+L*.4),pt(E.x,E.y-L*.4),E)],grab:E,st:"here"}}
  const fwd=p>at,same=laces.map((x,j)=>j).filter(j=>{const q=lacePage(laces[j]);return q!=null&&q!==at&&(q>at)===fwd}),n=same.indexOf(i);
  const x=one?A.x+(fwd?34:6)+n*10:A.x+(fwd?1:-1)*(16+n*12),E=pt(x+sway+(fwd?4:-4),bot+L*.85);
  return {segs:[seg(pt(x,bot-4),pt(x,bot+L*.35),pt(E.x,E.y-L*.35),E)],grab:E,st:fwd?"ahead":"behind"}}
// flatten the course, then build the band: one quad per step, each lit by which
// way it faces, so the satin catches the light where it bends; the end cut in a V
function ribbonSVG(segs,w,c,cutEnd){
  const P=[],U=[];segs.forEach((s,si)=>{const n=s[0]===s[1]&&s[2]===s[3]?2:14;for(let k=si?1:0;k<=n;k++){const t=k/n,u=1-t;U.push(!!s.under&&k>0);
    P.push(pt(u*u*u*s[0].x+3*u*u*t*s[1].x+3*u*t*t*s[2].x+t*t*t*s[3].x,u*u*u*s[0].y+3*u*u*t*s[1].y+3*u*t*t*s[2].y+t*t*t*s[3].y))}});
  const N=P.map((p,k)=>{const a=P[Math.max(0,k-1)],b=P[Math.min(P.length-1,k+1)],dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;return {tx:dx/l,ty:dy/l,nx:-dy/l,ny:dx/l}});
  const hw=k=>w/2*(U[k]?.72:1),Lp=P.map((p,k)=>pt(p.x+N[k].nx*hw(k),p.y+N[k].ny*hw(k))),Rp=P.map((p,k)=>pt(p.x-N[k].nx*hw(k),p.y-N[k].ny*hw(k)));
  const mix=(f)=>{const a=parseInt(c.c.slice(1),16),b=parseInt(c.h.slice(1),16),ch=s=>[(s>>16)&255,(s>>8)&255,s&255];const A=ch(a),B=ch(b);
    return `rgb(${A.map((v,j)=>Math.round(f<0?v*(1+f*.55):v+(B[j]-v)*f)).join(",")})`};
  const f2=n=>n.toFixed(1);let q="";
  for(let k=0;k<P.length-1;k++){const n=N[k],lit=Math.max(-1,Math.min(1,-n.tx*.9-n.ty*.35+(Math.abs(n.ty)<.6?.3:0)));
    const last=cutEnd&&k===P.length-2,tip=P[k+1],notch=pt(tip.x-N[k+1].tx*w*.85,tip.y-N[k+1].ty*w*.85);
    const poly=last?[Lp[k],Lp[k+1],notch,Rp[k+1],Rp[k]]:[Lp[k],Lp[k+1],Rp[k+1],Rp[k]];
    const col=mix(U[k+1]?-.35-Math.abs(lit)*.2:lit*.7);q+=`<polygon points="${poly.map(p=>f2(p.x)+","+f2(p.y)).join(" ")}" fill="${col}" stroke="${col}" stroke-width=".7"/>`}
  // a woven edge on each side, a shade darker
  const edge=a=>`<polyline points="${a.slice(0,cutEnd?-1:undefined).map(p=>f2(p.x)+","+f2(p.y)).join(" ")}" fill="none" stroke="${mix(-.6)}" stroke-width=".8" stroke-opacity=".8"/>`;
  return `<g>${q}${edge(Lp)}${edge(Rp)}</g>`}
function paintLaces(){
  const g=laceGeo();if(!g)return;const svg=$("laces");svg.setAttribute("viewBox",`0 0 ${g.W} ${g.cs.height}`);svg.setAttribute("width",g.W);svg.setAttribute("height",g.cs.height);
  let s="";const ts=[];
  LACES.forEach((c,i)=>{const r=lacePath(i,g),w=g.one?7:10;
    s+=ribbonSVG(r.segs,w,c,!r.hidden);
    const p=lacePage(laces[i]),lab=r.st==="loose"||r.st==="set"?`${c.name} ribbon, loose`:r.st==="here"?`${c.name} ribbon, laid here`:`${c.name} ribbon, ${folioText(p).toLowerCase()}`;
    ts.push(`<button type="button" class="tassel ${r.st}" data-i="${i}" style="left:${r.grab.x.toFixed(1)}px;top:${r.grab.y.toFixed(1)}px" aria-label="${lab}" aria-pressed="${r.st==="here"}"></button>`)});
  svg.innerHTML=s;$("tassels").innerHTML=ts.join("");
}
$("tassels").addEventListener("mousedown",e=>{if(e.target.closest(".tassel"))e.preventDefault()});
$("tassels").addEventListener("pointerdown",e=>{const t=e.target.closest(".tassel");if(!t)return;e.preventDefault();try{t.setPointerCapture(e.pointerId)}catch{}
  laceDrag={i:+t.dataset.i,x0:e.clientX,y0:e.clientY,on:false,p:null,el:t}});
addEventListener("pointermove",e=>{const d=laceDrag;if(!d)return;
  if(!d.on&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)>6){d.on=true;document.body.classList.add("lacing")}
  if(!d.on)return;const g=laceGeo();d.p={x:e.clientX-g.cs.left,y:e.clientY-g.cs.top};
  const sp=g.sp,inC=e.clientY>sp.top&&e.clientY<sp.bottom&&(g.one?e.clientX>sp.left&&e.clientX<sp.right:Math.abs(e.clientX-(sp.left+sp.width/2))<sp.width*.16);
  d.hot=inC;$("spread").classList.toggle("crease-hot",inC);paintLaces()});
const endDrag=e=>{const d=laceDrag;if(!d)return;laceDrag=null;document.body.classList.remove("lacing");$("spread").classList.remove("crease-hot");
  if(!d.on){if(e.type==="pointerup")pressLace(d.i);return}
  if(d.hot)layLace(d.i);else if(e.type==="pointerup"&&d.p){const g=laceGeo();laces[d.i]={rest:[+(d.p.x/g.W).toFixed(4),+(d.p.y/g.cs.height).toFixed(4)],one:g.one};store.set("laces",laces);paintLaces();paintScrub()}else paintLaces()};
// the window, not the handle, follows the drag: repainting replaces the handle mid-drag
addEventListener("pointerup",endDrag);addEventListener("pointercancel",endDrag);
$("tassels").addEventListener("keydown",e=>{const t=e.target.closest(".tassel");if(t&&(e.key==="Enter"||e.key===" ")){e.preventDefault();pressLace(+t.dataset.i)}});
$("tassels").addEventListener("click",e=>{if(e.detail===0){const t=e.target.closest(".tassel");if(t)pressLace(+t.dataset.i)}});

/* ── the bar along the foot of the screen: a tick for every page, a tall one
   where a section starts, and the ribbons where they lie ── */
const pc=p=>(p/Math.max(1,pages.length-1)*100).toFixed(2)+"%";
function paintScrub(){
  const n=pages.length-1,inp=$("scrubIn");inp.max=n;inp.step=single()?1:2;inp.value=at;inp.setAttribute("aria-valuetext",folioText(at));
  const big=new Map(NOTCHES.map(x=>[marksAt[x.k],x]));
  let t="";for(let p=0;p<=n;p++){const s=big.get(p);t+=s?`<i class="big" style="left:${pc(p)}"><b>${s.k==="R"?"★":s.lab}</b></i>`:`<i style="left:${pc(p)}"></i>`}
  $("scrubTicks").innerHTML=t;
  $("scrubMarks").innerHTML=LACES.map((c,i)=>{const p=lacePage(laces[i]);return p==null?"":`<button type="button" tabindex="-1" aria-hidden="true" data-i="${i}" style="left:${pc(p)};--c:${c.c}" title="${c.name} · ${folioText(p)}"></button>`}).join("");
  $("scrubRibbons").innerHTML=LACES.map((c,i)=>{const p=lacePage(laces[i]),here=p===at;
    return `<button type="button" data-i="${i}" class="${p==null?"loose":here?"here":""}" style="--c:${c.c};--h:${c.h}" aria-pressed="${here}" aria-label="${c.name} ribbon${p==null?", loose":here?", laid here":", "+folioText(p).toLowerCase()}"><i></i><span>${p==null?"–":p||1}</span></button>`}).join("");
}
// the site's calendar band rides the foot of the screen; the bar sits on top of it
const railH=()=>{const b=document.querySelector(".eleven-band--rail");$("scrub").style.bottom=(b&&getComputedStyle(b).position==="fixed"?b.offsetHeight:0)+"px"};
railH();addEventListener("resize",railH);
$("scrubIn").addEventListener("input",e=>{$("bFolio").textContent=folioText(norm(+e.target.value))});
$("scrubIn").addEventListener("change",e=>turnTo(+e.target.value));
$("scrubMarks").addEventListener("click",e=>{const b=e.target.closest("button");if(b)turnTo(lacePage(laces[+b.dataset.i]))});
$("scrubRibbons").addEventListener("click",e=>{const b=e.target.closest("button");if(b)pressLace(+b.dataset.i)});

/* ── the candle on the ledge: lit, it warms the desk and the pages from behind ── */
const setCandle=on=>{$("openbook").classList.toggle("lit",on);$("candle").setAttribute("aria-pressed",on);store.set("candle",on)};
setCandle(store.get("candle",true)!==false);
$("candle").onclick=()=>{const on=!$("openbook").classList.contains("lit");setCandle(on);if(!on){$("candle").classList.remove("smoke");void $("candle").offsetWidth;$("candle").classList.add("smoke")}};

const step=()=>single()?1:2;
$("hitR").onclick=$("bNext").onclick=$("cornR").onclick=()=>turnTo(at+step());
$("hitL").onclick=$("bPrev").onclick=$("cornL").onclick=()=>turnTo(at-step());
(()=>{let x0=null;$("spread").addEventListener("pointerdown",e=>x0=e.clientX);$("spread").addEventListener("pointerup",e=>{if(x0!==null&&Math.abs(e.clientX-x0)>50)turnTo(at+(e.clientX<x0?step():-step()));x0=null})})();
let openTimers=[];
function openBook(instant,page,focusId){
  const t=$("cover");
  const show=()=>{openTimers.forEach(clearTimeout);openTimers=[];if(ribbonsDirty){build();paintTabs()}$("tomeStage").hidden=true;$("tomeStage").classList.remove("gone");t.classList.remove("opening");$("openbook").hidden=false;document.body.classList.add("inbook");at=norm(page??(single()?1:0));paintBook();$("stage").scrollIntoView({block:"start"});(focusId&&$("pgR").querySelector(`[data-id="${CSS.escape(focusId)}"]`)||$("pgL").querySelector(focusId?`[data-id="${CSS.escape(focusId)}"]`:"#none")||$("bNext")).focus({preventScroll:true})};
  // a second click on the opening tome skips the rest of the animation
  if(instant||calm()||t.classList.contains("opening"))return show();
  t.classList.remove("live");t.style.removeProperty("--ry");t.style.removeProperty("--rx");t.classList.add("opening");
  openTimers=[setTimeout(()=>$("tomeStage").classList.add("gone"),1500),setTimeout(show,1850)];
}
$("bClose").onclick=()=>{document.body.classList.remove("inbook");closeConc();$("spread").querySelectorAll(".leaf").forEach(l=>l.remove());turning=false;$("openbook").hidden=true;$("tomeStage").hidden=false;$("contents").hidden=true;$("cover").focus({preventScroll:true})};
$("bPlates").onclick=()=>{closeConc();$("openbook").hidden=true;$("contents").hidden=false;document.body.classList.remove("inbook");$("contents").scrollIntoView({block:"start"});$("q").focus({preventScroll:true})};
$("toBookFromPlates").onclick=()=>{$("contents").hidden=true;$("openbook").hidden=false;document.body.classList.add("inbook");paintBook();$("stage").scrollIntoView({block:"start"});$("bNext").focus({preventScroll:true})};
addEventListener("keydown",e=>{if(cur||$("openbook").hidden||e.target.matches("input")||e.target.closest("#conc"))return;if(e.key==="ArrowRight")turnTo(at+step());if(e.key==="ArrowLeft")turnTo(at-step());if(e.key==="Escape")$("bClose").click()});
matchMedia(BP).addEventListener("change",()=>{if(!$("openbook").hidden){at=norm(at);paintBook()}});
addEventListener("resize",()=>{clearTimeout(window._rb);window._rb=setTimeout(()=>{if(!$("openbook").hidden&&!turning)paintBook()},160)});
matchMedia("(max-width:760px)").addEventListener("change",e=>{if(cur)$("topbar").classList.toggle("tucked",e.matches)});
// the closed tome scales to fit the screen it lands on, leaving room for the hint and Resume
const fitTome=()=>{const sc=Math.min(1.25,(innerHeight-372)/600,(innerWidth-40)/560);$("cover").style.setProperty("--sc",sc.toFixed(3));$("cover").style.margin=`${-(1-sc)*270}px ${-(1-sc)*200}px`};
fitTome();addEventListener("resize",fitTome);


/* ── strip: the chapters of the book you are reading ── */
let stripBook=null;
function paintStrip(k,force){
  if(stripBook===k&&!force)return;stripBook=k;
  $("strip").innerHTML=V.filter(v=>v.series===k).map(v=>`<button type="button" class="frame" data-id="${esc(v.id)}">${art(v,undefined,true)}${(marks[v.id]||0)>.95?'<i class="done"></i>':""}${isNew(v.id)?'<i class="nw">new</i>':""}<span>${roman(v.n)} · ${esc(v.title)}</span></button>`).join("");
}
(()=>{ // drag to pan, wheel pans sideways, a drag never counts as a click
  const s=$("strip");let down=false,x0=0,sl=0,moved=0;
  s.addEventListener("pointerdown",e=>{down=true;moved=0;x0=e.clientX;sl=s.scrollLeft});
  addEventListener("pointermove",e=>{if(!down)return;const dx=e.clientX-x0;moved=Math.max(moved,Math.abs(dx));if(moved>4){s.classList.add("dragging");s.scrollLeft=sl-dx}});
  addEventListener("pointerup",()=>{down=false;setTimeout(()=>s.classList.remove("dragging"),0)});
  s.addEventListener("click",e=>{const f=e.target.closest(".frame");if(moved>4){e.preventDefault();moved=0;return}if(f)read(f.dataset.id)},true);
  s.addEventListener("wheel",e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){s.scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false});
  document.querySelectorAll(".pan").forEach(b=>b.onclick=()=>s.scrollBy({left:b.dataset.d*s.clientWidth*.7,behavior:calm()?"auto":"smooth"}));
})();

/* ── settings ── */
function applyPrefs(){
  const r=document.documentElement.style,t=TONES[prefs.tone]||TONES.papyrus;
  r.setProperty("--r-face",prefs.face);r.setProperty("--r-size",prefs.size+"px");r.setProperty("--r-measure",prefs.measure);
  document.body.classList.toggle("tone-papyrus",prefs.tone==="papyrus");if(prefs.tone!=="papyrus")r.setProperty("--r-ink",t.ink);r.setProperty("--r-bg",t.bg);r.setProperty("--r-dim",t.dim);if(prefs.tone==="papyrus")r.setProperty("--r-ink","#d9d1bf");
  r.setProperty("--r-lead",String(prefs.face).startsWith("Kalam")?1.8:String(prefs.face).startsWith('"Cormorant')?1.65:String(prefs.face).startsWith('"Uncial')?1.8:1.75);
  document.querySelectorAll(".seg").forEach(seg=>seg.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===prefs[seg.dataset.k])));
  $("size").value=prefs.size;$("sizeOut").textContent="· "+prefs.size+"px";store.set("prefs",prefs);
}
document.querySelectorAll(".seg").forEach(seg=>seg.onclick=e=>{const b=e.target.closest("button");if(b){prefs[seg.dataset.k]=b.dataset.v;applyPrefs();tear()}});
$("size").oninput=e=>{prefs.size=+e.target.value;applyPrefs();clearTimeout(window._tr);window._tr=setTimeout(()=>tear(),120)};
const aa=open=>{$("aa").hidden=!open;$("aaBtn").setAttribute("aria-expanded",open)};
$("aaBtn").onclick=()=>aa($("aa").hidden);
addEventListener("pointerdown",e=>{if(!$("aa").hidden&&!e.target.closest("#aa,#aaBtn"))aa(false)});
applyPrefs();
/* plain reading: Georgia on clean paper, no scribbles, stains, holes or torn edge,
   for anyone who came to read rather than to look at the binding */
const setPlain=on=>{document.body.classList.toggle("plain",on);document.querySelectorAll(".plainbtn").forEach(b=>b.setAttribute("aria-pressed",on));store.set("plain",on)};
setPlain(!!store.get("plain",false));
document.querySelectorAll(".plainbtn").forEach(b=>b.onclick=()=>{b.focus({preventScroll:true});setPlain(!document.body.classList.contains("plain"));tear();if(!$("openbook").hidden)paintBook()});



/* ── marginalia: sacred geometry in pencil, the way a reader scribbles beside a
   passage. Seeded like the torn edge, so a chapter keeps its scribbles. ── */
const DOODLE={
  seed:'<circle cx="50" cy="50" r="15"/><circle cx="50" cy="35" r="15"/><circle cx="50" cy="65" r="15"/><circle cx="37" cy="42.5" r="15"/><circle cx="63" cy="42.5" r="15"/><circle cx="37" cy="57.5" r="15"/><circle cx="63" cy="57.5" r="15"/><circle cx="50" cy="50" r="31"/>',
  vesica:'<circle cx="40" cy="50" r="22"/><circle cx="60" cy="50" r="22"/><path d="M50 22 V78 M28 50 H72"/>',
  triad:'<circle cx="50" cy="52" r="34"/><path d="M50 18 L79.4 69 L20.6 69 Z"/><circle cx="50" cy="52" r="2.2" fill="currentColor"/>',
  hexagram:'<circle cx="50" cy="50" r="36"/><path d="M50 14 L81 68 L19 68 Z M50 86 L19 32 L81 32 Z"/>',
  ouroboros:'<path d="M74 34 A30 30 0 1 1 64 25"/><path d="M64 25 Q71 19 78 24 Q75 30 74 34 Z"/><circle cx="73" cy="26" r="1" fill="currentColor"/><path d="M50 36 L52 46 L62 50 L52 54 L50 64 L48 54 L38 50 L48 46 Z"/>',
  squared:'<circle cx="50" cy="56" r="40"/><path d="M50 16 L84.6 76 L15.4 76 Z"/><rect x="34" y="44" width="32" height="32"/><circle cx="50" cy="60" r="16"/>',
  mercury:'<path d="M38 18 A12 12 0 0 0 62 18"/><circle cx="50" cy="40" r="14"/><path d="M50 54 V82 M40 70 H60"/>',
  spiral:'<rect x="12" y="24" width="76" height="47"/><path d="M59 24 V71 M59 53 H88 M77 53 V71 M77 64 H59"/><path d="M59 71 A47 47 0 0 1 12 24 M59 24 A29 29 0 0 1 88 53 M88 53 A18 18 0 0 1 70 71 M77 71 A11 11 0 0 1 59 60"/>'};
const DKEYS=Object.keys(DOODLE);
// and now and then a pencilled note instead: the Hermetic principles, and a reader's own jottings
const NOTES=["as above, so below","the All is Mind","nothing rests; everything moves","the pendulum swings","every cause its effect","said it again ↓","this one.","?!","cf. Hermes","yes.","n.b.","again ✦"];
const note=(t,style)=>`<span class="dood note" style="${style}" aria-hidden="true">${t}</span>`;
const doodle=(k,cls,style)=>`<svg class="${cls}" style="${style}" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${DOODLE[k]}</g></svg>`;
// one for a book page: a corner, a figure and a tilt chosen by the page number
const pageDoodle=(i,where)=>{const r=rng("pg"+i),k=DKEYS[Math.floor(r()*DKEYS.length)];return doodle(k,"pdood "+where,`transform:rotate(${(r()*24-12).toFixed(1)}deg)`)};
function scribble(sh,r){
  sh.querySelectorAll(".dood").forEach(x=>x.remove());
  if(sh.offsetWidth<640)return;            // a phone's margin holds no room for them
  const top=sh.getBoundingClientRect().top,hs=[...sh.querySelectorAll(".text h2")].filter(()=>r()<.5).slice(0,4);
  const spots=hs.map(h=>h.getBoundingClientRect().top-top+h.offsetHeight/2);
  if(sh.offsetHeight>600)spots.push(sh.offsetHeight-60);  // and one where the leaf ends
  for(const y of spots){const k=DKEYS[Math.floor(r()*DKEYS.length)],sz=50+r()*18;
    if(r()<.34){sh.insertAdjacentHTML("beforeend",note(NOTES[Math.floor(r()*NOTES.length)],`top:${(y-18).toFixed(0)}px;left:${(8+r()*8).toFixed(0)}px;transform:rotate(${(r()*16-10).toFixed(1)}deg)`));continue}
    sh.insertAdjacentHTML("beforeend",doodle(k,"dood",`top:${(y-sz/2).toFixed(0)}px;left:${(14+r()*10).toFixed(0)}px;width:${sz.toFixed(0)}px;transform:rotate(${(r()*28-14).toFixed(1)}deg)`))}
}

/* ── tattered edges: a ragged clip-path seeded by the chapter, plus a few
   holes eaten through the margins, the way the codices came out of the jar ── */
let tearSeed="M11";
function rng(seed){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>((h=Math.imul(h^(h>>>15),2246822507),h=Math.imul(h^(h>>>13),3266489909),(h^=h>>>16)>>>0)/4294967296)}
function tear(seed){
  if(seed)tearSeed=seed;document.querySelectorAll("#room .sheet").forEach((sh,k)=>tearOne(sh,tearSeed+(k?"/"+k:"")))}
function tearOne(sh,tearSeed){
  sh.querySelectorAll(".lac").forEach(x=>x.remove());
  if(document.body.classList.contains("plain")){sh.classList.toggle("papyrus",document.body.classList.contains("tone-papyrus"));sh.style.clipPath="";sh.querySelectorAll(".dood").forEach(x=>x.remove());return}
  if(!document.body.classList.contains("tone-papyrus")){sh.classList.remove("papyrus");sh.style.clipPath="";scribble(sh,rng(tearSeed+"~"));return}
  sh.classList.add("papyrus");
  const r=rng(tearSeed),W=sh.offsetWidth,H=sh.offsetHeight,pts=[],j=a=>r()*a;
  // one edge = a slow random walk (the fray) plus a few rounded bites (the losses).
  // The step grows with the edge so a long chapter's outline stays near 1,000 points.
  const edge=L=>{const st=Math.max(6,L/240),bites=[];for(let c=0;c<L;c+=260+j(520))if(r()<.5)bites.push([c,30+j(70),3+j(7)]);
    const out=[];let w=2;for(let x=0;x<=L;x+=st){w=Math.max(0,Math.min(4.5,w+(r()-.5)*1.6));let d=w+j(1.2);
      for(const [c,bw,bd] of bites)d+=bd*Math.exp(-3*((x-c)/bw)**2);out.push([x,d])}return out};
  edge(W).forEach(([x,d])=>pts.push([x,d]));
  edge(H).forEach(([y,d])=>pts.push([W-d,y]));
  edge(W).forEach(([x,d])=>pts.push([W-x,H-d]));
  edge(H).forEach(([y,d])=>pts.push([d,H-y]));
  sh.style.clipPath=`polygon(${pts.map(([x,y])=>`${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})`;
  scribble(sh,rng(tearSeed+"~"));
  // holes stay inside the margins: none on narrow sheets, where the margin shrinks to a sliver
  if(W<640)return;
  const n=Math.max(2,Math.round(H/1600));
  for(let k=0;k<n;k++){const d=document.createElement("i");d.className="lac";const left=r()<.6,w=left?8+j(12):6+j(8),h=6+j(10);
    d.style.cssText=`width:${w}px;height:${h}px;top:${80+j(H-160)}px;${left?`left:${8+j(26)}px`:`right:${5+j(10)}px`};border-radius:${40+j(60)}% ${30+j(70)}% ${40+j(60)}% ${30+j(70)}% / ${30+j(70)}% ${40+j(60)}% ${30+j(70)}% ${40+j(60)}%`;sh.append(d)}
}
addEventListener("resize",()=>{clearTimeout(window._tr);window._tr=setTimeout(()=>tear(),150)});

/* house quotes: matched word by word, ignoring case and punctuation, so a
   quote that drops a spoken lead-in or gains a capital still lights up */
function marked(txt,qs){
  const rs=[];
  for(const q of qs){const w=String(q.q||"").match(WORD);if(!w||w.length<3)continue;
    const m=new RegExp(w.map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("[^\\p{L}\\p{N}]+"),"iu").exec(txt);
    if(m&&!rs.some(([a,b])=>m.index<b&&a<m.index+m[0].length))rs.push([m.index,m.index+m[0].length])}
  rs.sort((a,b)=>a[0]-b[0]);let o="",p=0;
  for(const [a,b] of rs){o+=esc(txt.slice(p,a))+`<span class="q" title="house quote">${esc(txt.slice(a,b))}</span>`;p=b}
  return o+esc(txt.slice(p));
}

/* ── small things: a toast, and a copy that works without the clipboard API ── */
function toast(msg,ms=2800){const t=$("toast");t.textContent=msg;t.hidden=false;clearTimeout(window._ts);window._ts=setTimeout(()=>t.hidden=true,ms)}
async function copyText(s){
  try{await navigator.clipboard.writeText(s);return true}catch{}
  const a=document.activeElement;
  try{const ta=document.createElement("textarea");ta.value=s;ta.setAttribute("readonly","");ta.style.cssText="position:fixed;top:0;left:0;opacity:0";document.body.append(ta);ta.select();const ok=document.execCommand("copy");ta.remove();a&&a.focus&&a.focus({preventScroll:true});return ok}catch{a&&a.focus&&a.focus({preventScroll:true});return false}}
function flash(el){if(!el)return;document.querySelectorAll(".text p.lit").forEach(p=>p.classList.remove("lit"));void el.offsetWidth;el.classList.add("lit");clearTimeout(el._lit);el._lit=setTimeout(()=>el.classList.remove("lit"),2700)}

/* ── reading ── */
let cur=null;
function read(id,o={}){
  const v=VID[id];if(!v)return false;const i=V.indexOf(v);
  if(cur!==v)stopFollow();
  cur=v;last=id;store.set("last",id);
  const wasNew=fresh.delete(id);if(wasNew)store.set("fresh",[...fresh]);
  closeConc();
  $("shelf").hidden=true;$("readroom").hidden=false;document.body.classList.add("reading");aa(false);
  $("where").textContent=`${cite(v)} · ${v.title}`;
  paintStrip(v.series,wasNew);
  document.querySelectorAll(".frame").forEach(f=>f.setAttribute("aria-current",f.dataset.id===id));
  const fr=document.querySelector(`.frame[data-id="${CSS.escape(id)}"]`);requestAnimationFrame(()=>{const st=$("strip");if(fr)st.scrollLeft=fr.offsetLeft-st.offsetLeft-st.clientWidth/2+fr.offsetWidth/2});
  const hs=heads(v),shown=new Set(hs.map(h=>h.si)),tag=shaTag(v);
  const rset=new Set(ribbons.filter(r=>r.id===id).map(r=>resolve(v,r)?.vn));
  let n=0;
  const secs=v.sections.map((s,si)=>`${shown.has(si)?`<h2 id="s${si}">${esc(s.h)}</h2>`:""}${s.p.map(([t,txt])=>{n++;const on=rset.has(n);
      return `<p id="v${n}" data-v="${n}" data-t="${t}"${on?' class="marked"':""}><span class="mg"><a class="vn" href="#${esc(id)}:${n}@${t}${tag}" title="Verse ${n}: copy its citation">${n}</a>${v.yt?`<a class="ts" href="https://youtu.be/${v.yt}?t=${t}" target="_blank" rel="noopener" title="hear this line">${mmss(t)}</a>`:`<span class="ts">${mmss(t)}</span>`}</span>${marked(txt,v.quotes)}<button type="button" class="rb" aria-haspopup="true" aria-label="Ribbons for verse ${n}"></button></p>`}).join("")}`);
  // a heading starts a new leaf: each thread of the talk gets its own sheet of papyrus
  const leaves=[];secs.forEach((h,si)=>{if(!leaves.length||shown.has(si)&&leaves[leaves.length-1].length)leaves.push([]);leaves[leaves.length-1].push(h)});
  const body=leaves.map(l=>l.join(""))
  if(!body.length)body.push(`<p class="lost"><i>The text of this ${v.short?"proverb":"chapter"} has not come down to us.</i></p>`);
  const prev=V[i-1],next=V[i+1],m=marks[id]||0,pl=place[id];
  const nav=(w,dir)=>`<button type="button" ${dir>0?'class="fwd"':""} data-id="${esc(w.id)}">${dir<0?`<span class="art">${art(w)}</span>`:""}<span><span class="k">${dir<0?"← ":""}${citeLong(w)}${dir>0?" →":""}</span><b class="nt">${esc(w.title)}</b></span>${dir>0?`<span class="art">${art(w)}</span>`:""}</button>`;
  const resumeBtn=(m>.02&&m<.95||pl)&&!o.resume&&!o.verse?`<button type="button" id="jump">Resume ${pl?"at "+mmss(pl.t):"at "+Math.round(m*100)+"%"}</button>`:"";
  $("room").innerHTML=`
    <div class="sheet-wrap" id="text"><div class="sheet" id="sheet"><header class="chap-head"><div class="frame-g">${art(v,"hqdefault")}</div>
      <div><div class="k">${citeLong(v)} · ${esc(BK[v.series].name.replace(/^The /,""))}${v.short?" · "+esc(v.sephira||"unfiled"):""} · ${mins(v)} min read</div><h1 tabindex="-1">${esc(v.title)}</h1>
      <p class="print-cite">The Next Testament, ${citeLong(v)} · ${esc(location.origin+location.pathname)}#${esc(id)}</p>
      <div class="acts">${v.yt?`<a href="https://youtu.be/${v.yt}" target="_blank" rel="noopener">Watch on YouTube${v.duration?" · "+esc(v.duration):""} ↗\uFE0E</a>`:`<span class="said">${v.short?"spoken "+esc(v.date||""):"not on the channel yet"}</span>`}${v.yt&&n?`<button type="button" id="followBtn" aria-pressed="false">Follow along</button>`:""}${resumeBtn}</div></div></header>
    <div class="text">${body[0]}</div></div>${body.slice(1).map(b=>`<div class="sheet"><div class="text">${b}</div></div>`).join("")}
    <nav class="next" aria-label="Neighbouring chapters">${prev?nav(prev,-1):"<span></span>"}${next?nav(next,1):""}</nav></div>
    ${hs.length>1?`<aside class="rail"><span class="label">In this chapter</span><ol>${hs.map(h=>`<li><a href="#s${h.si}" data-s="${h.si}">${esc(h.h)}<small>${mmss(h.t)}</small></a></li>`).join("")}</ol></aside>`:""}`;
  tear(id);verseLaces();unfurl();
  $("room").querySelectorAll(".next button").forEach(b=>b.onclick=()=>read(b.dataset.id));
  $("room").querySelectorAll(".rail a").forEach(a=>a.onclick=e=>{e.preventDefault();const h=$("s"+a.dataset.s);if(h)scrollTo({top:docTop(h)-90,behavior:calm()?"auto":"smooth"})});
  const toY=f=>{const t=$("text");return docTop(t)-90+(t.offsetHeight-innerHeight*.5)*f};
  // Resume lands on the verse spoken nearest the saved second, so a changed transcript still lands close
  const toPlace=()=>{const p=pl&&resolve(v,{vn:pl.v,t:pl.t,sha:pl.sha});return p?docTop($("v"+p.vn))-innerHeight*.4:toY(m)};
  $("jump")&&($("jump").onclick=()=>scrollTo({top:toPlace(),behavior:calm()?"auto":"smooth"}));
  const sh=o.sec!=null&&$("s"+o.sec);let landed=null;
  if(o.verse)landed=goVerse(o.verse,true);else jump(sh?docTop(sh)-90:o.resume?toPlace():docTop($("readroom")));barY();
  // the strip starts tucked on phones, where it would take a fifth of the screen
  $("topbar").classList.toggle("tucked",matchMedia("(max-width:760px)").matches);barH();
  const h=landed?vhash(v,landed):"#"+id;
  if(!o.fromHistory&&location.hash!==h)history.pushState({id},"",h);
  railSync();progress();
  if(!landed)document.querySelector(".chap-head h1").focus({preventScroll:true});
  return true;
}
// open a verse in the chapter on the page: scroll it into view and light it briefly
function goVerse(r){
  const p=cur&&resolve(cur,r);if(!p)return null;const el=$("v"+p.vn);
  jump(docTop(el)-Math.min(innerHeight*.3,220));flash(el);el.querySelector(".vn").focus({preventScroll:true});return p}
function openHash(hash){
  const h=parseHash(hash);if(!h)return;
  if(cur&&cur.id===h.id&&h.verse){const p=resolve(cur,h.verse);history.pushState({id:h.id},"",p?vhash(cur,p):hash);goVerse(h.verse)}
  else read(h.id,{verse:h.verse})}
/* chapter and verse: a click on a verse number copies its citation */
function citeVerse(n){
  const v=cur,p=v&&paras(v)[n-1];if(!p)return;const h=vhash(v,p),ref=`${cite(v)}:${n}`;
  history.replaceState({id:v.id},"",h);
  const text=`“${snip(p.txt,220)}” — The Next Testament, ${ref}\n${location.origin}${location.pathname}${h}`;
  flash($("v"+n));
  copyText(text).then(ok=>toast(ok?`Citation copied · ${ref}`:`Copy this: ${text}`,ok?2600:9000))}
/* the red ribbon: any verse can carry it; marked verses gather at the back of the book */
function toggleRibbon(n){
  const v=cur,p=v&&paras(v)[n-1];if(!p)return;
  const k=ribbons.findIndex(r=>r.id===v.id&&resolve(v,r)?.vn===n),on=k<0,el=$("v"+n);
  if(on)ribbons.push({id:v.id,vn:n,t:p.t,sha:v.sha?v.sha.slice(0,6):null,q:snip(p.txt,140),at:Date.now()});else ribbons.splice(k,1);
  store.set("ribbons",ribbons);ribbonsDirty=true;
  el.classList.toggle("marked",on);el.querySelector(".rb").setAttribute("aria-pressed",on);
  toast(on?`${cite(v)}:${n} kept among the marked passages`:`${cite(v)}:${n} no longer kept`)}
$("room").addEventListener("click",e=>{
  // Safari never focuses a clicked link or button; focus it, so a keyboard picks up where the click left off
  const vn=e.target.closest(".vn");if(vn){e.preventDefault();vn.focus({preventScroll:true});citeVerse(+vn.closest("p").dataset.v);return}
  const ts=e.target.closest("a.ts");if(ts&&player){e.preventDefault();seek(+ts.closest("p").dataset.t);return}
  const rb=e.target.closest(".rb");if(rb){rb.focus({preventScroll:true});openPick(+rb.closest("p").dataset.v,rb);return}
  if(e.target.closest("#followBtn")){if($("player").hidden)follow();else stopFollow(true)}
});
const barH=()=>$("readroom").style.setProperty("--barh",$("topbar").querySelector(".bar-row").offsetHeight+"px");
addEventListener("resize",()=>{if(cur)barH()});
function railSync(){ // the last heading above a third of the screen marks the section in view
  const hs=[...document.querySelectorAll(".text h2")];let on=hs[0];
  for(const h of hs) if(h.getBoundingClientRect().top<innerHeight*.33) on=h;
  document.querySelectorAll(".rail a").forEach(a=>a.classList.toggle("on",!!on&&a.dataset.s===on.id.slice(1)));
}
function progress(){
  const t=$("text");if(!cur||!t)return 0;
  const f=Math.min(1,Math.max(0,(scrollY+innerHeight*.5-docTop(t))/Math.max(1,t.offsetHeight)));
  $("progress").style.width=(f*100)+"%";return f;
}
// the place: the verse at the reading line, by its second, so a rebuild cannot move it
function savePlace(){
  if(!cur)return;const t=$("text");if(!t)return;const r=t.getBoundingClientRect();let el=null;
  for(const dy of [0,24,-24,60])if(!el)el=document.elementFromPoint(r.left+Math.min(r.width/2,200),innerHeight*.4+dy)?.closest?.("p[data-v]");
  if(el)place[cur.id]={v:+el.dataset.v,t:+el.dataset.t,sha:cur.sha?cur.sha.slice(0,6):null};
  store.set("place",place);store.set("marks",marks)}
// the bar sits at the top of the reading room and pins once that scrolls away: never over the masthead
const barY=()=>{if(!cur)return;$("readroom").style.setProperty("--bar-y",Math.max(0,$("readroom").getBoundingClientRect().top)+"px")};
addEventListener("resize",barY);
let lastY=0;
addEventListener("scroll",()=>{barY();
  if(!cur)return;const y=scrollY,f=progress();
  if(y>220&&y>lastY+4)$("topbar").classList.add("tucked");else if(!matchMedia("(max-width:760px)").matches&&(y<lastY-12||y<120))$("topbar").classList.remove("tucked");
  lastY=y; railSync();
  marks[cur.id]=Math.max(marks[cur.id]||0,f);clearTimeout(window._ms);window._ms=setTimeout(savePlace,300);
},{passive:true});
$("toggleStrip").onclick=()=>{$("topbar").classList.toggle("tucked")};
function toBook(fromHistory){const back=cur&&cur.id;stopFollow();closeConc();closePick();cur=null;$("readroom").hidden=true;$("shelf").hidden=false;$("contents").hidden=true;document.body.classList.remove("reading");aa(false);shelf();
  if(!fromHistory&&location.hash)history.pushState(null,"",location.pathname);openBook(true,back?pageOf(back):marksAt.C,back);jump(0)}
$("toShelf").onclick=$("toBookIcon").onclick=()=>toBook();
addEventListener("keydown",e=>{if(!cur||e.target.matches("input")||e.target.closest("#conc"))return;
  if(e.key==="Escape"){if(!$("conc").hidden){closeConc(true)}else if(!$("aa").hidden){aa(false);$("aaBtn").focus()}else toBook();return}
  const i=V.indexOf(cur);if(e.key==="ArrowRight"&&V[i+1])read(V[i+1].id);if(e.key==="ArrowLeft"&&V[i-1])read(V[i-1].id)});

/* ── the concordance: every chapter's text, searched word by word. The index
   gets built the first time anyone searches, never on load. ── */
let IDX=null;
function index(){
  if(IDX)return IDX;const P=[],W=new Map();
  for(const v of V)for(const p of paras(v)){const i=P.push([v,p])-1,seen=new Set();
    for(const w of p.txt.toLowerCase().match(WORD)||[]){if(seen.has(w))continue;seen.add(w);let a=W.get(w);if(!a)W.set(w,a=[]);a.push(i)}}
  return IDX={P,W,keys:[...W.keys()]}}
function concord(q){
  const terms=(String(q).toLowerCase().match(WORD)||[]).slice(0,6);if(!terms.length)return null;const I=index();let hit=null;
  terms.forEach((t,ti)=>{const s=new Set();
    if(ti===terms.length-1&&t.length>1){for(const w of I.keys)if(w.startsWith(t))for(const i of I.W.get(w))s.add(i)}   // the last word, as typed so far
    else for(const i of I.W.get(t)||[])s.add(i);
    hit=hit?new Set([...hit].filter(i=>s.has(i))):s});
  return {terms,hits:[...hit].sort((a,b)=>a-b)}}
function snippet(txt,re){
  const m=re.exec(txt);if(!m)return esc(snip(txt,120));const s=m.index+m[1].length,w=m[0].slice(m[1].length);
  let a=Math.max(0,s-55),b=Math.min(txt.length,s+w.length+75);if(a>0)a=txt.indexOf(" ",a)+1||a;if(b<txt.length)b=txt.lastIndexOf(" ",b)>s+w.length?txt.lastIndexOf(" ",b):b;
  return `${a>0?"…":""}${esc(txt.slice(a,s))}<mark>${esc(w)}</mark>${esc(txt.slice(s+w.length,b))}${b<txt.length?"…":""}`}
const CMAX=150;
function renderConc(q){
  const box=$("conc"),r=concord(q);if(!r){box.hidden=true;return}
  const re=new RegExp(`(^|[^\\p{L}\\p{N}])(${r.terms.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")})[\\p{L}\\p{N}]*`,"iu");
  const nch=new Set(r.hits.map(i=>IDX.P[i][0].id)).size,pl=(n,w)=>`${n} ${w}${n===1?"":"s"}`;
  let h=`<div class="ch"><b class="cw">${esc(String(q).trim())}</b> <i>conc.</i> <span>${r.hits.length?`${pl(r.hits.length,"verse")} in ${pl(nch,"chapter")}`:"not one word of it got said"}</span></div>`;
  if(r.hits.length){let lb=null;h+="<ol>";
    for(const i of r.hits.slice(0,CMAX)){const [v,p]=IDX.P[i],b=BK[v.series];if(b!==lb){h+=`<li class="bk">Book ${b.rn} · ${esc(b.name)}</li>`;lb=b}
      h+=`<li><button type="button" class="hit" data-hash="${esc(vhash(v,p))}" title="${esc(v.title)}"><span class="ref">${cite(v)}:${p.vn}</span><span class="snip">${snippet(p.txt,re)}</span></button></li>`}
    h+="</ol>";if(r.hits.length>CMAX)h+=`<p class="more-hits">…and ${r.hits.length-CMAX} more. Add a word to narrow it.</p>`}
  box.innerHTML=h;box.hidden=false;box.scrollTop=0}
let concFrom=null;
function openConc(inp){const box=$("conc");if(box.previousElementSibling!==inp)inp.after(box);concFrom=inp}
function closeConc(refocus){const box=$("conc");if(box.hidden)return;box.hidden=true;if(refocus&&concFrom)concFrom.focus()}
document.querySelectorAll(".srch input").forEach(inp=>{let tm;
  inp.addEventListener("input",()=>{openConc(inp);clearTimeout(tm);tm=setTimeout(()=>renderConc(inp.value),140)});
  inp.addEventListener("keydown",e=>{
    if(e.key==="Escape"){e.stopPropagation();if(!$("conc").hidden)closeConc(true);else{inp.value="";inp.blur()}}
    if(e.key==="ArrowDown"){const h=$("conc").querySelector(".hit");if(h){e.preventDefault();h.focus()}}
    if(e.key==="Enter"){e.preventDefault();clearTimeout(tm);openConc(inp);renderConc(inp.value);const h=$("conc").querySelector(".hit");if(h&&e.shiftKey)h.focus()}});
  inp.addEventListener("focus",()=>{if(inp.value.trim()&&$("conc").hidden){openConc(inp);renderConc(inp.value)}})});
$("conc").addEventListener("click",e=>{const h=e.target.closest(".hit");if(h){closeConc();openHash(h.dataset.hash)}});
$("conc").addEventListener("keydown",e=>{
  if(e.key==="Escape"){e.stopPropagation();closeConc(true)}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){const hs=[...$("conc").querySelectorAll(".hit")],i=hs.indexOf(document.activeElement);if(i>=0){e.preventDefault();(hs[i+(e.key==="ArrowDown"?1:-1)]||(e.key==="ArrowUp"?concFrom:null))?.focus()}}});
addEventListener("pointerdown",e=>{if(!$("conc").hidden&&!e.target.closest("#conc,.srch"))closeConc()});

/* ── ribbons in the chapter: tails hang in the margin of the verse they mark;
   the picker lays a ribbon at a verse, or moves it there from wherever it lay ── */
function verseLaces(){
  document.querySelectorAll("#text .lt").forEach(x=>x.remove());
  if(cur){const by={};LACES.forEach((c,i)=>{const l=laces[i];if(!l||!l.vn||l.id!==cur.id)return;const p=resolve(cur,l);if(p)(by[p.vn]=by[p.vn]||[]).push(i)});
    for(const vn in by){const el=$("v"+vn);if(el)el.insertAdjacentHTML("beforeend",by[vn].map((i,k)=>`<i class="lt" style="--c:${LACES[i].c};--h:${LACES[i].h};--k:${k}" aria-hidden="true"></i>`).join(""))}}
  paintRibbar()}
const whereLace=l=>!l||l.rest?"loose":l.vn&&VID[l.id]?`${cite(VID[l.id])}:${resolve(VID[l.id],l)?.vn||l.vn}`:`page ${lacePage(l)}`;
let pickFor=null;
function openPick(n,anchor){
  const v=cur,box=$("ribpick");if(!v)return;
  if(pickFor===n&&!box.hidden)return closePick(true);pickFor=n;
  const kept=ribbons.some(r=>r.id===v.id&&resolve(v,r)?.vn===n);
  box.innerHTML=`<div class="rp-h">${cite(v)}:${n}</div>`+LACES.map((c,i)=>{const l=laces[i],here=!!(l&&l.vn&&l.id===v.id&&resolve(v,l)?.vn===n);
    return `<button type="button" data-i="${i}" aria-pressed="${here}" style="--c:${c.c};--h:${c.h}"><i></i><span>${c.name}</span><small>${here?"here":whereLace(l)}</small></button>`}).join("")
    +`<button type="button" class="keep" aria-pressed="${kept}"><b>❦</b><span>Keep</span><small>${kept?"kept":"marked passages"}</small></button>`;
  box.hidden=false;const r=anchor.getBoundingClientRect(),bw=box.offsetWidth,bh=box.offsetHeight;
  box.style.left=Math.max(8,Math.min(innerWidth-bw-8,r.right+10))+"px";box.style.top=Math.max(8,Math.min(innerHeight-bh-8,r.top-10))+"px";
  box.querySelector("button").focus({preventScroll:true})}
function closePick(refocus){const box=$("ribpick");if(box.hidden)return;box.hidden=true;const n=pickFor;pickFor=null;if(refocus&&n)$("v"+n)?.querySelector(".rb")?.focus({preventScroll:true})}
$("ribpick").addEventListener("click",e=>{const b=e.target.closest("button");if(!b||!cur)return;const n=pickFor,v=cur,p=paras(v)[n-1];
  if(b.classList.contains("keep")){closePick(true);toggleRibbon(n);return}
  const i=+b.dataset.i,here=b.getAttribute("aria-pressed")==="true";
  laces[i]=here?null:{id:v.id,vn:n,t:p.t,sha:v.sha?v.sha.slice(0,6):null};store.set("laces",laces);
  say(here?`${LACES[i].name} ribbon lifted`:`${LACES[i].name} ribbon laid at ${cite(v)}:${n}`);closePick(true);verseLaces()});
$("ribpick").addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();closePick(true)}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){const bs=[...$("ribpick").querySelectorAll("button")],k=bs.indexOf(document.activeElement);if(k>=0){e.preventDefault();bs[(k+(e.key==="ArrowDown"?1:bs.length-1))%bs.length].focus()}}});
addEventListener("pointerdown",e=>{if(!$("ribpick").hidden&&!e.target.closest("#ribpick,.rb"))closePick()});
addEventListener("scroll",()=>{if(!$("ribpick").hidden)closePick()},{passive:true});
// the same four ribbons hang from the top bar: a laid one takes you to its place, a loose one lays itself at the verse you are reading
function verseAtLine(){const t=$("text");if(!t)return null;const r=t.getBoundingClientRect();let el=null;
  for(const dy of [0,24,-24,60])if(!el)el=document.elementFromPoint(r.left+Math.min(r.width/2,200),innerHeight*.4+dy)?.closest?.("p[data-v]");return el?+el.dataset.v:null}
function paintRibbar(){
  $("ribbar").innerHTML=LACES.map((c,i)=>{const l=laces[i],loose=!l||!!l.rest;
    return `<button type="button" data-i="${i}" class="${loose?"loose":""}" style="--c:${c.c};--h:${c.h}" aria-label="${c.name} ribbon, ${whereLace(l)}" title="${c.name} · ${whereLace(l)}"><i></i></button>`}).join("")}
$("ribbar").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const i=+b.dataset.i,l=laces[i];
  if(l&&l.vn&&VID[l.id]){openHash(lhash(l));return}
  if(l&&!l.rest&&lacePage(l)!=null){const p=lacePage(l);toBook();turnTo(p);return}
  const n=cur&&verseAtLine();if(!n)return;const p=paras(cur)[n-1];
  laces[i]={id:cur.id,vn:n,t:p.t,sha:cur.sha?cur.sha.slice(0,6):null};store.set("laces",laces);say(`${LACES[i].name} ribbon laid at ${cite(cur)}:${n}`);verseLaces()});

/* ── leaves unfurl as they come into view, top edge first ── */
let furlObs=null;
function unfurl(){
  furlObs&&furlObs.disconnect();if(calm()||!("IntersectionObserver" in window))return;
  furlObs=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const sh=e.target;furlObs.unobserve(sh);
    sh.classList.replace("furl","unfurl");sh.addEventListener("animationend",()=>sh.classList.remove("unfurl"),{once:true});
    setTimeout(()=>sh.classList.remove("unfurl"),1400)}),{rootMargin:"0px 0px -6% 0px"});
  document.querySelectorAll("#room .sheet").forEach(sh=>{sh.classList.add("furl");furlObs.observe(sh)})}

/* ── follow along: the video plays in a corner and the verse being spoken
   lights up. The player loads only after a click (a site rule: no iframe
   without one). ── */
let player=null,ftimer=0,away=false,nowP=null,pending=null;
function follow(){
  const v=cur;if(!v||!v.yt)return;
  document.body.classList.add("following");$("player").hidden=false;$("pWhat").textContent=`Following ${cite(v)}`;$("followBtn")?.setAttribute("aria-pressed","true");
  away=false;$("pBack").hidden=true;
  const make=()=>{pending=null;if(cur!==v||!window.YT||!YT.Player)return;$("pv").innerHTML='<div id="ytp"></div>';
    player=new YT.Player("ytp",{host:"https://www.youtube-nocookie.com",videoId:v.yt,width:"100%",height:"100%",playerVars:{playsinline:1,rel:0,autoplay:1},
      events:{onReady:e=>{try{e.target.playVideo()}catch{}}}});
    clearInterval(ftimer);ftimer=setInterval(tick,250)};
  if(window.YT&&YT.Player)return make();
  pending=make;window.onYouTubeIframeAPIReady=()=>pending&&pending();
  if(!document.querySelector("script[data-yt]")){const s=document.createElement("script");s.src="https://www.youtube.com/iframe_api";s.dataset.yt="1";
    s.onerror=()=>{s.remove();stopFollow(true);toast("The video would not load here. The timestamps still open it on YouTube.",5000)};document.head.append(s)}
}
function stopFollow(refocus){
  clearInterval(ftimer);ftimer=0;pending=null;try{player&&player.destroy&&player.destroy()}catch{}player=null;
  $("pv").innerHTML="";$("player").hidden=true;document.body.classList.remove("following");
  if(nowP)nowP.classList.remove("now");nowP=null;
  const b=$("followBtn");if(b){b.setAttribute("aria-pressed","false");if(refocus)b.focus({preventScroll:true})}}
function tick(){
  if(!player||typeof player.getCurrentTime!=="function"||!cur)return;const t=+player.getCurrentTime()||0,ps=paras(cur);
  let lo=0,hi=ps.length-1,k=-1;while(lo<=hi){const m=(lo+hi)>>1;if(ps[m].t<=t+.25){k=m;lo=m+1}else hi=m-1}
  const el=k>=0?$("v"+ps[k].vn):null;if(el===nowP)return;
  if(nowP)nowP.classList.remove("now");nowP=el;if(!el)return;el.classList.add("now");
  // follow gently, unless the reader has scrolled off on their own
  if(!away){const r=el.getBoundingClientRect(),bottom=document.body.classList.contains("following")&&innerWidth<=760?innerHeight*.5:innerHeight*.75;
    if(r.top<innerHeight*.18||r.bottom>bottom)scrollTo({top:docTop(el)-innerHeight*.28,behavior:calm()?"auto":"smooth"})}}
function seek(t){if(!player)return;try{player.seekTo(t,true);player.playVideo&&player.playVideo()}catch{}away=false;$("pBack").hidden=true;setTimeout(tick,80)}
const wander=()=>{if(player&&!away){away=true;$("pBack").hidden=false}};
addEventListener("wheel",e=>{if(!e.target.closest("#strip,#player"))wander()},{passive:true});
addEventListener("touchmove",e=>{if(!e.target.closest("#strip,#player"))wander()},{passive:true});
addEventListener("keydown",e=>{if(["PageDown","PageUp","ArrowDown","ArrowUp","Home","End"," "].includes(e.key)&&!e.target.matches("input,button,select"))wander()});
$("pBack").onclick=()=>{away=false;$("pBack").hidden=true;if(nowP)scrollTo({top:docTop(nowP)-innerHeight*.28,behavior:calm()?"auto":"smooth"})};
$("pClose").onclick=()=>stopFollow(true);

// Back and Forward move between chapters, verses and the book
addEventListener("popstate",()=>{const h=parseHash(location.hash);
  if(h){if(cur&&cur.id===h.id){if(h.verse)goVerse(h.verse);else{jump(0);document.querySelector(".chap-head h1").focus({preventScroll:true})}}else read(h.id,{verse:h.verse,fromHistory:true})}
  else if(cur)toBook(true)});
shelf();
{const h=parseHash(location.hash);if(h)read(h.id,{verse:h.verse,fromHistory:true})}
