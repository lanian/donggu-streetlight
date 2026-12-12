"use strict";
/* 법정동 as printed on the 보안등 plates in the registry (data/lights.json, from getPoint.json) */
/* 동구 행정동 13곳과 대장의 법정동 대응. 계림·산수·지산은 1·2동으로 나뉘어 법정동만으로는 못 가르므로
   도로망과 함께 받는 행정동 경계(OSM)로 등마다 확정하고, 그 전에는 "계림동(1·2)"처럼 묶어 보여 준다. */
const ADONGS=["충장동","동명동","계림1동","계림2동","산수1동","산수2동","지산1동","지산2동","서남동","학동","학운동","지원1동","지원2동"];
const ADONG_OF={충장로1가:"충장동",충장로2가:"충장동",충장로3가:"충장동",충장로4가:"충장동",충장로5가:"충장동",금남로1가:"충장동",금남로2가:"충장동",금남로3가:"충장동",금남로4가:"충장동",금남로5가:"충장동",대인동:"충장동",수기동:"충장동",대의동:"충장동",궁동:"충장동",호남동:"충장동",장동:"충장동",불로동:"충장동",황금동:"충장동",광산동:"충장동",금동:"충장동",
  동명동:"동명동",계림동:["계림1동","계림2동"],산수동:["산수1동","산수2동"],지산동:["지산1동","지산2동"],서석동:"서남동",남동:"서남동",학동:"학동",운림동:"학운동",소태동:"지원1동",용산동:"지원1동",월남동:"지원2동"};
let ADONG_IDX=null; // light id → 행정동 (경계 데이터로 확정된 것)
function adongOf(l){if(!l)return"";if(ADONG_IDX&&ADONG_IDX[l.id])return ADONG_IDX[l.id];const m=ADONG_OF[l.dong];return Array.isArray(m)?m[0].replace(/1동$/,"동(1·2)"):(m||"")}
function adongOrder(a){const g=adongGroup(a);return ADONGS.findIndex(x=>adongGroup(x)===g)*10+(/2동$/.test(a)?2:/1동$/.test(a)?1:0)}
function adongGroup(a){return a.replace(/\(1·2\)$/,"").replace(/[12]동$/,"동")} // 계림1동/계림2동/계림동(1·2) → 계림동
function inDong(l,sel){if(!sel||sel==="전체")return true;if(sel.startsWith("a:")){const want=sel.slice(2);const have=adongOf(l);return have===want||adongGroup(have)===adongGroup(want)&&have.endsWith("(1·2)")}return l.dong===sel}
function dongLabel(sel){return !sel||sel==="전체"?"동구 전체":sel.startsWith("a:")?sel.slice(2)+" (행정동)":sel}
function dongOptions(cur,all="전체"){const groups={};for(const d of DONGS){const m=ADONG_OF[d];const g=Array.isArray(m)?adongGroup(m[0]):(m||"기타");(groups[g]=groups[g]||[]).push(d)}
  const aList=[...new Set(ADONGS.map(adongGroup))];
  return `<option value="전체" ${cur==="전체"?"selected":""}>${all==="전체"?"동구 전체":all}</option>`+aList.map(g=>{const subs=ADONGS.filter(a=>adongGroup(a)===g);const head=subs.length>1?subs.map(a=>`<option value="a:${a}" ${cur==="a:"+a?"selected":""}>${a} 전체</option>`).join(""):`<option value="a:${g}" ${cur==="a:"+g?"selected":""}>${g} 전체</option>`;return `<optgroup label="행정동 ${g}">${head}${(groups[g]||[]).map(d=>`<option value="${d}" ${d===cur?"selected":""}>　${d}</option>`).join("")}</optgroup>`}).join("")}
const DONGS=["계림동","광산동","궁동","금남로1가","금남로2가","금남로3가","금남로4가","금남로5가","금동","남동","대의동","대인동","동명동","불로동","산수동","서석동","소태동","수기동","용산동","운림동","월남동","장동","지산동","충장로1가","충장로2가","충장로3가","충장로4가","충장로5가","학동","호남동","황금동"];
// longest first so 황금동 wins over 금동, 호남동 over 남동
const DONGS_M=[...DONGS].sort((a,b)=>b.length-a.length);
const dongRe=d=>/동$/.test(d)?d.replace(/동$/,"\\s*동"):d.replace(/(로)(\d)(가)$/,"$1\\s*$2\\s*$3");
const KINDS=["가로등","보안등","특이등","공원등"];
const KIND_COL={"가로등":"#1E7A4A","보안등":"#2A47B8","공원등":"#8A6A1F","특이등":"#6B3FA0"};
const kindBadge=k=>`<span class="kind k-${esc(k||"가로등")}">${esc(k||"가로등")}</span>`;
function kindChips(cur,id,counts){const ks=["전체",...KINDS.filter(k=>!counts||counts[k])];return `<div class="seg kindseg" id="${id}">${ks.map(k=>`<button type="button" data-kind="${k}" aria-pressed="${k===cur}">${k==="전체"?"":`<i style="background:${KIND_COL[k]}"></i>`}${k}${counts&&k!=="전체"?` <span class="muted" style="font-size:11px">${counts[k]}</span>`:""}</button>`).join("")}</div>`}
const kindCounts=arr=>{const c={};arr.forEach(l=>{c[l.kind||"가로등"]=(c[l.kind||"가로등"]||0)+1});return c};
const isPlateDong=k=>k!=="가로등"; // 보안등·특이등·공원등 plates carry a dong name
/* Two label types in Dong-gu:
   - 보안등 (blue plate):  "<행정동> <번호>"            e.g. 산수동 642        → {kind:"보안등",dong,num}
   - 가로등 (green plate): "<도로명> <번호>-<가지번호>"  e.g. 지호로 65-5, 140-8 → {kind:"가로등",road?,main,sub} */
const codeOf=(dong,num)=>`${dong} ${num}`;
const glCode=(road,main,sub)=>`${road?road+" ":""}${main}${sub!=null&&sub!==""?"-"+sub:""}`;
const roadSlug=r=>{let x=0;for(const ch of String(r||""))x=(x*31+ch.codePointAt(0))>>>0;return r?x.toString(36):"x"};
const glId=(road,main,sub)=>`gl-${roadSlug(road)}-${main}-${sub}`;
const labelText=p=>!p?"":p.codeText||(p.kind==="가로등"?glCode(p.road,p.main,p.sub):codeOf(p.dong,p.num));
const idOf=(dong,num)=>`bd-${roadSlug(dong)}-${num}`;
const newIdFor=p=>p.kind==="가로등"?glId(p.road,p.main,p.sub):idOf(p.dong,p.num);
const nrm=v=>v==null||v===""?"":String(v).split("-").map(x=>String(+x)).join("-"); // 063 → 63, 204-016 → 204-16
const plateKey=v=>String(v||"").normalize("NFKC").replace(/\s+/g,"").toLowerCase();
// Keep the registry ID when a label is known: special labels and duplicate numbers cannot be reconstructed from digits alone.
function plateRef(l){return{lightId:l.id,codeText:l.code,kind:l.kind||"가로등",dong:l.dong||"",num:l.num,road:l.road||"",main:l.main,sub:l.sub}}
// find a registered light for a parsed label (prefers ones still standing)
function lookup(p){
  if(!p)return null;
  if(p.lightId)return (S.allLights||S.lights).find(l=>l.id===p.lightId)||null;
  const live=a=>a.find(l=>!l.removed)||a[0]||null;
  if(p.kind==="가로등"){
    const m=nrm(p.main),s=nrm(p.sub);
    const cands=(S.allLights||S.lights).filter(l=>l.kind==="가로등"&&nrm(l.main)===m&&nrm(l.sub)===s);
    if(p.road){const exact=cands.filter(l=>l.road===p.road);if(exact.length)return live(exact)}
    const noRoad=cands.filter(l=>!p.road||!l.road);
    return live(noRoad)||(cands.length===1?cands[0]:null)||(S.allLights||S.lights).find(l=>l.code===labelText(p))||null;
  }
  const n=nrm(p.num);
  return live((S.allLights||S.lights).filter(l=>isPlateDong(l.kind)&&l.dong===p.dong&&nrm(l.num)===n))||(S.allLights||S.lights).find(l=>l.code===codeOf(p.dong,p.num))||null;
}
const ROAD_RE=/([\uac00-\ud7a3]{1,8}?(?:대로|로|길))\s*(\d{1,4})\s*-\s*(\d{1,3})(?![\d-])/;      // 지호로 65-5
const GL_RE=/(?<![\d-])(\d{1,4})\s*-\s*(\d{1,3})(?![\d-]|\s*-\s*\d)/;   // 140-8, not phone 608-2894, not 1544-1555, not 2022-11-26
function parseCode(text){
  if(!text)return null;let t=String(text).replace(/\s+/g," ");
  if(/^https?:|[?&](?:c|lid|no|num|id|code|lamp)=/i.test(t)){
    try{
      const query=t.includes("?")?t.slice(t.indexOf("?")+1).split("#")[0]:t.replace(/^&/,"");
      const params=new URLSearchParams(query),id=params.get("lid");
      if(id){const l=(S.allLights||S.lights).find(x=>x.id===id);return l?plateRef(l):null}
      for(const key of ["c","no","num","id","code","lamp"]){const value=params.get(key);if(value&&value!==t){const p=parseCode(value);if(p)return p}}
    }catch(e){}
    return null;
  }
  const exact=(S.allLights||S.lights).filter(l=>l.code&&plateKey(l.code)===plateKey(t));
  if(exact.length)return plateRef(exact.find(l=>!l.removed)||exact[0]);
  for(const d of DONGS_M){const m=t.match(new RegExp("(?:^|[^\\uac00-\\ud7a3])"+dongRe(d)+"\\s*(\\d{1,5}(?:\\s*-\\s*\\d{1,3}){0,2})(?![\\d-])"));if(m)return{kind:"보안등",dong:d,num:m[1].replace(/\s+/g,"")}}
  const r=t.match(ROAD_RE);if(r)return{kind:"가로등",road:r[1],main:r[2],sub:r[3]};
  const g=t.match(GL_RE);if(g)return{kind:"가로등",road:"",main:g[1],sub:g[2]};
  return null;
}
// OCR text is noisy: match the first two syllables of a dong name, tolerate a wrong third syllable
function parseCodeFuzzy(text){
  const p=parseCode(text);if(p)return p;
  const t=String(text||"").replace(/[^\uac00-\ud7a3\d\s-]/g," ").replace(/\s+/g," ");
  for(const d of DONGS_M){if(/가$/.test(d))continue;const m=t.match(new RegExp(d.slice(0,2)+"\\s?[\uac00-\ud7a3]?\\s*(\\d{1,5})(?!\\s*-)"));if(m)return{kind:"보안등",dong:d,num:m[1]}}
  return null;
}
// parse what a person typed into a 표찰 번호 field (with an optional dong chosen separately)
function parseTyped(num,dong){
  const t=String(num||"").trim();if(!t)return null;
  if(dong&&/^\d{1,5}(\s*-\s*\d{1,3}){0,2}$/.test(t)){const q={kind:"보안등",dong,num:t.replace(/\s+/g,"")};if(lookup(q))return q}
  const g=t.match(/^(\d{1,4})\s*-\s*(\d{1,3})$/);if(g)return{kind:"가로등",road:"",main:g[1],sub:g[2]};
  const p=parseCode(t);if(p)return p;
  const n=t.replace(/\D/g,"");if(n&&dong)return{kind:"보안등",dong,num:n};
  return null;
}
function parsePole(text){const m=String(text||"").replace(/\s+/g,"").match(/\d{4}[A-Z]\d{3}/);return m?m[0]:null}
const LSTAT=["정상","점검필요","고장","수리중"];
const RSTAT=["접수","처리중","완료"];
const ISSUES=["불이 꺼져 있어요","깜빡거려요","낮에도 켜져 있어요","등이 파손됐어요","기둥이 기울었어요","전선이 노출됐어요","기타"];
const CHECKS=[
  ["lamp","점등 상태","야간 점등 또는 점등 시험"],
  ["flicker","깜빡임·조도","밝기 저하, 깜빡임 여부"],
  ["fixture","등기구","커버 파손, 이물질, 누수"],
  ["pole","등주","기울기, 부식, 도장 상태"],
  ["base","기초·볼트","기초 균열, 볼트 풀림"],
  ["cabinet","분전함·안정기","잠금, 결선, 발열"],
  ["leak","누전","절연저항·누설전류 측정"],
  ["tree","주변 간섭","수목, 간판, 시야 가림"]
];
const DUE_DAYS=90;
const FEATURES={reports:false}; // 주민용 탭은 끔: 주민 신고는 별도 페이지(report/)로 분리
// 표찰 QR이 여는 주민 신고 페이지: 앱이 올라간 곳의 report/ (구청 서버·Pages 어디든). 아티팩트 안에서는 Pages 주소를 씀
const REPORT_URL=(window.claude&&window.claude.use)||!/^https?:$/.test(location.protocol)?"https://lanian.github.io/donggu-streetlight/report/":new URL("report/",location.href.replace(/[?#].*$/,"")).href;
const INBOX_VIA=["전화","문자","이메일","방문","QR 신고 페이지","기타"]; // 주민 신고: 유지관리 부담으로 보류 (true로 바꾸면 탭·관리 섹션이 다시 켜짐)

const S={lights:[],insp:[],reports:[],patrols:[],roles:[],demoRole:null,tab:"inspect",q:"",dong:"전체",stat:null,kind:"전체",limit:60,near:false,pos:null,posWatch:null,me:null,canWrite:true,live:false,names:{}};
let db=null,user=null,dl=null;
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtD=t=>{if(!t)return"기록 없음";const d=new Date(t);return`${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,"0")}.${String(d.getDate()).padStart(2,"0")}`};
const fmtDT=t=>{if(!t)return"";const d=new Date(t);return fmtD(t)+` ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`};
const fmtDist=d=>d<1000?`${Math.round(d)}m`:`${(d/1000).toFixed(1)}km`;
const inspectionDays=()=>((typeof DGOperations!=="undefined"&&Number(DGOperations.state.settings.inspectionDays))||DUE_DAYS);
const isDue=l=>!!l.lastInspected&&(Date.now()-l.lastInspected)>inspectionDays()*864e5;
const byId=id=>{const prepared=globalThis.DGFieldKit?.currentLight?.(id);if(prepared)return prepared;if(!LIDX){LIDX=new Map();(S.allLights||S.lights).forEach(l=>LIDX.set(l.id,l))}return LIDX.get(id)};
/* In-app dialogs (app/dialog.js). The fallbacks keep extracted functions testable in a bare sandbox. */
function dgConfirm(m,o){return window.DGDialog?DGDialog.confirm(m,o):Promise.resolve(confirm(m))}
function dgPrompt(m,o){return window.DGDialog?DGDialog.prompt(m,o):Promise.resolve(prompt(m,o&&o.value||""))}
function dgAlert(m,o){return window.DGDialog?DGDialog.alert(m,o):Promise.resolve(alert(m))}
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),String(m).length>40?4500:2600)}

/* ---------- data ---------- */
/* Local fallback store (GitHub Pages / plain hosting): same API surface as the shared db,
   backed by this browser's localStorage, seeded from seed/manifest.json. Not shared between devices. */
function localDb(){
  return DGData.createLocalDB({storage:localStorage,indexedDB:window.indexedDB,locks:typeof navigator!=="undefined"?navigator.locks:null,events:window,fetch});
}
async function listAllRecords(collection,options={}){return DGData.readAll(db,collection,{requireServer:!!FB,...options})}
function dataChanged(key){
  if(key==="insp"){
    REP.data=null;REP.err="";REP.revision=(REP.revision||0)+1;
    IR.revision=(IR.revision||0)+1;if(IR.loading)IR.pending=true;else if(IR.more){clearTimeout(IR.refreshTimer);IR.refreshTimer=setTimeout(inspLoadMore,120)}
  }
  if(key==="patrols"){REP.data=null;REP.err="";REP.revision=(REP.revision||0)+1;PT_COVER.data=null;PT_COVER.revision=(PT_COVER.revision||0)+1;if(PT_COVER.loading)PT_COVER.pending=true;if(!PT_COVER.loading){clearTimeout(PT_COVER.timer);PT_COVER.timer=setTimeout(loadPatrolCoverage,120)}}
}

/* Registry: the light list ships with the page (data/lights.json, converted from getPoint.json).
   The shared "lights" collection only holds what changes in the field — status, last inspection —
   keyed by the same id, plus any light registered by hand. Field values win over the registry. */
let BASE=[],OV={},RAW_OV={},LIGHT_FIELDS=[],LIDX=null,ALL_LIGHTS=[],ALL_FROM=null,LIGHTS_REV=0;
/* A light in service: not 철거, not a field registration that was 반려 (rejected), and not one merged into an existing
   registry light (대장반영 + linkedId — its history lives on, but the registry light is the facility). */
const inService=l=>!l.removed&&l.reg!=="반려"&&!(l.reg==="대장반영"&&l.linkedId);
/* (S.allLights||S.lights): every light including 철거 ones (for id lookups, plates, history). If S.lights was replaced directly
   (tests, imports) the hidden list no longer matches it, so S.lights itself is the whole list. */
Object.defineProperty(S,"allLights",{get:()=>ALL_FROM===S.lights?ALL_LIGHTS:S.lights,enumerable:false});
const addrOf=o=>[o.addr||o.jibun||"",o.pole,o.sw?`점멸 ${o.sw}`:"",o.removed?"철거":"",o.noPlate?"표찰 없음":"",o.dongGuess?"동은 위치로 추정":"",o.posApprox?"위치는 분전함 기준(추정)":""].filter(Boolean).join(" · ");
async function loadRegistry(){
  try{
    const j=await (await fetch("data/lights.json",{cache:"no-cache"})).json();S.regMeta={source:j.source||"",generatedAt:j.generatedAt||"",count:j.count||j.rows.length};
    BASE=j.rows.map(row=>{const o={};j.cols.forEach((c,i)=>{if(row[i]!=null)o[c]=row[i]});o.status="정상";o.lastInspected=null;o.address=addrOf(o);return o});
  }catch(e){S.regErr=true}
  mergeLights();
}
function mergeLights(){
  const seen=new Set();
  const out=BASE.map(b=>{seen.add(b.id);const o=OV[b.id];if(!o)return b;const m={...b,...o,id:b.id};if(["pole","sw","removed","noPlate","posApprox","addr","jibun","dongGuess"].some(k=>k in o))m.address=addrOf(m);return m});
  for(const [id,o] of Object.entries(OV))if(!seen.has(id)&&o.code)out.push({...o,id,...(!o.address&&(o.addr||o.jibun||o.pole||o.posApprox)?{address:addrOf(o)}:{})}); // lights added by a registry update carry registry columns, not a typed address
  ALL_LIGHTS=out.filter(l=>!l._deleted);S.lights=ALL_LIGHTS.filter(inService);LIGHTS_REV++;ALL_FROM=S.lights; /* 철거 표시된 등은 목록·검색·지도·통계에서 숨기고, 이력·표찰 조회는 (S.allLights||S.lights)로 찾는다 */LIDX=null;LG=null;
  if(typeof invalidateLightingReview==="function")invalidateLightingReview("시설 대장 정보가 바뀌었어요.");
}
function onLights(snap){RAW_OV={};snap.docs.forEach(d=>{RAW_OV[d.id]=d.data()});OV=DGData.mergeLightFields(RAW_OV,LIGHT_FIELDS);mergeLights()}
function onLightFields(snap){LIGHT_FIELDS=snap.docs.map(d=>({id:d.id,...d.data()}));OV=DGData.mergeLightFields(RAW_OV,LIGHT_FIELDS);mergeLights();render()}
async function lightState(id,server=false){
  if(!FB&&db.mode!=="local")return byId(id)||{};
  const snap=await db.doc("lights/"+id).get(server?{source:"server"}:undefined);return snap&&snap.exists!==false&&typeof snap.data==="function"?snap.data()||{}:{};
}
// Each artifact patch is an immutable operation, because get + set cannot safely create
// a missing override concurrently. All clients reduce operations in a stable order.
/* Change history of a light: appended, never rewritten from a local copy. With Firebase the entry is added with
   arrayUnion, so two people editing at once both keep their entries; elsewhere the list keeps the last 200. */
function withEdit(l,entry){return FB&&window.firebase&&firebase.firestore&&firebase.firestore.FieldValue?firebase.firestore.FieldValue.arrayUnion(entry):[...((l&&l.edits)||[]).slice(-199),entry]}
async function patchLight(id,patch,operationId){
  const changes={...patch};delete changes.id;if(!Object.keys(changes).length)return;
  if(FB)return db.doc("lights/"+id).set(changes,{mergeFields:Object.keys(changes)});
  if(db.mode==="local"||S.me==="local")return db.doc("lights/"+id).update(changes);
  const op=operationId||DGData.newId("light");
  return db.doc("lightFields/"+op).set({lightId:id,changes,at:changes.updatedAt||Date.now(),by:S.me||null});
}
async function deleteLight(id){
  if(!FB&&db.mode!=="local"&&S.me!=="local"){
    // Keep a deletion tombstone: a delayed old patch must never resurrect this entry.
    await patchLight(id,{_deleted:true,updatedAt:Date.now()});
  }
  await db.doc("lights/"+id).delete();
}

/* ---------- Firebase mode (GitHub Pages + firebase-config.js): Google sign-in, Firestore with the same collection
   layout, roles enforced by firestore.rules, offline writes queued by the SDK ---------- */
let FB=null;
async function fbBoot(cfg){
  const V="10.12.2";for(const m of ["app","auth","firestore"])await loadScript(`https://www.gstatic.com/firebasejs/${V}/firebase-${m}-compat.js`);
  if(!firebase.apps.length)firebase.initializeApp(cfg);
  if(cfg.appCheckSiteKey&&!window.DG_APP_CHECK_ACTIVE){await loadScript(`https://www.gstatic.com/firebasejs/${V}/firebase-app-check-compat.js`);firebase.appCheck().activate(cfg.appCheckSiteKey,true);window.DG_APP_CHECK_ACTIVE=true;}
  const fs=firebase.firestore();if(window.DG_DEVICE_TRUSTED){try{await fs.enablePersistence({synchronizeTabs:true})}catch(e){window.DG_DEVICE_TRUSTED=false;toast("오프라인 보관을 시작하지 못했어요. 공유 PC 방식으로 계속합니다.")}}
  const auth=firebase.auth();await auth.setPersistence(window.DG_DEVICE_TRUSTED?"local":"session");
  const session=FB={auth,fs},subscriptions=[];
  let actor=null,started=false,locked=false,staffRole=null,stopAuth;
  const current=()=>!locked&&FB===session&&(auth.currentUser?.uid||null)===actor;
  const lock=()=>{
    if(locked||FB!==session)return;
    locked=true;
    stopAuth?.();
    for(const stop of subscriptions)stop?.();
    Object.assign(S,{me:null,canWrite:false,live:false,rolesSeen:true,fbError:true,fbAccessChanged:true,
      lights:[],insp:[],reports:[],patrols:[],roles:[],names:{}});
    db=null;user=null;
    if(typeof clearFirebaseView==="function")clearFirebaseView();
    setSync(false,"접근 권한 변경");render();
  };
  await new Promise(ready=>{
    stopAuth=auth.onAuthStateChanged(()=>{
      if(!started)ready();
      else if(!current())lock();
    });
  });
  try{await auth.getRedirectResult()}catch(e){}
  const u=auth.currentUser;
  actor=u?.uid||null;started=true;
  if(!u){S.me=null;S.fbSignedOut=true;setSync(false,"로그인 필요");render();return}
  S.me=u.uid;S.fbSignedOut=false;
  // This optional profile write may wait for the server while offline. Start cached reads immediately.
  fs.collection("users").doc(u.uid).set({name:u.displayName||u.email||"직원",email:u.email||"",photo:u.photoURL||"",at:Date.now()},{merge:true}).catch(()=>{});
  db=fs;
  user={id:async()=>u.uid,can:async()=>true,profiles:async ids=>{const out={};await Promise.all(ids.map(async id=>{try{const d=await fs.collection("users").doc(id).get();if(d.exists)out[id]={name:d.data().name}}catch(e){}}));return out}};
  dl={save:async({filename,data})=>{const a=document.createElement("a");a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:"text/csv"}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2e3)}};
  const sub=(q,key,map)=>subscriptions.push(q.onSnapshot({includeMetadataChanges:true},snap=>{
    if(!current())return;
    if(key==="roles"){
      const roles=snap.docs.map(d=>({id:d.id,...d.data()}));
      const role=roles.find(r=>r.id===actor)?.role;
      const nextRole=role==="admin"||role==="inspector"?role:null;
      if(staffRole&&staffRole!==nextRole){
        if(!snap.metadata.fromCache)lock();
        return;
      }
      staffRole=nextRole;
      if(!(snap.metadata.fromCache&&snap.empty))S.rolesSeen=true;
      S.roles=roles;
    }else if(key==="lights")onLights(snap);
    else S[key]=snap.docs.map(d=>({id:d.id,...d.data()}));
    if(map)map();
    dataChanged(key);S.live=true;setSync(!snap.metadata.fromCache,snap.metadata.fromCache?"오프라인":"실시간");render();resolveNames();
  },err=>{
    if(!current())return;
    if(err?.code==="permission-denied"&&staffRole){lock();return}
    if(key==="roles"&&!S.rolesSeen){S.rolesSeen=true;render()}
    setSync(false,err?.code==="permission-denied"?"권한 없음":"연결 끊김");
  }));
  sub(fs.collection("lights"),"lights");
  sub(fs.collection("inspections").orderBy("date","desc").limit(40),"insp");
  sub(fs.collection("reports").orderBy("createdAt","desc"),"reports");
  sub(fs.collection("patrols").orderBy("start","desc").limit(30),"patrols",ptIndex);
  sub(fs.collection("roles"),"roles");
  // Until the role list answers, the screen says it is checking instead of flashing the "직원 승인 전" page.
  if(typeof setTimeout==="function")setTimeout(()=>{if(current()&&!S.rolesSeen){S.rolesSeen=true;render()}},8000);
}
async function fbSignIn(){const prov=new firebase.auth.GoogleAuthProvider();try{await FB.auth.signInWithPopup(prov);location.reload()}catch(e){if(e&&/popup/.test(e.code||"")){await FB.auth.signInWithRedirect(prov)}else toast("로그인하지 못했어요: "+(e&&e.code||""))}}
async function fbSignOut(){
  let pending=false;try{pending=await DGSecurity.hasPendingWork()}catch(e){if(!await dgConfirm("초안과 전송 대기를 확인하지 못했어요. 저장하지 않은 내용이 사라질 수 있습니다.",{title:"그래도 로그아웃할까요?",ok:"로그아웃",cancel:"머무르기",danger:true}))return}
  if(pending&&!await dgConfirm(`미전송 작업 또는 작성 중인 초안이 있어요. ${window.DG_DEVICE_TRUSTED?"같은 계정으로 다시 로그인해 복구할 수 있습니다.":"공유 기기의 임시 내용은 로그아웃하면 사라질 수 있어요."}`,{title:"로그아웃할까요?",ok:"로그아웃",cancel:"머무르기",danger:!window.DG_DEVICE_TRUSTED}))return;
  try{await FB.auth.signOut()}catch(e){toast("로그아웃하지 못했어요. 다시 시도해 주세요.");return}
  if(!window.DG_DEVICE_TRUSTED){try{await FB.fs.terminate();await FB.fs.clearPersistence()}catch(e){await dgAlert("임시 자료 정리에 실패했어요. 다른 앱 탭을 닫고 브라우저 사이트 데이터를 지워 주세요.",{title:"정리 실패"})}}
  location.reload();
}
/* Someone without a staff role — not signed in, or signed in but not approved — gets what a resident can do: report a
   fault (no login) and, when the server lookup is on, check a report's progress. Staff records stay behind the login
   and the server rules; nothing here reads them. */
function residentPanel(){
  const c=window.REPORT_CONFIG||{},official=c.backend==="official",status=official?c.officialStatusUrl==="https://gjd.roadlighting.kr/slamp/repair/status":c.backend==="gateway"&&/^https:\/\//.test(c.statusUrl||"");
  return `<div class="panel resident" style="margin-top:12px"><h3>주민이세요?</h3><p class="muted">${official?"가로등 고장 신고는 운영서비스에서 마쳐 주세요. 아래 안내 화면과 기둥의 QR에서 운영서비스로 이동할 수 있어요.":"가로등이 꺼졌거나 고장 났으면 로그인 없이 바로 신고할 수 있어요. 기둥의 QR을 찍어도 같은 신고 화면이 열려요."}</p>
    <a class="btn ghost block linkbtn-block" href="${esc(REPORT_URL)}">가로등 고장 신고하기</a>${status?`<a class="btn ghost block linkbtn-block" href="${esc(REPORT_URL)}?status=1">내 신고 처리 상태 보기</a>`:""}
    <p class="muted" style="font-size:12px;margin:8px 0 0">${official?"이 앱에서는 신고를 접수하지 않아요. 사진·연락처 입력과 처리상태 확인은 운영서비스에서 진행해 주세요.":"신고 내용과 연락처는 담당 부서만 봐요. 점검 기록은 직원으로 로그인해야 보여요."}</p></div>`;
}
function vSignIn(){return `<div class="panel" style="margin-top:12px"><h3>직원 로그인</h3><p class="muted">구청 Google 계정으로 로그인하면 점검·순찰 기록이 공유 저장소에 저장돼요. 역할(관리자·점검자)은 관리자가 지정해요.</p><p class="notice slim">${window.DG_DEVICE_TRUSTED?"전용 기기 · 이 기기에 초안과 전송 대기 기록을 보관해요.":"공유 기기 · 초안과 전송 대기 기록은 이 창에만 있어요. 전송을 확인한 뒤 창을 닫으세요."}</p><button class="btn sodium block" id="fbSignIn">Google로 로그인</button></div>${residentPanel()}${DGSecurity.devicePanel()}`}
function vConnectionError(){if(S.fbAccessChanged)return `<div class="panel" style="margin-top:12px"><h3>계정이나 접근 권한이 바뀌었어요</h3><p class="muted">현재 계정의 권한으로 작업하려면 앱을 다시 열어 주세요.</p><button class="btn sodium block" id="fbRetry">다시 열기</button></div>`;return `<div class="panel" style="margin-top:12px"><h3>공유 저장소에 연결하지 못했어요</h3><p class="muted">인터넷 연결을 확인한 뒤 다시 열어 주세요. 문제가 계속되면 관리자에게 연결 설정을 확인해 달라고 하세요.</p><button class="btn sodium block" id="fbRetry">다시 연결</button></div>`}
async function boot(){
  await loadRegistry();
  if((!window.claude||!window.claude.use)&&window.FIREBASE_CONFIG!=null){
    const cfg=window.FIREBASE_CONFIG;setSync(false,"연결 중");
    try{if(typeof cfg.projectId!=="string"||!cfg.projectId.trim()||typeof cfg.apiKey!=="string"||!cfg.apiKey.trim())throw new Error("Firebase configuration is incomplete");await fbBoot(cfg)}catch(e){db=null;user=null;S.canWrite=false;S.fbError=true;setSync(false,"연결 실패");render()}return;
  }
  if(!window.claude||!window.claude.use){
    db=localDb();S.me="local";setSync(false,"이 기기에만 저장");
    const o=$("#sync");o.title="공유 서버 없이 이 브라우저에만 저장되는 체험 모드예요.";
    try{await db.seed()}catch(e){toast("체험 데이터를 저장하지 못했어요. 기기 저장 공간을 확인하세요.")}
    const sub=(q,key,map)=>q.onSnapshot(snap=>{if(key==="lights")onLights(snap);else S[key]=snap.docs.map(d=>({id:d.id,...d.data()}));if(map)map();dataChanged(key);S.live=true;render()});
    sub(db.collection("lights"),"lights");
    sub(db.collection("inspections").orderBy("date","desc").limit(40),"insp");
    sub(db.collection("reports").orderBy("createdAt","desc"),"reports");
    sub(db.collection("patrols").orderBy("start","desc").limit(30),"patrols",ptIndex);
    sub(db.collection("roles"),"roles");
    try{S.demoRole=localStorage.getItem("dg-role")||null}catch(e){}
    dl={save:async({filename,data})=>{const a=document.createElement("a");a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:"text/csv"}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2e3)}};
    return;
  }
  try{
    [db,user]=await Promise.all([claude.use("db"),claude.use("user")]);
    claude.use("downloads").then(d=>{dl=d;if(S.tab==="admin")render()});
  }catch(e){}
  if(!db){setSync(false,"저장 불가");render();return}
  if(user){
    try{S.me=await user.id()}catch(e){}
    try{const c=await user.can("data.write");if(c===false)S.canWrite=false}catch(e){}
  }
  const sub=(q,key,map)=>q.onSnapshot(snap=>{if(key==="lights")onLights(snap);else S[key]=snap.docs.map(d=>({id:d.id,...d.data()}));if(map)map();dataChanged(key);S.live=true;setSync(true,"실시간");render();resolveNames()},err=>{setSync(false,"연결 끊김")});
  sub(db.collection("lights"),"lights");
  sub(db.collection("inspections").orderBy("date","desc").limit(40),"insp");
  sub(db.collection("reports").orderBy("createdAt","desc"),"reports");
  sub(db.collection("patrols").orderBy("start","desc").limit(30),"patrols",ptIndex);
  sub(db.collection("roles"),"roles");
  db.collection("lightFields").onSnapshot(onLightFields,()=>setSync(false,"연결 끊김"));
}
function setSync(on,txt){
  const s=$("#sync");s.classList.toggle("on",on);s.dataset.connection=txt;
  refreshPendingStatus();
}
function refreshPendingStatus(){
  const jobs=S.me&&S.canWrite&&can("inspect")&&!S.fbSignedOut&&!S.fbError?(window.DGOperations?.state.jobs||[]).filter(j=>j.state!=="synced"):[];
  const s=$("#sync"),count=jobs.length;
  if(s){
    const txt=s.dataset.connection||"연결 중",short={"실시간":"","이 기기에만 저장":"체험","연결 끊김":"오프라인"};
    const status=jobs.some(j=>j.state==="conflict")?"충돌":jobs.some(j=>j.state==="failed")?"실패":jobs.every(j=>j.state==="sending")?"전송 중":"미전송";
    const label=count?status+" "+count:(short[txt]??txt);
    s.querySelector("span").textContent=label;
    s.classList.toggle("dot",!label);s.classList.toggle("has-pending",!!count);
    s.classList.toggle("needs-check",!!count&&["실패","충돌"].includes(status));
    s.title=txt+(count?" · "+count+"건 전송 미완료"+(status==="충돌"||status==="실패"?" · "+status+" 확인 필요":""):"");
    s.setAttribute("aria-label","동기화: "+s.title+" · 저장 대기함 열기");
  }
  const panel=$("#inspectionPending");
  if(!panel)return;
  const job=jobs.find(j=>j.kind==="inspection"&&j.id===draft?.__saveJob?.id);
  panel.hidden=!job;
  const save=$("#saveInsp");
  if(save&&!save.disabled)save.textContent=job?"이전 점검 전송 재시도":"점검 결과 저장";
  if(!job)return;
  const label={queued:"전송 대기",sending:"전송 확인 중",failed:"전송 실패",conflict:"변경 충돌"}[job.state]||"미전송";
  const text=(window.DGOffline?.durable?"기기 보관":"이 창에만 보관")+" · "+label+" 1건";
  const summary=panel.querySelector("span");
  if(summary.textContent!==text)summary.textContent=text;
}
/* PWA: service worker on real hosting (GitHub Pages); the artifact viewer runs in a frame without one */
const PWA={prompt:null,canInstall:false,iosHint:false,waiting:null,standalone:matchMedia("(display-mode: standalone)").matches||navigator.standalone===true};
(function(){
  let dismissed=0;try{dismissed=+localStorage.getItem("dg-pwa-dismiss")||0}catch(e){}
  const recently=Date.now()-dismissed<14*86400000;
  window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();PWA.prompt=e;if(!recently&&!PWA.standalone){PWA.canInstall=true;render()}});
  window.addEventListener("appinstalled",()=>{PWA.canInstall=false;PWA.prompt=null;toast("홈 화면에 설치했어요.");render()});
  const ios=DEV.ios&&!window.MSStream; // includes iPadOS, which reports itself as a Mac
  if(ios&&!PWA.standalone&&!recently&&!(window.claude&&window.claude.use))PWA.iosHint=true;
  if("serviceWorker" in navigator&&!(window.claude&&window.claude.use)&&(location.protocol==="https:"||location.hostname==="localhost")){
    DongguPWA.start({hasPendingWork:hasPendingFieldWork,notice:toast,prepareUpdate:()=>updateCheck(),canReload:async()=>!(await updateItems()).lose.length,onChange:()=>{try{render();verRefresh()}catch(e){}},prepareOcr:async()=>{try{await fetch("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js",{cache:"reload"})}catch(e){}await getOcr(null,"eng",{refresh:true});await getOcr(null,"kor+eng",{refresh:true})}});
  }
  // shortcuts from the home-screen icon
  const go=new URLSearchParams(location.search).get("go");if(go)window.addEventListener("load",()=>setTimeout(()=>{if(go==="scan")openScanner("inspect");else if(go==="patrol"&&can("inspect")){if(DEV.field)openPatrol();else{openAdminSection("patrol");toast("야간 순찰은 GPS가 있는 휴대폰에서 시작해요. PC에서는 순찰 기록을 볼 수 있어요.")}}},900));
})();
function hasUnsavedFieldData(){const fdOpen=Object.keys(FD.state).some(k=>navTop()&&navTop().key===k&&fdDirty(k)&&!(DGOffline.ready&&DGOffline.durable&&FD.state[k].persisted));return !!(fdOpen||draftDirty(draft)||Object.values(DRAFTS).some(draftDirty)||pt.on||pt.marks.length||pt.spots.length||pt.track.length||photoEditor||scan.busy||window.DG_HAS_UNSAVED_WORK_SYNC?.()||["#rNum","#rDesc","#ibNum","#ibDesc"].some(s=>$(s)?.value?.trim()))}
async function hasPendingFieldWork(){if(hasUnsavedFieldData()||DongguUI.hasModal())return true;const external=await window.DG_HAS_UNSAVED_WORK?.();return !!external||hasUnsavedFieldData()||DongguUI.hasModal()}
window.addEventListener("beforeunload",e=>{if(hasUnsavedFieldData()){e.preventDefault();e.returnValue=""}});
/* theme: auto → dark → light; night crews want dark whatever the phone says */
const THEME_ICON={auto:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',dark:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',light:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M1 12h2M21 12h2"/></svg>'};
function applyTheme(t){if(t==="auto")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t;
  // the phone status bar follows the chosen theme, not only the system one
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>{if(m.dataset.media==null)m.dataset.media=m.getAttribute("media")||"";if(t==="auto")m.setAttribute("media",m.dataset.media);else m.setAttribute("media",m.dataset.media.includes(t)?"all":"not all")});const b=$("#themeBtn");if(b){b.innerHTML=THEME_ICON[t];b.title=`화면: ${t==="auto"?"자동":t==="dark"?"야간":"주간"}`}}
(function(){let t="auto";try{t=localStorage.getItem("dg-theme")||"auto"}catch(e){}applyTheme(t)})();
async function resolveNames(){
  const requester=user;
  if(!requester)return;
  const ids=[...new Set([...S.insp.map(i=>i.inspector),...(S.allLights||S.lights).flatMap(l=>[l.foundBy,...(l.edits||[]).map(e=>e.by)]),...S.patrols.map(p=>p.by),...S.roles.map(r=>r.id),...S.reports.map(r=>r.reporterId)].filter(Boolean))].filter(id=>!(id in S.names));
  if(!ids.length)return;
  try{const ps=await requester.profiles(ids);if(user!==requester)return;ids.forEach(id=>S.names[id]=(ps[id]&&ps[id].name)||"점검자");render()}catch(e){}
}
/* ---------- roles: admin / inspector / resident. Enforced in the UI; the shared DB itself only knows "can write".
   Until someone claims the admin role, every participant keeps full access (as before). ---------- */
const ROLE_LABEL={admin:"관리자",inspector:"점검자",resident:"주민(열람 불가)"};
function rolesReady(){return S.roles.some(r=>r.role==="admin")}
function myRole(){if(S.me==="local")return S.demoRole||"admin";if(!rolesReady())return FB?"resident":"admin";const r=S.roles.find(r=>r.id===S.me);return r?r.role:"resident"}
function can(p){if(S.fbError)return false;const r=myRole();if(p==="admin")return r==="admin";if(p==="inspect")return r==="admin"||r==="inspector";return true}
/* 역할별로 할 수 있는 일. firestore.rules·need() 호출과 같은 기준으로 적는다(화면 설명용; 실제 제한은 can()과 서버 규칙). */
const ROLE_CAPS=[
  {g:"보기",t:"등 목록·지도·현황·보고서 보기",r:["admin","inspector"]},
  {g:"보기",t:"밝기 예측·보완 검토 보기",r:["admin","inspector"]},
  {g:"현장",t:"점검 기록 남기기(결과·사진·메모)",r:["admin","inspector"]},
  {g:"현장",t:"야간 순찰 기록",r:["admin","inspector"]},
  {g:"현장",t:"대장에 없는 등 현장 등록 · 표찰 번호 기록",r:["admin","inspector"]},
  {g:"현장",t:"위치 보정 제안 · 대표 사진 지정",r:["admin","inspector"]},
  {g:"현장",t:"전화·문자 신고 받아 적기 · QR 신고 가져오기",r:["admin","inspector"]},
  {g:"현장",t:"맡은 보수 작업 진행 기록",r:["admin","inspector"]},
  {g:"관리",t:"점검 결과 검수 · 재점검 요청",r:["admin"]},
  {g:"관리",t:"등 정보 수정 · 철거 표시 · 위치 보정 반영",r:["admin"]},
  {g:"관리",t:"미등록 등 대장 반영 · 반려",r:["admin"]},
  {g:"관리",t:"신고 처리 상태 바꾸기(접수→처리중→완료) · 등 연결",r:["admin"]},
  {g:"관리",t:"보수 작업 지시·배정 · 자재 관리",r:["admin"]},
  {g:"관리",t:"대장 교체 · QR 라벨 · 백업·복원",r:["admin"]},
  {g:"관리",t:"사용자 역할·담당 동 지정 · 접근 신청 승인",r:["admin"]},
  {g:"주민",t:"신고 페이지에서 고장 신고(QR·주소)",r:["admin","inspector","resident"]},
  {g:"주민",t:"접수번호와 확인 코드로 처리 상태 확인",r:["admin","inspector","resident"]}];
const ROLE_ORDER=["admin","inspector","resident"],ROLE_SHORT={admin:"관리자",inspector:"점검자",resident:"주민"};
function roleTable(mine){
  const head=ROLE_ORDER.map(r=>`<th scope="col"${r===mine?' class="mine"':""}>${ROLE_SHORT[r]}${r===mine?"<small>나</small>":""}</th>`).join("");
  let g="";const rows=ROLE_CAPS.map(c=>{const gh=c.g!==g?`<tr class="grp"><th colspan="4" scope="rowgroup">${esc(c.g)}</th></tr>`:"";g=c.g;
    return gh+`<tr><th scope="row">${esc(c.t)}</th>${ROLE_ORDER.map(r=>`<td${r===mine?' class="mine"':""}>${c.r.includes(r)?'<span class="ok" aria-label="가능">✓</span>':'<span class="no" aria-label="불가">–</span>'}</td>`).join("")}</tr>`}).join("");
  return `<div class="role-table-wrap"><table class="role-table"><thead><tr><th scope="col">할 수 있는 일</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
function myRoleLine(){const r=myRole(),ds=myDongs();if(S.fbError)return "";
  return `<p class="muted myrole">내 역할: <b>${esc(ROLE_SHORT[r]||r)}</b>${r!=="resident"?` · 담당 ${ds.length?esc(ds.join("·")):"전체"}`:""} <button type="button" class="linkbtn" data-myrole>할 수 있는 일</button></p>`}
function openMyRole(){
  const r=myRole(),ds=myDongs(),admins=S.roles.filter(x=>x.role==="admin").map(x=>S.names[x.id]||x.name).filter(Boolean);
  navRoute("myrole",()=>openMyRole());
  openSheet(`<div class="sheet-head"><div><h3>내 권한</h3><div class="muted">${esc(ROLE_LABEL[r]||r)}${S.me==="local"?" · 체험 모드":""}</div></div><button class="x" aria-label="닫기" data-close>×</button></div>
    <div class="panel"><p style="margin:0">${r==="admin"?"모든 기능을 쓸 수 있어요. 역할과 담당 동은 관리 현황 › 사용자·권한에서 바꿔요.":r==="inspector"?"현장 점검·순찰·등록·신고 접수를 할 수 있어요. 검수·정보 수정·신고 상태 변경·사용자 관리는 관리자만 할 수 있어요.":"직원 앱의 기록은 볼 수 없어요. 고장 신고와 처리 상태 확인은 신고 페이지에서 할 수 있어요."}</p>
    ${r!=="resident"?`<p class="muted" style="margin:8px 0 0">담당 동: ${ds.length?esc(ds.join(" · ")):"지정 안 됨(전체)"} — 담당 동은 현장 점검 목록을 좁혀 줄 뿐, 다른 동의 점검을 막지는 않아요.</p>`:""}
    ${r!=="admin"?`<p class="muted" style="margin:8px 0 0">권한이 더 필요하면 관리자${admins.length?`(${esc(admins.slice(0,3).join(", "))})`:""}에게 요청하세요.</p>`:""}</div>
    ${roleTable(r)}<p class="muted" style="font-size:12px">${FB?"이 제한은 서버 규칙으로도 지켜져요.":"이 공유 환경에서는 화면에서 구분해요."}</p>`);
}
function need(p){if(can(p))return true;const r=myRole();toast((p==="admin"?"관리자만 할 수 있어요.":"점검자 이상만 할 수 있어요.")+` 내 역할: ${ROLE_SHORT[r]||r} — 관리 현황의 '할 수 있는 일'에서 확인해요.`);return false}
function myDongs(){const r=S.roles.find(x=>x.id===S.me);return (r&&Array.isArray(r.dongs)?r.dongs:[])}
function inMyDongs(l){const ds=myDongs();if(!ds.length)return true;const a=adongOf(l);return ds.some(d=>a===d||(a.endsWith("(1·2)")&&adongGroup(a)===adongGroup(d)))}
function roleDongChips(r){const ds=Array.isArray(r.dongs)?r.dongs:[];return `<div class="chips" style="margin-top:6px;gap:5px">${ADONGS.map(a=>`<button type="button" class="chip-t" data-rdtoggle="${esc(r.id)}" data-v="${a}" aria-pressed="${ds.includes(a)}">${a}</button>`).join("")}<button type="button" class="chip-t" data-rdtoggle="${esc(r.id)}" data-v="*" aria-pressed="false">전체 해제</button></div>`}
async function setRoleDongs(id,dongs){await write(()=>db.doc("roles/"+id).update({dongs,at:Date.now(),by:S.me||null}),"")}
function roleSection(){
  const me=S.me;const rows=S.roles.slice().sort((a,b)=>(a.role==="admin"?0:a.role==="inspector"?1:2)-(b.role==="admin"?0:b.role==="inspector"?1:2));
  const known=new Set(rows.map(r=>r.id));
  const seen=new Map();const touch=(id,what)=>{if(id&&!known.has(id)&&!seen.has(id))seen.set(id,what)};
  S.insp.forEach(i=>touch(i.inspector,"점검 기록"));S.patrols.forEach(p=>touch(p.by,"순찰"));(S.allLights||S.lights).forEach(l=>{touch(l.foundBy,"현장 등록");(l.edits||[]).forEach(e=>touch(e.by,"정보 수정"))});S.reports.forEach(r=>touch(r.reporterId,"신고"));
  const nm=id=>esc(S.names[id]||(rows.find(r=>r.id===id)||{}).name||id.slice(0,10)+"…");
  const sel=(id,cur)=>`<select data-rolesel="${esc(id)}" aria-label="역할">${Object.entries(ROLE_LABEL).map(([k,v])=>`<option value="${k}" ${cur===k?"selected":""}>${v}</option>`).join("")}</select>`;
  const admins=rows.filter(r=>r.role==="admin").length;
  return `<details class="help" style="margin-bottom:10px"><summary>역할별로 할 수 있는 일</summary>${roleTable(myRole())}<p class="muted" style="font-size:12px;margin:0">주민 역할은 직원 앱 기록을 볼 수 없어요. 신고는 QR 신고 페이지로 받아요.</p></details><div class="panel roles">${rows.map(r=>`<div class="row" style="flex-direction:column;align-items:stretch"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${nm(r.id)}</b>${r.id===me?`<span class="muted">(나)</span>`:""}<span style="margin-left:auto"></span>${sel(r.id,r.role)}<button class="btn ghost sm" data-roledel="${esc(r.id)}" ${r.role==="admin"&&admins<=1?"disabled title=\"마지막 관리자는 뺄 수 없어요\"":""}>빼기</button></div>
    ${r.role!=="resident"?`<div style="display:flex;gap:8px;align-items:center;margin-top:4px"><span class="muted" style="font-size:12px">담당 ${Array.isArray(r.dongs)&&r.dongs.length?esc(r.dongs.join(" · ")):"전체(미지정)"}</span><button type="button" class="btn ghost sm" data-roledong="${esc(r.id)}" style="margin-left:auto">${S.roleDongEdit===r.id?"닫기":"담당 동"}</button></div>${S.roleDongEdit===r.id?roleDongChips(r):""}`:""}</div>`).join("")}</div>
  ${seen.size?`<h3 style="margin-top:14px">최근 활동했지만 역할이 없는 사용자 <span class="muted">${seen.size}</span></h3><p class="muted" style="margin:-4px 0 8px">역할이 없으면 아무것도 쓸 수 없어요. 점검자로 올리고 "담당 동"을 지정하면 그 점검자의 현장 점검 목록이 담당 행정동으로 좁혀져요.</p><div class="panel roles">${[...seen].map(([id,what])=>`<div class="row"><b>${nm(id)}</b><span class="muted">${what}</span><span style="margin-left:auto"></span>${sel(id,"resident")}</div>`).join("")}</div>`:""}
  <p class="muted" style="margin:10px 0 0">내 사용자 ID: <code>${esc(me||"")}</code> · ${FB?"새 직원은 로그인 화면에서 접근 신청을 남길 수 있어요. 아래 신청 목록을 확인해 승인하세요.":'새 사용자는 공유 설정에서 "참여자"로 초대해야 저장이 돼요.'}</p>
  ${FB?`<p class="muted" style="margin:8px 0 0">Firebase 모드 · 역할은 서버 규칙(firestore.rules)으로 강제돼요. 로그인 계정: ${esc((FB.auth.currentUser||{}).email||"")} <button class="btn ghost sm" id="fbSignOut">로그아웃</button></p>`:""}
  <div class="split"><input class="f-in" id="roleAddId" placeholder="사용자 ID 직접 입력" style="flex:1;min-width:160px"><select class="f-in" id="roleAddRole" style="flex:0 0 auto">${Object.entries(ROLE_LABEL).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select><button class="btn ghost sm" id="roleAdd">추가</button></div>
  ${FB?DGSecurity.accessPanel():""}
  ${!FB&&S.me!=="local"?`<details class="help" style="margin-top:8px"><summary>공유 권한 안내</summary><p style="margin:6px 0 0">이 공유 환경의 역할은 화면에서 구분돼요. 공유 데이터베이스 자체는 "참여자는 쓰기 가능"만 알기 때문에, 참여자가 화면을 우회해 기록을 바꿀 수 있어요. 신뢰하는 사람만 참여자로 초대하세요.</p></details>`:""}`;
}
async function setRole(id,role){
  const cur=S.roles.find(r=>r.id===id);
  if(cur&&cur.role==="admin"&&role!=="admin"&&S.roles.filter(r=>r.role==="admin").length<=1){toast("마지막 관리자는 바꿀 수 없어요. 다른 관리자를 먼저 지정하세요.");return}
  let name=S.names[id]||(cur&&cur.name)||"";if(!name&&user){try{const ps=await user.profiles([id]);name=(ps[id]&&ps[id].name)||""}catch(e){}}
  await write(()=>(cur?db.doc("roles/"+id).update({role,name,at:Date.now(),by:S.me||null}):db.doc("roles/"+id).set({role,name,dongs:[],at:Date.now(),by:S.me||null})),`${name||id.slice(0,8)} → ${ROLE_LABEL[role]}`);
}
async function write(fn,okMsg){
  if(!db){toast("이 화면에서는 저장할 수 없어요.");return false}
  try{await fn();if(okMsg)toast(okMsg);return true}
  catch(e){
    if(e&&e.code==="permission-denied"){toast("권한이 없어요. 관리자에게 역할을 요청하세요.")}
    else if(e&&e.code==="invalid_argument"){S.canWrite=false;toast("저장 권한이 없어요. 공유 설정에서 참여자 이상 권한이 필요해요.")}
    else if(e&&(e.code==="quota_exceeded"||e.name==="QuotaExceededError"||e.code==="resource-exhausted"))toast("저장 공간이 가득 찼어요. 작성 내용은 유지돼요. 공간을 확보하고 다시 저장하세요.");
    else toast("저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
    render();return false;
  }
}
// Downscale a photo. Returns a JPEG data URL; compressBlob returns a Blob too (no data: fetch needed).
async function decodeFile(file){
  if(window.createImageBitmap){try{return await createImageBitmap(file,{imageOrientation:"from-image"})}catch(e){}}
  return new Promise((res,rej)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{URL.revokeObjectURL(url);res(img)};img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("decode"))};img.src=url});
}
async function compressBlob(file,max=640,q=.6){
  const img=await decodeFile(file);
  const w=img.width||img.naturalWidth,hh=img.height||img.naturalHeight;
  const r=Math.min(1,max/Math.max(w,hh));const c=document.createElement("canvas");c.width=Math.round(w*r);c.height=Math.round(hh*r);
  c.getContext("2d").drawImage(img,0,0,c.width,c.height);if(img.close)img.close();
  const url=c.toDataURL("image/jpeg",q);
  const blob=await new Promise(res=>c.toBlob(b=>res(b),"image/jpeg",q));
  return{url,blob:blob||null,canvas:c};
}
async function compress(file){return (await compressBlob(file)).url}

/* ---------- render ---------- */
/* Patrol follows the car by GPS: on a PC (Wi-Fi/IP location, no GPS) say so before starting rather than wait forever. */
async function patrolHere(){return DEV.field||dgConfirm("야간 순찰은 차량에서 GPS로 지나가는 등을 따라가요. 이 PC는 위치가 추정치라 지나간 등을 알 수 없어요.",{title:"휴대폰에서 시작하세요",ok:"그래도 열기",cancel:"닫기"})}
async function devModeChoose(){
  const L=DongguDevice.label;
  const v=await DGDialog.choose(`지금은 ${L(DEV.kind)} 화면이에요${DEV.mode==="auto"?" (자동)":""}. 이 기기는 ${L(DEV.auto)}(으)로 판단돼요.`,{title:"화면 방식",value:DEV.mode,options:[
    {value:"auto",label:"자동",hint:`기기에 맞춰요 — 지금은 ${L(DEV.auto)}`},
    {value:"desktop",label:"PC 화면",hint:"관리 업무 중심 · 현장 도구는 PC용 대체 기능으로"},
    {value:"phone",label:"휴대폰 화면",hint:"현장 도구 중심 · 순찰·주변 찾기·카메라 스캔"}]});
  if(v==null||v===DEV.mode)return;const before=DEV.kind;DongguDevice.set(v);toast(`${L(DEV.kind)} 화면으로 바꿨어요.`);if(DEV.kind===before)render(); // a kind change already re-rendered via dgdevice
}
window.addEventListener("dgdevice",()=>{try{const sh=$("#sheet");if(sh&&sh.classList.contains("open"))sh.classList.toggle("wide",sheetWide(navTop()&&navTop().key));render()}catch(e){}});
/* Desk screens (tables, maps, reports) open across the whole PC workspace instead of the 860px side panel. */
const WIDE_SECTIONS=new Set(["works","due","hist","inbox","dashboard","report","roadlighting","registryupdate","audit","light","lightinghistory","lightingareas","lightingimport","lightingcontext","lightingtasks","map","dong","kind","open","pend","np","edit","inventory","qr","patrol","health"]);
function sheetWide(key){if(DEV.field||!key)return false;if(/^(map|ptmap):/.test(key))return true;const m=/^asec:(.+)$/.exec(key);return !!(m&&WIDE_SECTIONS.has(m[1]))}
/* ---------- app update: say plainly what is kept and what must be finished first ----------
   A reload keeps everything already stored on this device (drafts, unsent work) when the device keeps records; what is
   only on screen (an open camera, a running patrol, a form or note not yet stored, anything on a shared device) would be
   lost. updateCheck first stores what it can, then lists both groups. The update goes ahead only when nothing would be
   lost; otherwise each item has a button that takes the person to it. */
const DRAFT_KIND={assetDraft:"시설·회로 관리",preventiveDraft:"정기점검 계획",draft:"점검 작성",patrol:"순찰 기록",patrolTargets:"다음 순찰 대상",inventoryDraft:"자재 정보 수정",workEdit:"보수 작업 정보 수정",workDraft:"보수 작업 등록",workCompletion:"보수 작업 완료 보고",lightingDraft:"외부 광원·현장 밝기",lightingTaskDraft:"밝기 재확인 업무",lightingAreaDraft:"밝기 검토 제외 구역",formDraft:"입력 양식"};
async function updateItems(){
  // Try to preserve the latest input before deciding whether it is safe to reload.
  const lose=[],keep=[],uncertain=new Set(),namespace=DGOffline.namespace;
  let inspectionFailed=false;
  try{inspectionFailed=await DGIntegration.persistDraft()===false}catch(e){inspectionFailed=true}
  try{await DGIntegration.persistPatrol()}catch(e){uncertain.add("patrol");lose.push({t:"최신 순찰 기록을 보관하지 못했어요",how:"순찰 화면에서 기록을 확인해 주세요.",go:"patrol"})}
  const stores=[
    [window.DGOperations,["workDraft","workCompletion","workEdit"]],
    [window.DGAssetMaintenance,["assetDraft"]],
    [window.DGPreventive,["preventiveDraft"]],
    [window.DGLightingWorkflows,["lightingTaskDraft"]],
    [window.DGLightingAreas,["lightingAreaDraft"]]
  ];
  for(const [module,kinds] of stores){
    try{await module?.persistActive?.()}
    catch(e){for(const kind of kinds)uncertain.add(kind);
      lose.push({t:`${DRAFT_KIND[kinds[0]]} 초안을 보관하지 못했어요`,how:e?.message||"입력과 저장 공간을 확인해 주세요.",go:"close"})}
  }
  try{await window.DGLighting?.persistDraft?.()}catch(e){uncertain.add("lightingDraft");lose.push({t:"최신 밝기 기록을 보관하지 못했어요",how:"입력과 저장 공간을 확인해 주세요.",go:"close"})}
  const top=navTop(),fk=top&&fdKind(top.key);
  if(fk)await fdPersist(top.key);
  const durable=!!(DGOffline.ready&&DGOffline.durable);
  if(pt.on)lose.push({t:`야간 순찰이 진행 중이에요 (표시 ${pt.marks.length}건, 어두운 지점 ${pt.spots.length}곳)`,how:"순찰을 끝내고 저장하면 적용할 수 있어요.",go:"patrol"});
  if(typeof photoEditor!=="undefined"&&photoEditor)lose.push({t:"사진을 편집하고 있어요",how:"편집을 마치거나 취소하세요.",go:"close"});
  if(typeof scan==="object"&&scan&&scan.busy)lose.push({t:"표찰을 읽는 중이에요",how:"읽기가 끝나면 적용할 수 있어요."});
  if(fk&&fdDirty(top.key)&&!(durable&&FD.state[top.key]?.savedFingerprint===fdFingerprint(fdSnapshot(top.key)))){
    uncertain.add("formDraft");lose.push({t:`${FD_FORMS[fk].label||"입력 내용"}을 작성하고 있어요`,how:durable?"기기에 보관하지 못했어요. 저장하거나 입력을 비우세요.":"이 기기(공유 모드)에는 보관되지 않아요. 저장하거나 입력을 비우세요.",go:"close"});
  }
  if(["#rNum","#rDesc","#ibNum","#ibDesc"].some(q=>$(q)?.value?.trim()))lose.push({t:"신고 내용을 입력하고 있어요",how:"접수를 마치거나 입력을 지우세요.",go:"close"});
  let jobs=[],drafts=[];
  if(DGOffline.ready){
    try{
      const [allJobs,...entries]=await Promise.all([DGOffline.jobs(),...Object.keys(DRAFT_KIND).map(k=>DGOffline.list(k).then(rows=>rows.map(r=>({...r,kind:k}))))]);
      jobs=allJobs.filter(j=>j.state!=="synced");drafts=entries.flat();
    }catch(e){lose.push({t:"기기에 보관한 기록을 확인하지 못했어요",how:"저장 대기함에서 기록을 확인하고 다시 시도해 주세요.",go:"outbox"})}
  }
  if(namespace!==DGOffline.namespace){
    lose.push({t:"기록을 확인하는 동안 계정이 바뀌었어요",how:"현재 계정의 기록을 다시 확인해 주세요."});return {lose,keep,durable};
  }
  const unpreserved=new Set(DGIntegration.unpreservedInspectionDrafts(drafts.filter(row=>row.kind==="draft")));
  if(inspectionFailed&&draft?.lightId)unpreserved.add(draft.lightId);
  for(const id of unpreserved){
    const l=byId(id);
    lose.push({t:`${l?l.code:"시설"} 점검을 작성하고 있어요`,how:durable?"최신 점검 초안을 기기에 보관하지 못했어요. 화면의 입력과 저장을 확인해 주세요.":"공유 기기 모드라 보관되지 않아요. 점검 결과를 저장하세요.",go:"light:"+id});
  }
  if(inspectionFailed&&!unpreserved.size)lose.push({t:"점검 초안 저장을 확인하지 못했어요",how:"저장 대기함에서 기록을 확인해 주세요.",go:"outbox"});
  drafts=drafts.filter(row=>!uncertain.has(row.kind)&&(row.kind!=="draft"||!unpreserved.has(row.id)));
  const nameOf=d=>{const l=d.kind==="draft"?byId(d.id):d.value&&d.value.lightId?byId(d.value.lightId):null;return `${DRAFT_KIND[d.kind]||"작성 중 기록"}${l?" · "+l.code:d.value&&d.value.title?" · "+d.value.title:""}`};
  if(jobs.length)(durable?keep:lose).push({t:`보내지 못한 기록 ${jobs.length}건`,how:durable?"이 기기에 보관돼 있고, 연결되면 자동으로 보내요.":"공유 기기 모드라 새로 열면 사라져요. 먼저 보내세요.",go:"outbox",list:jobs.slice(0,5).map(j=>j.summary)});
  if(drafts.length)(durable?keep:lose).push({t:`작성 중이던 기록 ${drafts.length}건`,how:durable?"이 기기에 보관돼 있어요. 업데이트 후 저장 대기함에서 이어 쓸 수 있어요.":"공유 기기 모드라 새로 열면 사라져요. 저장하거나 정리하세요.",go:"outbox",list:drafts.slice(0,5).map(nameOf)});
  return {lose,keep,durable};
}
function updateItemHtml(i,act){return `<div class="upd-item${act?" lose":""}"><b>${esc(i.t)}</b><span class="muted">${esc(i.how)}</span>${i.list&&i.list.length?`<ul>${i.list.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}${act&&i.go?`<button type="button" class="btn sm" data-updgo="${esc(i.go)}">${i.go==="outbox"?"저장 대기함 열기":i.go==="patrol"?"순찰 화면으로":i.go==="close"?"그 화면으로":"점검 화면 열기"}</button>`:""}</div>`}
/* 앱 버전: sw.js의 VERSION과 같은 이름을 쓴다(scripts/tests/pwa.test.cjs가 확인). 새 버전을 낼 때 둘을 함께 올리고
   RELEASE_NOTES 맨 위에 한 줄을 보탠다 — 버전 정보 화면의 "최근 바뀐 점"이 된다. */
const APP_VER="v88-field-workflows";
const RELEASE_NOTES=[
  {v:"v88-field-workflows",d:"2026-12-12",t:"점검 판정·전송 상태 확인, 내 배정 업무 바로가기, 지도·야간 순찰 개선, 도로형 제외 구역 폭 수정"},
  {v:"v87-field-operation-safety",d:"2026-11-23",t:"현장 점검 초안·권한 전환 보호 · GPS 위치 기록·도로망 갱신·보고서 날짜 개선"},
  {v:"v86-lighting-area-lines",d:"2026-11-21",t:"밝기 검토 제외 구역 · 도로 중심선을 따라 점을 찍고 전체 폭으로 범위 지정"},
  {v:"v85-map-cluster-toggle",d:"2026-11-19",t:"지도보기 묶어 보기 켜기·끄기 · 끄면 모든 시설을 실제 위치에 점으로 표시"},
  {v:"v84-plan-dashboard-fixes",d:"2026-11-18",t:"방문 계획 삭제 후에도 탭 간 덮어쓰기 방지 · 업무 현황 한국 시간 집계와 CSV 회로 제목 정정"},
  {v:"v83-plan-account-switch",d:"2026-11-16",t:"계정이 바뀌는 사이에 누른 방문 계획 변경을 새 계정 계획에 쓰지 않음"},
  {v:"v82-visit-plan-tabs",d:"2026-11-16",t:"같은 기기 다른 탭에서 바꾼 방문 계획을 옛 화면이 덮어쓰지 않음 · 최신 계획을 불러온 뒤 다시 하도록 안내"},
  {v:"v81-review-fixes",d:"2026-11-15",t:"시설 분전함·회로 조회 실패 시 다시 열면 재조회, 새로고침·전송 뒤 최신 반영 · 계획 지도 순서 변경 실패를 알리고 화면 갱신 · 출동 자료가 내 입력보다 오래되면 덮어쓰지 않음"},
  {v:"v80-handoff-kst-range",d:"2026-11-15",t:"운영 시스템 연계 자료 준비의 기본 기간을 한국 시간 기준 이번 달 1일~오늘로 계산"},
  {v:"v79-map-loc-double-tap",d:"2026-11-14",t:"지도의 내 위치 버튼을 빠르게 두 번 눌러도 지도가 확대되지 않도록 수정"},
  {v:"v78-map-list-scroll",d:"2026-11-14",t:"지도의 가까운 시설 목록을 손가락으로 스크롤할 수 있게 수정 · 시설 카드 위에서 끌어도 지도가 움직이지 않음"},
  {v:"v77-slow-signal-field-kit",d:"2026-11-14",t:"연결이 느리거나 끊겨 작업 목록을 못 읽으면 받아 둔 출동 자료 작업을 바로 표시 · 출동 자료에서 연 작업은 서버를 기다리지 않음"},
  {v:"v76-asset-facility-reads",d:"2026-11-13",t:"시설 화면의 분전함·회로·부품 이력을 그 시설 자료만 읽어 표시 · 서버 읽기와 데이터 사용량 감소"},
  {v:"v75-visit-plan-reorder",d:"2026-11-13",t:"방문계획 지도에서 방문지를 눌러 다음 방문지로·한 칸 앞·한 칸 뒤로 순서 변경"},
  {v:"v74-maintenance-fixes",d:"2026-11-13",t:"철거 시설이 있어도 정기점검 회차 진행, 작업 수정 중 현장 완료 입력 보존, 출동 자료 보관 기기의 입력 지연 개선, 검수 대기 담당자 변경 안내, 이전 작업의 배정 미확인 알림 정리, 연결 복구 시 작업 목록 자동 재조회, 열린 장애가 있는 분전함 사용 종료 방지, 주민 신고 화면 전화 연결"},
  {v:"v73-maintenance",d:"2026-11-12",t:"배정 확인·보류, 분전함·공동 장애, 점검 증빙·정기점검·부품 이력·오프라인 출동 자료 추가"},
  {v:"v72-vehicle-routes",d:"2026-11-09",t:"방문계획 차량 노선 공개 · 남은 시설을 구간별로 나누고 카카오·네이버 길찾기로 연결"},
  {v:"v71-ledger-connector",d:"2026-11-09",t:"접수대장 연결 준비 화면 공개 · 기간·전체 수신 검토, 실제 조회는 미연결"},
  {v:"v70-report-import",d:"2026-11-08",t:"운영 신고 파일 검토 준비 화면 공개 · 실서비스 연결과 운영 반입은 차단 유지"},
  {v:"v69-polygon-editor",d:"2026-11-08",t:"다각형 구역을 지도에서 끌어 수정하고 중간 점 추가·선택 삭제·되돌리기 지원"},
  {v:"v68-official-report",d:"2026-11-08",t:"주민 QR 신고를 운영서비스로 연결하고 확인한 표찰·고장 메모를 선택 복사"},
  {v:"v67-roadlighting",d:"2026-11-08",t:"운영 대장 안전 반입, 점검·보수·사진 전달 묶음과 사용자 등록 확인 이력 추가"},
  {v:"v66-reports",d:"2026-11-08",t:"A4 보고서·사진 출력 개선, 페이지 번호·전체 점검 선택·긴 메모 보존과 출력 중 화면·계정 변경 보호"},
  {v:"v65-markers",d:"2026-11-08",t:"겹친 시설 목록 선택, 순찰 방향 보정, 필터·검색 선택 보호와 추정 좌표 조명 범위 제외"},
  {v:"v64-map-control",d:"2026-11-08",t:"지도 배경 선택창을 작은 배경 버튼으로 접기, 선택·Escape·바깥 클릭으로 닫기와 지도 편집 보호"},
  {v:"v63-vworld",d:"2026-11-07",t:"브이월드 개발키 등록과 위성·항공사진 연결 설정 반영"},
  {v:"v62-satellite",d:"2026-11-07",t:"일반·위성/항공사진·사진+도로명 지도 전환, 위치·시설 표시 유지, 영상 연결 준비와 로딩 실패 안내"},
  {v:"v61-maintenance",d:"2026-11-07",t:"배정 확인·보류·원인별 조치, 정기점검, 실제 분전함·회로와 공동 고장, 부품 교체 이력, 측정값과 오프라인 출동 자료"},
  {v:"v60-workflows",d:"2026-11-07",t:"순찰·GPS·복구·보고서 오류 개선, 작업 정보·일괄 수정, 자재 부족 예상, 좌표 정비와 순찰 목표 관리"},
  {v:"v59-reliability",d:"2026-11-07",t:"원본·이관 신고의 보관 만료 파기, 검증 서버 접수, 로컬 체험 분리와 좌표 품질 안내 개선"},
  {v:"v58-role-wait",d:"2026-11-05",t:"새로 고칠 때 '직원 승인 전' 화면이 잠깐 보이던 문제 수정 — 역할을 확인하는 동안은 확인 중이라고 표시"},
  {v:"v57-qr-badge",d:"2026-11-05",t:"새 QR 신고 건수가 관리 현황·오늘 할 일에 보이고, 신고함을 열면 자동으로 가져와요"},
  {v:"v56-report-plate",d:"2026-11-05",t:"주민 신고: 표찰 번호를 대장에서 찾아 골라요 · 동구 밖에서도 위치만 빼고 접수"},
  {v:"v55-direct-report",d:"2026-11-05",t:"주민 고장 신고가 신고 페이지에서 바로 접수돼요(신고함 › QR 신고 가져오기)"},
  {v:"v54-resident-entry",d:"2026-11-04",t:"로그인 전·직원 승인 전에도 주민 고장 신고로 바로 갈 수 있어요"},
  {v:"v53-shared-mode",d:"2026-11-04",t:"공유 운영 모드: 구청 Google 계정으로 로그인하고 모든 직원이 같은 기록을 써요"},
  {v:"v52-foundation",d:"2026-11-04",t:"새 버전 설치 때 예전 파일이 섞이지 않아요 · 대장 교체에 주소 열 반영 · 전송 자동 재시도"},
  {v:"v51-field-patrol",d:"2026-11-04",t:"순찰: 끝내기 전 확인·이어가기·되돌리기 순서 · 아이콘 탭 · 표찰 스캔·주변 찾기 빨라짐"},
  {v:"v50-status-order",d:"2026-11-04",t:"늦게 도착한 점검이 수리 결과를 덮지 않아요 · 검수 대기 전체 집계 · 재점검 요청 보완"},
  {v:"v49-privacy",d:"2026-11-04",t:"신고자 정보 보호: 파기 범위 확대, 백업·점검자 CSV에서 제외, 완료 전 확인"},
  {v:"v48-security",d:"2026-11-04",t:"보안 강화: 신고 내용 표시 안전 처리, 외부 스크립트 제한, 라이브러리는 앱에 포함된 것부터 사용"},
  {v:"v47-seed-safe",d:"2026-11-04",t:"체험 자료를 새로 받아도 이 기기에 남긴 기록은 지우지 않아요"},
  {v:"v46-roles-status",d:"2026-11-04",t:"역할별로 할 수 있는 일(내 권한) 화면 · 주민 신고 처리 상태 조회"},
  {v:"v45-version-info",d:"2026-11-04",t:"버전 정보 화면을 새로 만들고, 철거된 등은 목록·검색·지도에서 숨겨요"},
  {v:"v44-streetlights-20260910",d:"2026-11-04",t:"가로등 대장을 공공데이터(동구 가로등 현황, 2026-09-10 기준)로 바꿨어요"},
  {v:"v43-kakao-waypoints",d:"2026-11-04",t:"방문 계획: 카카오맵에서도 경유지를 넣어 여러 곳 경로를 열어요"},
  {v:"v42-update-check",d:"2026-11-04",t:"새 버전 적용 전에 남는 기록과 먼저 마칠 일을 나눠 알려 줘요"},
  {v:"v41-device-profile",d:"2026-11-04",t:"PC와 휴대폰을 구분해 첫 화면과 메뉴를 맞춰요"},
  {v:"v40-map-tap",d:"2026-11-04",t:"지도에서 작은 표시를 빗나가게 눌러도 가장 가까운 등을 골라요"},
  {v:"v36-visit-route",d:"2026-11-03",t:"미점검 방문 계획: 노선 최적화와 여러 곳 경로 열기"},
  {v:"v34-night-theme",d:"2026-11-02",t:"야간(어두운) 화면을 전체 점검했어요"},
  {v:"v32-map-view",d:"2026-11-02",t:"지도 보기: 묶음·번호 표시, 상태 필터, 검색·내 주변, 길찾기"}];
const verShort=v=>(/^v\d+/.exec(v||"")||[v||""])[0];
const verDate=v=>(RELEASE_NOTES.find(r=>r.v===v)||{}).d||"";
function regDate(){const m=/기준일 ([\d.·-]+)/.exec(S.regMeta&&S.regMeta.source||"");return m?m[1]:""}
function verFoot(){const ready=window.DongguPWA&&DongguPWA.updateReady&&DongguPWA.updateReady(),rd=regDate();
  return `<p class="ver-foot"><button type="button" class="linkbtn" data-verinfo aria-label="버전 정보 보기">버전 ${esc(verShort(APP_VER))} · ${esc(verDate(APP_VER))}${rd?` · 대장 ${esc(rd)} 기준`:""}${ready?` · <b>새 버전 있음</b>`:""}</button></p>`}
const VER={sw:null,swErr:"",checking:false,msg:""};
function verFacts(){
  const quality=DGOperationsCore.registryQuality(S.allLights||S.lights);
  const ready=!!(window.DongguPWA&&DongguPWA.updateReady&&DongguPWA.updateReady()),ctrl=!!(navigator.serviceWorker&&navigator.serviceWorker.controller);
  const sw=VER.sw&&VER.sw.version,removed=(S.allLights||S.lights).length-S.lights.length,m=S.regMeta||{};
  const offline=!("serviceWorker"in navigator)?"이 브라우저는 앱 저장을 지원하지 않아요":!ctrl?"아직 저장되지 않았어요(연결된 상태로 한 번 더 열면 저장돼요)":VER.swErr?VER.swErr:!sw?"확인하는 중…":sw===APP_VER?`${verShort(sw)} — 이 화면과 같아요`:ready?`${verShort(sw)} — 새 버전이 기다리고 있어요`:`${verShort(sw)} — 이 화면(${verShort(APP_VER)})과 달라요. 앱을 닫았다 열면 맞춰져요`;
  const kinds={};S.lights.forEach(l=>{const k=l.kind||"가로등";kinds[k]=(kinds[k]||0)+1});
  return {ready,app:`${verShort(APP_VER)} (${APP_VER}) · ${verDate(APP_VER)}`,offline,
    reg:S.regErr?"대장 파일을 읽지 못했어요":`${regDate()?regDate()+" 기준 · ":""}사용 ${S.lights.length.toLocaleString()}개${removed?` · 철거 숨김 ${removed.toLocaleString()}개`:""}`,
    regKinds:Object.entries(kinds).map(([k,n])=>`${k} ${n.toLocaleString()}`).join(" · "),
    regQuality:`사용 시설 중 분전함 기준 추정 좌표 ${quality.approximate.toLocaleString()}개 · 동 추정 ${quality.inferredDong.toLocaleString()}개 · 표찰 없음 ${quality.noPlate.toLocaleString()}개`,
    regFile:m.generatedAt?`대장 파일 만든 때 ${fmtDT(Date.parse(m.generatedAt))}`:"",
    store:DGOffline.ready?(DGOffline.durable?"이 기기에 보관 — 앱을 닫아도 작성 중 기록이 남아요":"공유 기기 모드 — 창을 닫으면 작성 중 기록이 사라져요"):"저장소 준비 중",
    link:(FB?"공유 서버":db.mode==="local"?"이 기기만(시험 모드)":"연결 확인 중")+(navigator.onLine?" · 온라인":" · 오프라인"),
    device:`${DongguDevice.label(DEV.kind)}${DEV.mode==="auto"?" (자동)":""}`};
}
function verBody(){
  const f=verFacts(),row=(k,v,sub)=>`<div class="ver-row"><span class="k">${k}</span><span class="v">${v}${sub?`<small>${sub}</small>`:""}</span></div>`;
  return `<div class="panel ver-panel">${row("앱 버전",esc(f.app))}${row("오프라인 저장",esc(f.offline))}
    ${row("새 버전",f.ready?`<b style="color:var(--fix)">있어요</b> <button type="button" class="btn sodium sm" data-updapply>새 버전 적용</button>`:`${VER.checking?"확인하는 중…":esc(VER.msg||"기다리는 새 버전 없음")} <button type="button" class="btn ghost sm" data-vercheck${VER.checking?" disabled":""}>새 버전 확인</button>`)}
    ${row("가로등 대장",esc(f.reg),esc([f.regKinds,f.regFile].filter(Boolean).join(" · ")))}${row("좌표 품질",esc(f.regQuality),"추정 좌표는 방문 순서·밝기 모델에서 제외해요. 현장에서 좌표를 확인하면 다시 포함돼요.")}${row("저장 방식",esc(f.store))}${row("연결",esc(f.link))}${row("화면 방식",esc(f.device))}</div>
    <h4 style="margin:14px 0 6px">최근 바뀐 점</h4><ol class="ver-notes">${RELEASE_NOTES.slice(0,8).map(r=>`<li${r.v===APP_VER?' class="cur"':""}><b>${esc(verShort(r.v))}</b> <span class="muted">${esc(r.d)}</span><br>${esc(r.t)}</li>`).join("")}</ol>
    <div class="split"><button type="button" class="btn ghost" data-vercopy>문의할 때 붙여 넣을 정보 복사</button></div>
    <p class="muted" style="font-size:12px">문제를 알릴 때 이 정보를 함께 보내면 어떤 버전·대장에서 생긴 일인지 바로 알 수 있어요.</p>`;
}
function verText(){const f=verFacts();return ["[동구 가로등 앱 버전 정보]",`앱: ${f.app}`,`오프라인 저장: ${f.offline}`,`새 버전 대기: ${f.ready?"있음":"없음"}`,`대장: ${f.reg}`,f.regKinds,f.regFile,f.regQuality,`저장: ${f.store}`,`연결: ${f.link}`,`화면: ${f.device}`,`기록 시각: ${fmtDT(Date.now())}`,`브라우저: ${navigator.userAgent}`].filter(Boolean).join("\n")}
function verRefresh(){const b=$("#verBody");if(b)b.innerHTML=verBody()}
async function verLoadSw(){if(!(navigator.serviceWorker&&navigator.serviceWorker.controller)||!window.DongguPWA){verRefresh();return}
  try{VER.sw=await DongguPWA.check();VER.swErr=""}catch(e){VER.swErr=e.message||"확인하지 못했어요"}verRefresh()}
function openVersionInfo(){
  navRoute("verinfo",()=>openVersionInfo());
  openSheet(`<div class="sheet-head"><div><h3>버전 정보</h3><div class="muted">지금 쓰는 앱과 가로등 대장의 버전이에요.</div></div><button class="x" aria-label="닫기" data-close>×</button></div><div id="verBody">${verBody()}</div>`);
  verLoadSw();
}
async function verCheck(){
  if(VER.checking)return;VER.checking=true;VER.msg="";verRefresh();
  try{const r=await DongguPWA.lookForUpdate();VER.msg=r.message||""}catch(e){VER.msg="확인하지 못했어요. 잠시 뒤 다시 눌러 주세요."}
  VER.checking=false;verRefresh();
}
function updateBanner(){return window.DongguPWA&&DongguPWA.updateReady&&DongguPWA.updateReady()?`<div class="notice slim upd-banner"><b>새 버전이 있어요</b> 적용 전에 남길 내용을 확인해 드려요. <button type="button" class="btn sm" data-updapply style="margin-left:auto">새 버전 적용</button></div>`:""}
async function updateCheck(){
  const {lose,keep}=await updateItems();
  if(!lose.length){
    if(!keep.length)return true;
    return dgConfirm(keep.map(i=>`• ${i.t} — ${i.how}`).join("\n"),{title:"새 버전을 적용할까요?",ok:"적용하고 다시 열기",cancel:"나중에"});
  }
  navRoute("update",()=>updateSheet());updateSheet({lose,keep});return false;
}
async function updateSheet(pre){
  const {lose,keep}=pre||await updateItems();
  if(!lose.length&&pre==null){closeSheet();DongguPWA.applyUpdate();return}
  openSheet(`<div class="sheet-head"><div><h3>새 버전 적용 전에 확인해요</h3><div class="muted">앱을 새로 열면 화면에만 있는 내용은 사라져요.</div></div><button class="x" aria-label="닫기" data-close>×</button></div>
    <h3 class="upd-h bad">먼저 마쳐 주세요 <span class="muted">${lose.length}</span></h3>${lose.map(i=>updateItemHtml(i,true)).join("")}
    ${keep.length?`<h3 class="upd-h ok">그대로 남아요 <span class="muted">${keep.length}</span></h3>${keep.map(i=>updateItemHtml(i,false)).join("")}`:""}
    <div class="split" style="margin-top:14px"><button type="button" class="btn sodium" id="updRecheck">다 마쳤어요 · 다시 확인</button><button type="button" class="btn ghost" data-close>나중에</button></div>
    <p class="muted" style="font-size:12px">새 버전은 다음에 앱을 열 때도 적용할 수 있어요. 지금 쓰는 데는 문제가 없어요.</p>`);
}
/* First screen once roles are known: the last tab used on this device, otherwise 관리 현황 for an administrator on a PC
   and 현장 점검 everywhere else. Chosen once per page load; a person's own tab choice afterwards always wins. */
function chooseLandingTab(){
  if(S.tabChosen||!S.live||(FB&&!rolesReady()))return;S.tabChosen=true;
  let saved=null;try{saved=localStorage.getItem("dg-tab")}catch(e){}
  const allowed={inspect:can("inspect"),admin:can("inspect"),report:FEATURES.reports};
  const want=saved&&allowed[saved]?saved:(!DEV.field&&can("admin")?"admin":S.tab);
  if(want!==S.tab&&!NAV.stack.length){S.tab=want;try{history.replaceState({...(history.state||{}),nav:0,tab:want},"")}catch(e){}}
}
function render(){
  if(typeof navRevalidate==="function")navRevalidate();
  if(typeof chooseLandingTab==="function")chooseLandingTab();
  const roleWait=!!(typeof FB!=="undefined"&&FB&&S.me&&S.me!=="local"&&!S.fbSignedOut&&!S.fbError&&!S.rolesSeen);
  const allowed={inspect:can("inspect"),admin:can("inspect"),report:FEATURES.reports};
  if(!roleWait&&!allowed[S.tab])S.tab=allowed.inspect?"inspect":allowed.report?"report":"none";
  document.querySelectorAll("nav.tabs button").forEach(b=>{const active=b.dataset.tab===S.tab;b.hidden=!allowed[b.dataset.tab];b.setAttribute("aria-selected",String(active));b.tabIndex=active?0:-1});
  document.querySelector("nav.tabs").hidden=roleWait||Object.values(allowed).filter(Boolean).length<2;
  const rc=$("#roleChip");if(rc)rc.innerHTML=S.me==="local"?`<select id="demoRole" aria-label="체험 역할" title="체험 역할 바꾸기">${Object.entries(ROLE_LABEL).map(([k,v])=>`<option value="${k}" ${myRole()===k?"selected":""}>${v.replace(/\(.*\)/,"")}</option>`).join("")}</select>`:roleWait?"":S.me?`<b title="${rolesReady()?"내 역할":"관리자를 아직 지정하지 않았어요"}">${rolesReady()?ROLE_LABEL[myRole()].replace(/\(.*\)/,""):"권한 설정 전"}</b>`:"";
  const v=$("#view"),focused=document.activeElement,deskOpen=S.tab==="admin"&&!!v.querySelector?.(".deskmenu[open]");
  v.innerHTML=S.fbError?vConnectionError():S.fbSignedOut?vSignIn():roleWait?`<div class="panel" style="margin-top:12px" role="status"><p class="muted" style="margin:0">내 역할을 확인하는 중이에요…</p></div>`:S.tab==="inspect"?vInspect():S.tab==="admin"?vAdmin():S.tab==="report"?vReport():vNoAccess();
  if(deskOpen)v.querySelector(".deskmenu")?.setAttribute("open","");
  if(focused&&!focused.isConnected)globalThis.DongguUI?.returnTarget?.(focused)?.focus({preventScroll:true});
  if(S.fbSignedOut||S.fbError)document.querySelector("nav.tabs").hidden=true;
  refreshAdminSection();
  if(typeof refreshPendingStatus==="function")refreshPendingStatus();
  DongguPWA.render();
}
function vNoAccess(){
  return `<div class="panel" style="margin-top:12px"><h3>직원 승인 전이에요</h3><p class="muted">이 계정은 아직 점검자·관리자로 등록되지 않아 주민과 같은 기능만 쓸 수 있어요. 직원이라면 아래에서 접근 신청을 보내거나 관리자에게 사용자 ID를 알려 주세요. 승인되면 화면을 새로 고치면 돼요.</p>
    <p>내 사용자 ID: <code>${esc(S.me||"")}</code></p>${!FB&&!S.canWrite?`<p class="muted">공유 설정에서 "참여자" 권한도 필요해요.</p>`:""}${FB?`<button class="btn ghost sm" id="fbSignOut">다른 계정으로 로그인</button>`:""}</div>${residentPanel()}${FB?DGSecurity.joinPanel():""}`;
}
function tally(clickable){
  const n=s=>S.lights.filter(l=>l.status===s).length;const tot=S.lights.length||1;const open=LSTAT.slice(1).reduce((a,s)=>a+n(s),0);
  return `<div class="status">
    <p class="basis">시설 등록 상태 · 전체 ${S.lights.length.toLocaleString()}개</p><div class="bar" aria-hidden="true">${LSTAT.map(s=>{const k=n(s);return k?`<i class="st-${s}" style="flex:${k}"></i>`:""}).join("")}</div>
    <div class="counts">${LSTAT.slice(1).map(s=>`<button class="st-${s}" ${clickable?`data-stat="${s}" aria-pressed="${S.stat===s||(S.stat==="__open"&&s!=="정상")}"`:"tabindex=-1"}><b>${n(s)}</b><span>${s}</span></button>`).join("")}
      <div class="rest"><b>${n("정상").toLocaleString()}</b> 정상<br><span>전체 ${S.lights.length.toLocaleString()}${open?` · 조치 필요 ${open}`:""}</span></div></div></div>`;
}
function lightRow(l){
  return `<button class="row st-${esc(l.status)}" data-light="${esc(l.id)}"><span class="pole"></span>${repThumb(l)?`<img class="rthumb" src="${esc(repThumb(l))}" alt="대표 사진" loading="lazy" data-repconf="${esc(l.id)}" data-ctx="list">`:""}
    <span class="body">${kindBadge(l.kind)}${l.reg?`<span class="reg ${l.reg==="대장반영"?"ok":""}">${esc(l.reg)}</span>`:l.noPlate&&!l.plateFixed?`<span class="reg np">표찰없음</span>`:""}<span class="code">${esc(l.code)}</span> <span class="muted">${esc(adongOf(l)||l.dong)}${l.lampType?` · ${esc(l.lampType)}`:""}</span>
    <span class="addr" style="display:block">${esc(l.address)}</span></span>
    <span class="meta">${S.near&&S.pos&&typeof l.lat==="number"?`<span class="dist">${fmtDist(distM(S.pos,l))}</span>`:""}<span class="chip">${esc(l.status)}</span>${DRAFTS[l.id]?`<span class="due" style="color:var(--fix)">작성 중</span>`:l.redoNote?`<span class="due">재점검 요청</span>`:isDue(l)?`<span class="due">점검주기 경과</span>`:`<span class="muted" style="display:block;font-size:11px;margin-top:3px">${l.lastInspected?fmtD(l.lastInspected):"점검 기록 없음"}</span>`}</span></button>`;
}
function filtered(){
  const q=S.q.trim().toLowerCase();
  const rank={"고장":0,"수리중":1,"점검필요":2,"정상":3};
  if(S.mine==null){try{S.mine=localStorage.getItem("dg-mine")!=="0"}catch(e){S.mine=true}}
  return S.lights.filter(l=>inDong(l,S.dong)&&(!S.mine||inMyDongs(l))&&(S.kind==="전체"||(l.kind||"가로등")===S.kind)&&(!S.stat||(S.stat==="__open"?l.status!=="정상":l.status===S.stat))&&(!q||(l.code+" "+(l.label||"")+" "+l.dong+" "+l.address+" "+(l.poleNo||"")+" "+(l.lampId||"")+" "+(l.aliases||[]).join(" ")).toLowerCase().replace(/\s+/g,"").includes(q.replace(/\s+/g,""))))
    .map(l=>{const distance=S.near&&S.pos?distM(S.pos,l):0;return [l,Number.isFinite(distance)?distance:Infinity]}).sort(([a,da],[b,db])=>S.near&&S.pos?da-db:(rank[a.status]-rank[b.status])||((a.lastInspected||0)-(b.lastInspected||0))).map(([l])=>l);
}
function nearToggle(){
  S.near=!S.near;S.limit=60;try{localStorage.setItem("dg-near",S.near?"1":"")}catch(e){}
  if(S.near){if(!navigator.geolocation){toast("이 기기에서는 위치를 쓸 수 없어요.");S.near=false;render();return}
    S.pos=null; // never sort by a last-session or stale browser-estimated location
    if(S.posWatch==null)S.posWatch=navigator.geolocation.watchPosition(p=>{
      if(!S.near)return;
      const quality=positionQuality(p,POSITION_MAP_FOLLOW_MAX_M);
      if(!quality.ok){S.near=false;S.pos=null;try{localStorage.setItem("dg-near","")}catch(e){}
        if(S.posWatch!=null){navigator.geolocation.clearWatch(S.posWatch);S.posWatch=null}
        toast(`위치 오차 ${quality.label}로 가까운 순 정렬을 사용할 수 없어요. 주소·시설 번호 검색이나 지도를 사용해 주세요.`);render();return}
      const np=DongguField.gpsFix(p,POSITION_MAP_FOLLOW_MAX_M);
      if(!np||S.pos?.at>np.at)return;
      const moved=!S.pos||distM(S.pos,np)>8;S.pos=np;if(moved&&S.tab==="inspect"&&S.near)renderList();
    },e=>{if(e&&e.code===3)return; // a slow fix is not a failure: keep waiting
      if(S.posWatch!=null){navigator.geolocation.clearWatch(S.posWatch);S.posWatch=null}
      toast("위치 권한을 확인하거나 지도로 시설을 찾아 주세요.");S.near=false;S.pos=null;try{localStorage.setItem("dg-near","")}catch(err){}render()},{enableHighAccuracy:true,maximumAge:5000,timeout:15000});}
  else{if(S.posWatch!=null){navigator.geolocation.clearWatch(S.posWatch);S.posWatch=null}S.pos=null}
  render();
}
const ICONS={pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-7.1 7-12a7 7 0 0 0-14 0c0 4.9 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>',filter:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18M6 12h12M10 19h4"/></svg>',car:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17H3v-5l2-5h14l2 5v5h-2"/><path d="M5 12h14"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/></svg>',scan:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><rect x="7" y="7" width="4" height="4"/><rect x="13" y="7" width="4" height="4"/><rect x="7" y="13" width="4" height="4"/><path d="M13 13h4v4"/></svg>',
  near:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>',
  list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  route:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/></svg>',
  map:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>'};
function vInspect(){
  const list=filtered();
  const due=S.lights.filter(isDue).length;const open=S.lights.filter(l=>l.status&&l.status!=="정상").length;
  return `${tally(true)}${updateBanner()}
  ${!S.canWrite?`<div class="notice slim"><b>보기 전용</b> 점검 결과를 저장하려면 참여자 권한이 필요해요.</div>`:""}
  ${S.me==="local"?`<div class="notice slim"><b>체험 모드</b> 이 기기에만 저장돼요.</div>`:""}
  ${DEV.field?fieldWorkStrip():""}
  ${DEV.field?`<div class="actions">
    <button class="primary" data-scan="inspect">${ICONS.scan}<span>표찰 스캔<small>QR·사진으로 등 찾기</small></span></button>
    <button id="ptBtn">${ICONS.car}<span>야간 순찰<small>차로 돌며 기록</small></span></button>
    <button id="arBtn">${ICONS.near}<span>주변 찾기<small>카메라 방향 안내</small></span></button>
    <button id="mapBtn" data-mapscope="filtered">${ICONS.map}<span>지도<small>현재 목록</small></span></button>
  </div>`:`<div class="actions">
    <button class="primary" data-scan="inspect">${ICONS.scan}<span>표찰 사진으로 찾기<small>사진 파일·QR 이미지</small></span></button>
    <button data-asec="due">${ICONS.route}<span>미점검·방문 계획<small>대상 고르고 순서 짜기</small></span></button>
    <button data-asec="patrol">${ICONS.list}<span>순찰 기록<small>경로·결과 확인</small></span></button>
    <button id="mapBtn" data-mapscope="filtered">${ICONS.map}<span>지도<small>현재 목록</small></span></button>
  </div>
  <p class="muted devnote">야간 순찰·주변 찾기·기울기 측정은 GPS·카메라·나침반이 있는 휴대폰에서 써요. <button type="button" class="linkbtn" data-devmode-open>화면 방식 바꾸기</button></p>`}
  ${DEV.field?fieldDeparture():""}
  ${DongguPWA.panelHTML()}
  ${PWA.canInstall||PWA.iosHint?`<div class="notice slim" id="pwaBar"><b>앱으로 설치</b> ${PWA.canInstall?`홈 화면에 두면 전체 화면으로 더 빠르게 열려요. <button class="btn sm" id="pwaInstall" style="margin-left:auto">설치</button>`:`공유 버튼 → <b>홈 화면에 추가</b>를 누르면 앱처럼 쓸 수 있어요.`}<button class="x" id="pwaDismiss" aria-label="닫기" style="border:0;background:none;font-size:18px;padding:0 4px">×</button></div>`:""}
  ${(()=>{const act=[myDongs().length&&S.mine!==false?["mine","내 담당 동"]:null,S.dong!=="전체"?["dong",dongLabel(S.dong)]:null,S.kind!=="전체"?["kind",S.kind]:null,S.stat?["stat",S.stat==="__open"?"조치 필요":S.stat]:null].filter(Boolean);const kc=kindCounts(S.lights);
  return `<div class="tools"><input id="q" type="search" placeholder="번호·주소·전주번호 검색" value="${esc(S.q)}" aria-label="검색" enterkeyhint="search">
    <button type="button" class="iconbtn" id="nearSort" aria-pressed="${S.near}" title="내 주변 순으로">${ICONS.pin}</button>
    <button type="button" class="iconbtn" id="filterBtn" aria-pressed="${!!S.filterOpen}" title="필터">${ICONS.filter}${act.length?`<span class="secnum">${act.length}</span>`:""}</button></div>
  ${S.filterOpen?`<div class="panel filterbox" id="kindFilter">
    ${myDongs().length?`<div class="frow"><span class="fl">담당</span><div class="chips"><button type="button" id="mineBtn" aria-pressed="${S.mine!==false}">내 담당 동만 <span class="muted" style="font-size:11px">${esc(myDongs().join("·"))}</span></button></div></div>`:""}
    <div class="frow"><span class="fl">동</span><select class="f-in" id="dong" aria-label="동">${dongOptions(S.dong,"모든 동")}</select></div>
    <div class="frow"><span class="fl">종류</span><div class="chips">${["전체",...KINDS].map(k=>{if(k!=="전체"&&!kc[k])return"";return `<button type="button" data-kind="${k}" aria-pressed="${k===S.kind}">${k==="전체"?"모두":`<i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${KIND_COL[k]};margin-right:5px"></i>${k}`}</button>`}).join("")}</div></div>
    <div class="frow"><span class="fl">상태</span><div class="chips"><button type="button" id="openOnly" aria-pressed="${S.stat==="__open"}">조치 필요만${open?` <span class="muted" style="font-size:11px">${open}</span>`:""}</button>${LSTAT.map(st=>`<button type="button" data-stat="${st}" aria-pressed="${S.stat===st}">${st}</button>`).join("")}</div></div>
    <div class="split" style="margin-top:8px"><button type="button" class="btn ghost sm" id="filterReset">모두 지우기</button><button type="button" class="btn sm" id="filterDone" style="margin-left:auto">닫기</button></div></div>`
  :act.length?`<div class="chipbar active"><span class="muted" style="align-self:center;font-size:12px">필터</span>${act.map(([k,v])=>`<button type="button" data-fclear="${k}" aria-pressed="true">${esc(v)} ×</button>`).join("")}</div>`:""}`})()}
  <div class="split"><button class="btn ghost sm" id="coordinateQueue">추정 좌표 정비 (${S.lights.filter(l=>!l.removed&&l.posApprox).length.toLocaleString()})</button>${DEV.field&&window.DGOperations?.state.plan?'<button class="btn ghost sm" data-ptplan>오늘 방문 계획으로 순찰</button>':""}${DEV.field?'<button class="btn ghost sm" data-ptnext>이월 순찰 대상 불러오기</button>':""}</div>
  <div id="listArea">${listArea(list,due)}</div>${verFoot()}`;
}
const COORD_QUEUE={dong:"전체",circuit:"전체",show:60};
function coordinateQueueRows(dong="전체",circuit="전체"){
  return S.lights.filter(l=>!l.removed&&l.posApprox&&inDong(l,dong)&&(circuit==="전체"||(l.sw||"미지정")===circuit));
}
function openCoordinateQueue(){
  const all=S.lights.filter(l=>!l.removed),estimated=all.filter(l=>l.posApprox),drows=coordinateQueueRows(COORD_QUEUE.dong),circuits=[...new Set(drows.map(l=>l.sw||"미지정"))].sort();
  if(COORD_QUEUE.circuit!=="전체"&&!circuits.includes(COORD_QUEUE.circuit))COORD_QUEUE.circuit="전체";
  const rows=coordinateQueueRows(COORD_QUEUE.dong,COORD_QUEUE.circuit),known=all.filter(ptEligible).length;
  navRoute("coordinate-queue",()=>openCoordinateQueue());
  openSheet(`<div class="sheet-head"><div><h3>추정 좌표 정비</h3><p class="muted">추정 위치가 남은 시설을 열어 표찰과 실제 위치를 확인하세요. 시설 상세의 위치 확인에서 GPS 좌표를 보정하거나 제안할 수 있어요.</p></div><button class="x" data-close aria-label="닫기">×</button></div><div class="panel"><b>정확 좌표 ${known.toLocaleString()}곳 · 추정 좌표 ${estimated.length.toLocaleString()}곳</b><p class="muted">현재 대장 기준이에요. 추정 위치는 자동 GPS 통과 집계와 방문 경로에서 제외돼요.</p><div class="grid2"><label>동<select class="f-in" id="coordinateDong">${dongOptions(COORD_QUEUE.dong)}</select></label><label>분전함·점멸기<select class="f-in" id="coordinateCircuit"><option value="전체">전체</option>${circuits.map(c=>`<option value="${esc(c)}" ${COORD_QUEUE.circuit===c?"selected":""}>${esc(c)}</option>`).join("")}</select></label></div></div><h3>확인 대상 ${rows.length.toLocaleString()}곳</h3><div class="list">${rows.slice(0,COORD_QUEUE.show).map(l=>`<button class="light-row" data-light="${esc(l.id)}"><b>${esc(l.code)}</b><small>${esc(l.dong||"")} · ${esc(l.sw||"분전함 미지정")} · 좌표 확인 필요</small></button>`).join("")||'<p class="empty">선택한 조건에 추정 좌표가 없어요.</p>'}</div>${rows.length>COORD_QUEUE.show?'<button class="btn ghost block" id="coordinateMore">더 보기</button>':""}`);
}
function removedHits(){const q=S.q.trim().toLowerCase().replace(/\s+/g,"");if(!q)return 0;return (S.allLights||S.lights).filter(l=>l.removed&&(l.code+" "+(l.label||"")+" "+l.dong+" "+(l.address||"")+" "+(l.lampId||"")+" "+(l.mgmt||"")).toLowerCase().replace(/\s+/g,"").includes(q)).length}
function listArea(list,due){
  const rh=removedHits();
  return `${rh?`<p class="muted rm-hint" style="margin:0 0 8px">철거된 등 ${rh}개도 이 검색과 맞아요 — 목록에서는 숨겨요. <button type="button" class="btn ghost sm" data-openremoved>철거된 등 보기</button></p>`:""}<h2 style="margin-top:6px">${S.near&&S.pos?"가까운 순":S.q.trim()?"검색 결과":"점검할 등"} <span class="muted">${list.length.toLocaleString()}</span>${S.near&&!S.pos?`<span class="muted" style="font-weight:400;font-size:13px"> · 위치 잡는 중…</span>`:""}</h2>
  ${S.near||S.q.trim()||due===0?"":`<p class="muted" style="margin:-6px 0 10px">고장·수리중이 먼저, 그다음 오래 점검하지 않은 순서예요. 점검주기(${inspectionDays()}일) 경과 ${due}개.</p>`}
  <div class="list${S.near?" near":""}">${list.length?list.slice(0,S.limit).map(lightRow).join("")+(list.length>S.limit?`<button class="btn ghost block" id="moreList">더 보기 · ${list.length-S.limit}개 남음</button>`:""):`<div class="empty">${S.lights.length?`조건에 맞는 가로등이 없어요.<div class="muted" style="margin-top:4px">${[S.dong!=="전체"?`동: ${esc(S.dong)}`:"",S.kind!=="전체"?`종류: ${esc(S.kind)}`:"",S.stat?`상태: ${S.stat==="__open"?"조치 필요":esc(S.stat)}`:"",S.q.trim()?`검색: ${esc(S.q)}`:""].filter(Boolean).join(" · ")}</div><div class="split" style="justify-content:center"><button class="btn ghost sm" id="clearFilters">필터 모두 해제</button></div>`:(S.live?"등록된 가로등이 없어요. 관리 현황 탭에서 가로등을 등록하세요.":"가로등 목록을 불러오는 중이에요.")}</div>`}`;
}
// typing in the search box: refresh the list only — replacing the <input> mid-composition splits Korean syllables (ㅈㅣㅅㅏㄴ)
function renderList(){const a=$("#listArea");if(!a||S.tab!=="inspect"){render();return}a.innerHTML=listArea(filtered(),S.lights.filter(isDue).length)}
function mapSVG(){
  const pts=S.lights.filter(l=>typeof l.lat==="number"&&typeof l.lng==="number");
  if(!pts.length)return `<div class="empty">위치 정보가 있는 가로등이 없어요.</div>`;
  const W=340,H=250,p=18;
  let a=Math.min(...pts.map(l=>l.lat)),b=Math.max(...pts.map(l=>l.lat)),c=Math.min(...pts.map(l=>l.lng)),d=Math.max(...pts.map(l=>l.lng));
  if(b-a<.004){a-=.002;b+=.002} if(d-c<.004){c-=.002;d+=.002}
  const x=g=>p+(g-c)/(d-c)*(W-2*p),y=t=>p+(b-t)/(b-a)*(H-2*p);
  const groups={};pts.forEach(l=>{(groups[l.dong]=groups[l.dong]||[]).push(l)});
  const labels=Object.entries(groups).filter(([k,v])=>v.length>=100).map(([k,v])=>{const mx=v.reduce((s,l)=>s+x(l.lng),0)/v.length,my=v.reduce((s,l)=>s+y(l.lat),0)/v.length;return `<text class="dong" x="${mx.toFixed(1)}" y="${(my-9).toFixed(1)}" text-anchor="middle">${esc(k)}</text>`}).join("");
  const col={"정상":"var(--ok)","점검필요":"var(--warn)","고장":"var(--bad)","수리중":"var(--fix)"};
  // 5,000+ lights: normal ones are one path of tiny dots, only lights needing action are clickable circles
  const dots=pts.filter(l=>l.status==="정상").map(l=>`M${x(l.lng).toFixed(1)} ${y(l.lat).toFixed(1)}h1.3v1.3h-1.3z`).join("");
  const order=pts.filter(l=>l.status!=="정상");
  return `<svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="동구 가로등 위치 분포">
    <rect x="1" y="1" width="${W-2}" height="${H-2}" rx="10" fill="var(--bg)"/>
    <path d="${dots}" fill="var(--ok)" opacity=".55"/>
    ${labels}
    ${order.map(l=>`<circle data-light="${esc(l.id)}" cx="${x(l.lng).toFixed(1)}" cy="${y(l.lat).toFixed(1)}" r="4.5" fill="${col[l.status]||"var(--ink-2)"}"><title>${esc(l.code)} ${esc(l.status)}</title></circle>`).join("")}
  </svg>
  <div class="legend">${LSTAT.map(s=>`<span class="st-${s}"><i></i>${s}</span>`).join("")}</div>`;
}
function dongBars(legal){
  const keys=legal?DONGS:[...new Set(S.lights.map(adongOf).filter(Boolean))].sort((x,y)=>adongOrder(x)-adongOrder(y));
  const rows=keys.map(d=>{const ls=S.lights.filter(l=>legal?l.dong===d:adongOf(l)===d);return{d,n:ls.length,c:LSTAT.map(s=>ls.filter(l=>l.status===s).length)}}).filter(r=>r.n);
  const max=Math.max(1,...rows.map(r=>r.n));
  return `<div class="bars">${rows.map(r=>`<div class="b"><span>${r.d}</span><span class="track" style="width:${(r.n/max*100).toFixed(0)}%">${r.c.map((k,i)=>k?`<span class="st-${LSTAT[i]}" style="width:${(k/r.n*100).toFixed(1)}%"></span>`:"").join("")}</span><span class="muted">${r.n}</span></div>`).join("")}</div>`;
}
function reportCard(r,admin){
  const l=r.lightId?byId(r.lightId):null;
  return `<div class="panel st-${esc(r.status)}" style="border-left:5px solid var(--c)">
    <div style="display:flex;gap:8px;align-items:center"><b>${esc(r.issue)}</b><span class="chip" style="margin-left:auto">${esc(r.status)}</span></div>
    <div class="muted">${l?kindBadge(l.kind):""}${r.code?`<b>${esc(r.code)}</b> · `:""}${esc(r.dong||"")} ${esc(r.location||(typeof r.lat==="number"?`신고자 위치 기록됨 (±${r.acc??"?"}m)`:""))}</div>
    ${r.via||r.receipt||r.contact?`<div class="muted">${[r.via,r.receipt,r.contact?`연락처 ${esc(r.contact)}`:""].filter(Boolean).map(esc).join(" · ")}</div>`:""}
    ${r.desc?`<div style="margin-top:6px">${esc(r.desc)}</div>`:""}
    ${r.photo?`<img class="thumb" src="${esc(safeImageSrc(r.photo))}" alt="신고 사진" loading="lazy" style="max-height:180px">`:""}
    <div class="muted" style="margin-top:6px">${fmtDT(r.createdAt)} 접수${r.updatedAt&&r.status!=="접수"?` · ${fmtDT(r.updatedAt)} ${esc(r.status)}`:""}</div>
    ${admin&&S.canWrite?`<div class="split">${RSTAT.filter(s=>s!==r.status).map(s=>`<button class="btn ghost sm" data-rstat="${esc(r.id)}" data-to="${s}">${s}로 변경</button>`).join("")}${l?`<button class="btn ghost sm" data-light="${esc(l.id)}">등 열기</button>`:""}${typeof r.lat==="number"?`<button class="btn ghost sm" data-rmap="${esc(r.id)}">신고 위치</button>`:""}
      ${l&&l.status!=="고장"&&l.status!=="수리중"&&r.status!=="완료"?`<button class="btn sm" data-tofault="${esc(r.id)}">${esc(l.code)} 고장 등록</button>`:""}</div>`:""}
  </div>`;
}
const ADMIN_SECTIONS={
  open:{t:"조치가 필요한 등",d:"고장·수리중·점검필요 순",n:()=>S.lights.filter(l=>l.status!=="정상").length,body:()=>{const open=S.lights.filter(l=>l.status!=="정상").sort((a,b)=>({"고장":0,"수리중":1,"점검필요":2}[a.status]-{"고장":0,"수리중":1,"점검필요":2}[b.status]));return `<div class="list">${open.length?open.slice(0,100).map(lightRow).join("")+(open.length>100?`<div class="muted">외 ${open.length-100}개 · 현장 점검 탭에서 상태로 걸러 보세요</div>`:""):`<div class="empty">등록된 고장·수리중·점검필요 상태가 없어요.</div>`}</div>`}},
  map:{t:"위치 분포",d:"동별 분포도와 지도",n:null,body:()=>{const thisMonth=S.insp.filter(i=>{const d=new Date(i.date),n=new Date();return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear()}).length;const rOpen=S.reports.filter(r=>r.status!=="완료");return `<div class="panel"><div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:6px"><h3>위치 분포</h3><span class="muted">전체 ${S.lights.length.toLocaleString()}개 · 최근 이력 중 이번 달 점검 ${thisMonth}건${FEATURES.reports?` · 미처리 신고 ${rOpen.length}건`:""}</span></div>${mapSVG()}<div class="split"><button class="btn sm" data-mapscope="all">지도에서 보기</button><button class="btn ghost sm" data-mapscope="open">조치 필요만 지도에서</button></div></div>`}},
  kind:{t:"종류별 현황",d:"가로등·보안등·공원등·특이등",n:null,body:()=>`<div class="panel"><div class="kindtab"><span class="h">종류</span><span class="h">전체</span><span class="h">점검필요</span><span class="h">고장</span><span class="h">수리중</span>
    ${KINDS.map(k=>{const ls=S.lights.filter(l=>(l.kind||"가로등")===k);if(!ls.length)return"";const n=s=>ls.filter(l=>l.status===s).length;return `<span>${kindBadge(k)}</span><b>${ls.length.toLocaleString()}</b><b class="st-점검필요" style="color:${n("점검필요")?"var(--warn)":"var(--ink-2)"}">${n("점검필요")}</b><b style="color:${n("고장")?"var(--bad)":"var(--ink-2)"}">${n("고장")}</b><b style="color:${n("수리중")?"var(--fix)":"var(--ink-2)"}">${n("수리중")}</b>`}).join("")}</div>
    <p class="muted" style="margin:10px 0 0">표찰 색과 같아요. 초록은 가로등(도로명+번호), 파랑은 보안등(동 이름+번호).</p></div>`},
  dong:{t:"동별 현황",d:"행정동 13곳 · 법정동",n:null,body:()=>`<div class="seg" style="margin:0 0 8px"><button type="button" data-dongv="a" aria-pressed="${!S.dongLegal}">행정동</button><button type="button" data-dongv="l" aria-pressed="${!!S.dongLegal}">법정동</button></div>${ADONG_IDX?"":`<p class="muted" style="margin:0 0 8px">계림·산수·지산은 1·2동 경계 데이터가 없어 묶어서 보여요. 밝기 검토의 "도로망 불러오기"를 하면 행정동 경계도 같이 받아 나뉘어요.</p>`}<div class="panel">${S.lights.length?dongBars(!!S.dongLegal):`<span class="muted">데이터 없음</span>`}</div>`},
  light:{t:"밝기 예측·보완 검토",d:"대장·외부 광원·현장 관찰 함께 검토",n:()=>S.review?rvList(S.review).length:null,body:()=>reviewSection()},
  hist:{t:"점검 결과 확인",d:"검수·재점검 요청·CSV",n:()=>{const b=reviewBacklog();return b.n?(b.capped?b.n+"+":b.n):null},body:()=>inspReviewSection()},
  reg:{t:"현장 등록",d:"대장에 없는 등 올리기",n:null,write:true,body:()=>`<details class="help"><summary>언제 쓰나요</summary><p>대장에 없는 등이나 표찰이 없는 등주를 발견하면 여기에 남겨요. 저장되면 '미등록'으로 표시되고, 미등록 관리에서 대장 반영 여부를 추적해요.</p></details>
  <div class="panel">
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 10px">
      <div><label class="f" for="nKind">종류</label><select class="f-in" id="nKind">${KINDS.map(d=>`<option>${d}</option>`).join("")}</select></div>
      <div><label class="f" for="nNum">표찰 번호</label><input class="f-in" id="nNum" placeholder="65-5" autocomplete="off"></div>
      <div id="nRoadBox"><label class="f" for="nRoad">도로명 (가로등 표찰)</label><input class="f-in" id="nRoad" placeholder="지호로" autocomplete="off"></div>
      <div><label class="f" for="nDong">행정동</label><select class="f-in" id="nDong">${DONGS.map(d=>`<option>${d}</option>`).join("")}</select></div>
      <div><label class="f" for="nPole">한전 전주번호 (선택)</label><input class="f-in" id="nPole" placeholder="9792C742"></div>
    </div>
    <label class="f" style="display:flex;align-items:center;gap:8px;font-weight:500"><input type="checkbox" id="nNoPlate"> 표찰이 없거나 읽을 수 없어요 (번호 없이 위치만 등록)</label>
    <p class="muted" id="nHint" style="margin:4px 0 0">가로등(초록 표찰)은 도로명과 번호(예: 지호로 65-5, 도로명이 없으면 140-8), 보안등(파란 표찰)은 동 이름 아래 숫자(예: 642)를 적어요.</p>
    <label class="f" for="nAddr">설치 위치</label><input class="f-in" id="nAddr" placeholder="예: 산수로 120 앞 보도">
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0 10px">
      <div><label class="f" for="nType">광원</label><select class="f-in" id="nType"><option>LED</option><option>나트륨</option><option>메탈할라이드</option></select></div>
      <div><label class="f" for="nLat">위도</label><input class="f-in" id="nLat" inputmode="decimal" placeholder="35.146"></div>
      <div><label class="f" for="nLng">경도</label><input class="f-in" id="nLng" inputmode="decimal" placeholder="126.92"></div>
    </div>
    <label class="f">현장 사진 (선택)</label>
    <div class="photo-in"><button type="button" class="btn ghost sm" data-pick="nPhoto">사진 찍기</button><button type="button" class="btn ghost sm" data-pick="nPhotoLib">앨범에서 선택</button><input type="file" id="nPhoto" accept="image/*" capture="environment" hidden><input type="file" id="nPhotoLib" accept="image/*" hidden><img id="nPrev" alt="" hidden></div>
    <label class="f" for="nNote">메모 (선택)</label><input class="f-in" id="nNote" placeholder="예: 표찰 탈락, 신설 등, 전주 이설">
    <div class="split"><button class="btn ghost" data-scan="admin" type="button">표찰 스캔으로 채우기</button><button class="btn ghost" id="gps" type="button">현재 위치 넣기</button><button class="btn ghost" id="regMapPickBtn" type="button" aria-expanded="false" aria-controls="regMapPick">지도에서 위치 선택</button></div>
    <p class="muted" id="regLocHelp" role="status" style="margin:8px 0 0">PC 위치는 Wi-Fi·네트워크 추정치일 수 있어요. 정확도가 낮으면 지도를 눌러 실제 설치 지점을 선택하세요.</p>
    <div id="regMapPick" class="gmap reg-map-pick" hidden aria-label="미등록 가로등 위치 선택 지도"></div>
  </div>
  <div class="sheet-foot"><button class="btn sodium block" id="addLight">미등록으로 저장</button></div>`},
  pend:{t:"미등록 관리",d:"대장 반영·반려·연결",n:()=>pendingList().filter(l=>l.reg==="미등록").length||null,write:true,body:()=>pendingSection()},
  np:{t:"표찰 없는 등",d:"대장 기준 · 새 표찰 기록",n:()=>S.lights.filter(l=>l.noPlate&&!l.reg&&!l.plateFixed).length||null,write:true,body:()=>noPlateSection()},
  patrol:{t:"야간 순찰 기록",d:"순찰 범위·경로·일지",n:()=>S.patrols.length||null,write:true,body:()=>patrolSection()},
  removed:{t:"철거된 등",d:"목록·지도에서 숨긴 등 · 이력 보기",n:()=>removedList().length||null,body:()=>removedSection()},
  edit:{t:"정보 수정된 등",d:"변경 내역·CSV",n:()=>editedList().length||null,write:true,body:()=>editedSection()},
  report:{t:"보고서",d:"기간별 점검 보고서 · 인쇄/PDF",n:null,body:()=>reportSection()},
  inbox:{t:"신고함",d:"전화·문자·QR로 들어온 신고",n:()=>(S.reports.filter(r=>r.status!=="완료").length+(QRNEW.n||0))||null,write:true,body:()=>inboxSection()},
  qr:{t:"QR 라벨",d:"표찰용 신고 QR 인쇄",n:null,admin:true,body:()=>qrSection()},
  backup:{t:"백업·이전",d:"전체 기록 JSON 내보내기·가져오기",n:null,admin:true,body:()=>backupSection()},
  assets:{t:"분전함·회로·교체",d:"확인된 연결과 부품별 이력",n:null,body:()=>globalThis.DGAssetMaintenance?DGAssetMaintenance.view():'<p class="notice">시설 관리 모듈을 불러오지 못했어요.</p>'},
  preventive:{t:"정기점검 계획",d:"주기·이번 회차·미완료 작업",n:null,admin:true,body:()=>globalThis.DGPreventive?DGPreventive.view():'<p class="notice">정기점검 모듈을 불러오지 못했어요.</p>'},
  'field-kit':{t:"출동 자료 준비",d:"내 작업·시설·최근 점검·사진",n:null,write:true,body:()=>globalThis.DGFieldKit?DGFieldKit.view():'<p class="notice">자료 준비 모듈을 불러오지 못했어요.</p>'},
  roles:{t:"사용자·권한",d:"관리자·점검자 지정",n:()=>S.roles.length||null,admin:true,body:()=>roleSection()}
};
function adminKeys(){return Object.keys(ADMIN_SECTIONS).filter(k=>{const x=ADMIN_SECTIONS[k];if(x.admin&&!can("admin"))return false;if(x.write&&!S.canWrite)return false;return true})}
function openAdminSection(key){
  const x=ADMIN_SECTIONS[key];if(!x)return;if((x.admin&&!can("admin"))||(x.write&&!S.canWrite)){toast("이 화면을 볼 권한이 없어요.");return}S.asec=key;
  navRoute("asec:"+key,()=>openAdminSection(key),{guard:fdKind("asec:"+key)?()=>fdGuard("asec:"+key):null});
  if(key==="inbox"&&QRNEW.n&&!IB.importing&&FB&&can("inspect")&&fsReady())setTimeout(()=>importCitizenReports(),0); // new QR reports come in as the inbox opens
  const deskNote=DEV.field&&DESK_ONLY.has(key)?`<div class="notice slim deskonly"><b>PC에서 쓰기 좋아요</b> 표·인쇄·파일이 많은 업무예요. 휴대폰에서도 그대로 쓸 수 있어요.</div>`:"";
  openSheet(`<div class="sheet-head"><div><h3>${esc(x.t)}</h3><div class="muted">${esc(x.d)}</div></div><button class="x" aria-label="뒤로" data-close>×</button></div>${deskNote}<div id="asecBody">${x.body()}</div>`);
  if(fdKind("asec:"+key))fdArm("asec:"+key);
}
/* Replaced at startup by app/legacy-bridge.js, which re-renders the open section with module data. */
function refreshAdminSection(){
  const key=S.asec;if(!key||!$("#sheet").classList.contains("open"))return;const x=ADMIN_SECTIONS[key];const body=$("#asecBody");if(!x||!body)return;
  if(key==="reg"&&document.activeElement&&body.contains(document.activeElement))return; // don't wipe a form someone is typing in
  const sh=$("#sheet");const st=sh.scrollTop;body.innerHTML=x.body();sh.scrollTop=st;
}
/* The management menu in groups. PC (desk work) lists every group in order; a phone (field work) lists what is used on
   site first and folds desk work (backup, registry diff, audit, QR printing…) under "PC 업무", still one tap away. */
const MENU_GROUPS=[
  {t:"접수·조치",keys:["dashboard","works","inbox","roadlighting","hist","due","open","outbox"]},
  {t:"대장·등록",keys:["reg","pend","np","edit","removed","registryupdate","qr"]},
  {t:"현장 기록",keys:["patrol","lightingcontext","lightingtasks"]},
  {t:"밝기 검토",keys:["light","lightinghistory","lightingareas","lightingimport"]},
  {t:"현황·보고",keys:["report","map","kind","dong"]},
  {t:"관리",keys:["inventory","operationsettings","roles","audit","health","backup"]}];
const FIELD_ORDER=["outbox","works","due","reg","patrol","np","inbox","lightingcontext","lightingtasks","open","hist","pend","edit","map","dong","kind","light","lightingareas"];
const DESK_ONLY=new Set(["backup","qr","registryupdate","roadlighting","audit","inventory","operationsettings","lightingimport","lightinghistory","roles","health","report","dashboard"]);
function menuBtn(k){const x=ADMIN_SECTIONS[k];if(!x)return"";const n=x.n?x.n():null;return `<button type="button" data-asec="${k}"><span class="mt">${esc(x.t)}${n!=null?`<span class="secnum">${n}</span>`:""}</span><span class="md">${esc(x.d)}</span></button>`}
function adminMenu(keys){
  const have=new Set(keys),grouped=new Set(MENU_GROUPS.flatMap(g=>g.keys)),rest=keys.filter(k=>!grouped.has(k));
  if(DEV.field){
    const pending=k=>k!=="outbox"||!!(ADMIN_SECTIONS.outbox.n?.()||window.DGOperations&&DGOperations.state.drafts&&DGOperations.state.drafts.length);
    const field=[...FIELD_ORDER.filter(k=>have.has(k)&&!DESK_ONLY.has(k)&&pending(k)),...rest.filter(k=>!DESK_ONLY.has(k))];
    const desk=keys.filter(k=>!field.includes(k)); // an empty outbox still sits under PC 업무, never lost
    const sections=[
      ["접수·조치",["outbox","works","inbox","officialreports"]],
      ["점검·출동",["field-kit","due","patrol","preventive","hist"]],
      ["시설 관리",["reg","np","pend","edit","assets","open","map","dong","kind"]],
      ["밝기 검토",["light","lightingareas","lightingcontext","lightingtasks"]]
    ];
    const assigned=new Set(sections.flatMap(([,ks])=>ks));
    sections.push(["기타",field.filter(k=>!assigned.has(k))]);
    const menus=sections.map(([name,ks])=>{
      const active=ks.filter(k=>field.includes(k));
      return active.length?`<h3 class="menugroup">${name}</h3><div class="menu">${active.map(menuBtn).join("")}</div>`:"";
    }).join("");
    return `<h2>현장 업무</h2>${menus}${desk.length?`<details class="deskmenu"><summary>PC 업무 <span class="muted">${desk.length}</span><small>보고서·백업·대장 비교·감사 기록 등은 큰 화면에서 쓰기 좋아요</small></summary><div class="menu">${desk.map(menuBtn).join("")}</div></details>`:""}`;
  }
  return MENU_GROUPS.map(g=>({t:g.t,ks:g.keys.filter(k=>have.has(k))})).concat(rest.length?[{t:"기타",ks:rest}]:[]).filter(g=>g.ks.length).map(g=>`<h3 class="menugroup">${esc(g.t)}</h3><div class="menu">${g.ks.map(menuBtn).join("")}</div>`).join("");
}
/* Counts use the same query and deadline boundaries as the work list. A phone needs
   only one pass over the signed-in worker's open orders, regardless of paging. */
function readWorkCounts(field){
  const T=todayStrip,C=window.DGOperationsCore,store=db,actor=S.me,role=myRole(),now=Date.now();
  if(!ADMIN_SECTIONS.works||!C||!window.DGData||!store||!actor||!S.canWrite||!can("inspect"))return false;
  const day=C.kstDateKey(now);
  if(T.store!==store||T.actor!==actor||T.role!==role||T.field!==field||T.day!==day){
    Object.assign(T,{store,actor,role,field,day,at:0,failed:false,loading:false,request:null,mine:null,urgent:null,overdue:null,today:null,unacknowledged:null});
  }
  if(T.loading||T.at&&(T.failed||now-T.at<60000))return true;
  const request={},current=()=>T.request===request&&db===store&&S.me===actor&&myRole()===role&&S.canWrite&&can("inspect");
  Object.assign(T,{loading:true,at:now,request});
  const requireServer=!!FB&&navigator.onLine!==false;
  async function count(deadline){
    const filters={status:"open",deadline,mine:field,urgent:false},query=C.workQuery(filters,actor,now);
    let cursor=null,n=0,urgent=0,overdue=0,unacknowledged=0;
    do{
      const page=await DGData.readPage(store,"workOrders",{...query,requireServer,cursor,pageSize:200});
      if(!current())return;
      const rows=C.filterOrders(page.rows,filters,{user:actor,now});
      n+=rows.length;
      if(field){
        urgent+=rows.filter(w=>w.priority==="긴급").length;
        unacknowledged+=C.filterOrders(rows,{...filters,unacknowledged:true},{user:actor,now}).length;
        overdue+=C.filterOrders(rows,{...filters,deadline:"overdue"},{user:actor,now}).length;
      }
      if(!page.hasMore)break;
      if(!page.nextCursor||page.nextCursor===cursor)throw new Error("작업 목록의 다음 위치를 확인할 수 없어요.");
      cursor=page.nextCursor;
    }while(current());
    return field?{mine:n,urgent,overdue,unacknowledged}:{[deadline]:n};
  }
  Promise.all(field?[count("all")]:[count("overdue"),count("today")]).then(parts=>{
    if(current())Object.assign(T,...parts,{failed:false});
  }).catch(()=>{if(current())T.failed=true}).finally(()=>{
    if(T.request!==request)return;
    T.loading=false;
    if(!current()){T.at=0;return}
    // Do not replace the whole home screen: its search and focus may already be in use.
    const panel=$("#workCounts");
    if(panel&&DEV.field===field){
      const focus=panel.contains(document.activeElement)?document.activeElement.dataset.workShortcut:null;
      panel.outerHTML=field?fieldWorkStrip():todayStrip();
      if(focus)$("#workCounts [data-work-shortcut='"+focus+"']")?.focus({preventScroll:true});
    }
  });
  return true;
}
function countRetry(){
  return todayStrip.failed&&!todayStrip.loading?'<div class="work-retry" role="status">작업 건수를 불러오지 못했어요. <button type="button" class="btn ghost sm" id="workRetry">작업 건수 다시 읽기</button></div>':"";
}
function fieldDeparture(){
  if(!S.canWrite||!can("inspect")||!window.DGFieldKit)return "";
  const saved=DGFieldKit.summary?.(),pending=ADMIN_SECTIONS.outbox?.n?.()||0;
  const label=saved?fmtDT(saved.preparedAt)+" · 작업 "+saved.count+"건":"준비하기";
  return `<div id="fieldDeparture"><button type="button" data-asec="field-kit">출동 자료 ${label}<small>배경지도는 연결 필요</small></button><button type="button" data-asec="outbox" class="${pending?"due":""}">미전송 ${pending}건<small>저장 대기함</small></button></div>`;
}
function fieldWorkStrip(){
  if(!readWorkCounts(true))return "";
  const T=todayStrip;
  const buttons=[["mine","내 작업"],...(S.tab==="admin"?[["unacknowledged","배정 미확인"]]:[]),["urgent","긴급"],["overdue","기한 초과"]].map(([key,label])=>{
    const n=T[key],value=T.failed?"–":n==null?"…":n.toLocaleString();
    return `<button type="button" data-work-shortcut="${key}" class="${key!=="mine"&&n&&!T.failed?"due":""}"><span>${label}</span><b>${value}</b></button>`;
  }).join("");
  return `<div id="workCounts"><div class="field-work-strip${S.tab==="admin"?" with-ack":""}" role="group" aria-label="내 담당 미완료 작업">${buttons}</div>${countRetry()}</div>`;
}
function todayStrip(){
  const now=Date.now(),T=todayStrip;
  readWorkCounts(false);
  const shown=n=>T.failed?"!":n;
  const days=window.DGOperations?Number(DGOperations.state.settings.inspectionDays)||90:90;
  const needed=window.DGOperationsCore?S.lights.filter(l=>!l.removed&&DGOperationsCore.inspectionState(l,days,now).key!=="current").length:S.lights.filter(l=>!l.removed&&(!l.lastInspected||isDue(l))).length;
  const items=[
    ...(QRNEW.n?[["inbox","새 QR 신고",QRNEW.n,"warn"]]:[]),
    ["inbox","미처리 신고",S.reports.filter(r=>r.status!=="완료").length],
    ["works","보수 작업 기한 초과",shown(T.overdue),"bad",'data-work-shortcut="overdue"'],
    ["works","오늘 기한 작업",shown(T.today),"",'data-work-shortcut="today"'],
    ["hist","검수 대기 점검",ADMIN_SECTIONS.hist?.n?.()||0,"",'data-irunreviewed'],
    ["due","점검 대상 · 미점검·주기 경과·재점검",needed],
    ["outbox","미전송",ADMIN_SECTIONS.outbox?.n?.()||0,"warn"]].filter(([k])=>ADMIN_SECTIONS[k]&&adminKeys().includes(k));
  return `<div id="workCounts"><h2 style="margin-top:6px">오늘 할 일</h2><div class="todaystrip">${items.map(([k,t,n,tone,attr])=>`<button type="button" data-asec="${k}" ${attr||""} class="${n==="!"?"":n?tone||"":"zero"}"${n==="!"?` title="불러오지 못했어요. 연결을 확인하세요."`:""}><b>${n==null?"…":n==="!"?"–":(typeof n==="number"?n.toLocaleString():n)}</b><span>${esc(t)}</span></button>`).join("")}</div>${countRetry()}</div>`;
}
function vAdmin(){
  qrCount(); // at most every 2 minutes; redraws only when the number changes
  const open=S.lights.filter(l=>l.status!=="정상").sort((a,b)=>({"고장":0,"수리중":1,"점검필요":2}[a.status]-{"고장":0,"수리중":1,"점검필요":2}[b.status]));
  const setupNotice=!FB&&S.me&&S.me!=="local"&&!rolesReady()?`<div class="notice"><b>권한 설정 전이에요.</b> 지금은 참여자 모두가 미등록 처리·등 정보 수정까지 할 수 있어요. 관리자를 지정하면 그때부터 관리자만 그 일을 하고, 나머지는 점검자·주민으로 나뉘어요.${S.canWrite?` <button class="btn sm" id="claimAdmin" style="margin-left:6px">내가 관리자 되기</button>`:""}</div>`:"";
  const keys=adminKeys().filter(k=>k!=="open"||!DEV.field);
  const openList=`<h2 style="margin-top:6px">조치가 필요한 등 <span class="muted">${open.length}</span>${open.length>6?`<button class="btn ghost sm" data-asec="open" style="float:right">전체 보기</button>`:""}</h2>
  <div class="list">${open.length?open.slice(0,6).map(lightRow).join(""):`<div class="empty">등록된 고장·수리중·점검필요 상태가 없어요.</div>`}</div>`;
  return `${setupNotice}${tally(false)}${updateBanner()}
  ${DEV.field?fieldWorkStrip()+(open.length?openList:""):todayStrip()}
  ${adminMenu(keys)}
  ${DEV.field?"":openList}
  ${myRoleLine()}<p class="muted devmode">화면 방식: <b>${DongguDevice.label(DEV.kind)}</b>${DEV.mode==="auto"?" (자동)":""} <button type="button" class="linkbtn" data-devmode-open>바꾸기</button></p>${verFoot()}${FB&&!can("admin")?DGSecurity.devicePanel()+`<button class="btn ghost sm" id="fbSignOut">로그아웃</button>`:""}`;
}
function vReport(){
  const mine=S.me?S.reports.filter(r=>r.reporterId===S.me):[];
  return `<div class="panel" style="background:var(--sodium-soft);border-color:transparent">
    <h3>고장 난 가로등을 알려주세요</h3>
    <div class="muted" style="color:var(--ink)">기둥에 붙은 표찰(초록 가로등 표찰은 지호로 65-5, 파란 보안등 표찰은 산수동 642 같은 번호)의 QR을 찍거나 사진을 올리면 번호가 자동으로 들어가요. 전선이 노출된 경우에는 가까이 가지 말고 신고만 해 주세요.</div>
    <div class="actions" style="margin:10px 0 0;grid-template-columns:1fr"><button class="primary" data-scan="report">${ICONS.scan}표찰 스캔으로 번호 넣기<small>기둥의 QR이나 표찰 사진</small></button></div></div>
  ${!S.canWrite?`<div class="notice">이 링크는 보기 전용이라 신고를 저장할 수 없어요. 구청에서 받은 신고용 링크로 접속해 주세요.</div>`:""}
  <h2>신고하기</h2>
  <div class="panel">
    <label class="f">어떤 문제인가요?</label>
    <div class="seg" id="issueSeg">${ISSUES.map((s,i)=>`<button type="button" data-issue="${esc(s)}" aria-pressed="${i===0}">${esc(s)}</button>`).join("")}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 10px">
      <div><label class="f" for="rNum">표찰 번호 (선택)</label><input class="f-in" id="rNum" placeholder="지호로 65-5 또는 642" autocomplete="off"></div>
      <div><label class="f" for="rDong">행정동</label><select class="f-in" id="rDong"><option value="">모름</option>${DONGS.map(d=>`<option>${d}</option>`).join("")}</select></div>
    </div>
    <label class="f" for="rLoc">위치</label><input class="f-in" id="rLoc" placeholder="예: 동명동 카페거리 OO빌딩 맞은편">
    <label class="f" for="rDesc">자세한 내용 (선택)</label><textarea class="f-in" id="rDesc" placeholder="언제부터, 어느 쪽 등이 문제인지 알려주세요"></textarea>
    <label class="f">사진 (선택)</label>
    <div class="photo-in"><button type="button" class="btn ghost sm" data-pick="rPhoto">사진 찍기</button><button type="button" class="btn ghost sm" data-pick="rPhotoLib">앨범에서 선택</button><input type="file" id="rPhoto" accept="image/*" capture="environment" hidden><input type="file" id="rPhotoLib" accept="image/*" hidden><img id="rPrev" alt="" hidden></div>
    <p class="muted">연락처는 받지 않아요. 처리 결과는 아래 ‘내 신고’에서 확인할 수 있어요.</p>
    <button class="btn sodium block" id="sendReport" ${S.canWrite?"":"disabled"}>신고 접수하기</button>
  </div>
  <h2>내 신고 <span class="muted">${mine.length}</span></h2>
  <div class="list">${mine.length?mine.map(r=>reportCard(r,false)).join(""):`<div class="empty">아직 접수한 신고가 없어요.</div>`}</div>`;
}

/* ---------- form drafts: 현장 등록·신고 접수·등 정보 수정 keep what was typed ----------
   Covered screens restore from memory (navCapture). Leaving the form itself keeps a draft on the device when storage is
   durable (DGOffline), keyed by account namespace and by this browser tab, and restores it on the next open and after a
   reload. On a shared device (not durable) nothing is written and leaving unsaved input asks first. */
const FD={timer:null,state:{}};
const DG_TAB=(()=>{try{let t=sessionStorage.getItem("dg-tab");if(!t){t=Math.random().toString(36).slice(2,10);sessionStorage.setItem("dg-tab",t)}return t}catch(e){return "tab"}})();
const FD_FORMS={"asec:reg":{sel:"#asecBody",extra:()=>({photo:window.__nPhoto||null,acc:window.__nAcc||null}),apply:x=>{window.__nPhoto=x.photo||null;window.__nAcc=x.acc||null;const p=$("#nPrev");if(p&&x.photo){p.src=x.photo;p.hidden=false}},label:"등록 내용"},
  "asec:inbox":{sel:"#asecBody",label:"신고 접수 내용"},
  "ledit":{sel:"#sheetIn",label:"정보 수정 내용"}};
function fdKind(key){return FD_FORMS[key]?key:FD_FORMS[navFamily(key)]?navFamily(key):null}
function fdId(key){return key.replace(/[^\w:.-]/g,"_")+"@"+DG_TAB}
function fdSnapshot(key){const spec=FD_FORMS[fdKind(key)];const body=$(spec.sel);if(!body)return null;const form=DGIntegration.captureForm(body).map(f=>({key:f.key,value:f.value,checked:f.checked,pressed:f.pressed,data:f.data}));return{form,extra:spec.extra?spec.extra():null,at:Date.now()}}
function fdFingerprint(snap){return snap?JSON.stringify(snap.form.map(f=>[f.key,f.value,f.checked,f.pressed]))+(snap.extra&&snap.extra.photo?"+photo":""):""}
function fdArm(key){ // called right after the form rendered: baseline + restore a kept draft
  const kind=fdKind(key);if(!kind)return;const st=FD.state[key]={key,kind,baseline:fdFingerprint(fdSnapshot(key)),persisted:false,savedFingerprint:null,error:""};
  setTimeout(()=>{if(FD.state[key]===st&&fdDirty(key))fdPersist(key)},600); // fields filled by code (scan result, GPS) count as input too
  if(!DGOffline.ready||!DGOffline.durable)return;
  DGOffline.get("formDraft",fdId(key)).then(saved=>{if(!saved||FD.state[key]!==st)return;const spec=FD_FORMS[kind],body=$(spec.sel);if(!body||fdFingerprint(fdSnapshot(key))!==st.baseline)return; // the user already typed: keep theirs
    DGIntegration.restoreForm(body,saved.form.map(f=>({...f,focused:false})));if(spec.apply&&saved.extra)spec.apply(saved.extra);st.persisted=true;st.savedFingerprint=fdFingerprint(fdSnapshot(key));
    const note=document.createElement("div");note.className="notice slim";note.innerHTML=`<b>작성 중이던 ${esc(spec.label)}을 불러왔어요</b> <span class="muted">${fmtDT(saved.at)}</span><button class="btn ghost sm" data-fdclear="${esc(key)}" style="margin-left:auto">입력 비우기</button>`;
    body.prepend(note)}).catch(()=>{})
}
function fdDirty(key){const st=FD.state[key];if(!st)return false;return fdFingerprint(fdSnapshot(key))!==st.baseline}
function fdSchedule(key){clearTimeout(FD.timer);FD.timer=setTimeout(()=>fdPersist(key),400)}
async function fdPersist(key){
  const st=FD.state[key];if(!st||!DGOffline.ready||!DGOffline.durable)return;
  const snap=fdSnapshot(key);if(!snap)return;const fp=fdFingerprint(snap);
  try{if(fp===st.baseline){await DGOffline.remove("formDraft",fdId(key));st.persisted=false;st.savedFingerprint=null}else{await DGOffline.put("formDraft",fdId(key),snap);st.persisted=true;st.savedFingerprint=fp}st.error=""}
  catch(e){st.persisted=false;st.savedFingerprint=null;st.error=e&&e.message||"저장 실패"}
}
async function fdClear(key){const st=FD.state[key];try{if(DGOffline.ready)await DGOffline.remove("formDraft",fdId(key))}catch(e){}if(st){st.persisted=false;st.savedFingerprint=null;st.error=""}}
function fdGuard(key){ // may this form be left? kept on the device → yes; otherwise the person decides (a Promise: navMayLeave waits)
  const st=FD.state[key];if(!st||!fdDirty(key))return true;
  if(DGOffline.ready&&DGOffline.durable&&st.persisted&&!st.error&&st.savedFingerprint===fdFingerprint(fdSnapshot(key)))return true;
  const why=DGOffline.ready&&DGOffline.durable?`입력을 이 기기에 보관하지 못했어요${st.error?` (${st.error})`:""}.`:"이 기기에서는 입력을 보관하지 않아요.";
  return dgConfirm(why,{title:"입력을 버리고 이동할까요?",ok:"버리고 이동",cancel:"이 화면에 머무르기",danger:true});
}
for(const type of ["input","change"])document.addEventListener(type,e=>{if(typeof navTop!=="function")return;const top=navTop();if(!top||!fdKind(top.key))return;const spec=FD_FORMS[fdKind(top.key)];if(e.target.closest(spec.sel))fdSchedule(top.key)});
/* ---------- sheets ---------- */
/* ---------- navigation: a stack of sheet screens with one History entry per level ----------
   Every screen that opens a sheet registers how to reopen itself (navRoute) right before openSheet. Back pops one
   level and re-renders the parent from its route; nothing but {nav:depth} goes into History. Overlays (#ovl,
   #cmpSheet, photo editor) sit on top of the current level and are closed by one back press on their own. */
const NAV={stack:[],forward:[],pending:null,restoring:null,replaceNext:false,seq:0,gen:0,syncing:false,leaving:0,absorb:0,forceRender:false};
let sheetHist=false; // kept for older call sites: true while at least one level is open
// A reload or direct entry starts with no screens: the current entry may still carry a stale depth from before.
try{history.replaceState({nav:0,tab:S.tab},"")}catch(e){}
// Top-level tab changes are navigation too: Back returns to the previous tab, and from the first entry leaves the app.
function navTabSwitch(tab){if(S.tab===tab)return;S.tab=tab;try{localStorage.setItem("dg-tab",tab)}catch(e){}if(!NAV.stack.length){NAV.forward.length=0;try{history.pushState({nav:0,tab},"")}catch(e){}}}
// Standard tablist keyboard navigation, using the same click/History handler as touch.
document.querySelector("nav.tabs").addEventListener("keydown",event=>{
  const current=event.target.closest("button[data-tab]");if(!current||current.hidden)return;
  const buttons=[...document.querySelectorAll("nav.tabs button[data-tab]:not([hidden])")];
  const i=buttons.indexOf(current);if(i<0)return;
  let next;
  if(event.key==="ArrowRight")next=(i+1)%buttons.length;
  else if(event.key==="ArrowLeft")next=(i+buttons.length-1)%buttons.length;
  else if(event.key==="Home")next=0;
  else if(event.key==="End")next=buttons.length-1;
  else return;
  event.preventDefault();buttons[next].focus();buttons[next].click();
});
// A permission change while a screen is open: screens the person may no longer see are closed.
function navRevalidate(){
  const top=navTop();if(!top||typeof can!=="function")return;const m=/^asec:(.+)$/.exec(top.key);
  const denied=m?(()=>{const x=ADMIN_SECTIONS[m[1]];return !!x&&((x.admin&&!can("admin"))||(x.write&&!S.canWrite))})():(!can("inspect")&&!/^(screen|print)/.test(top.key));
  if(denied){toast("권한이 바뀌어 이 화면을 닫았어요.");NAV.forward.length=0;const top=navTop();if(top)top.guard=null;closeSheet("all")}
}
function navRoute(key,reopen,opts){NAV.pending={key,reopen,back:opts&&opts.back||null,replace:!!(opts&&opts.replace),push:!!(opts&&opts.push),guard:opts&&opts.guard||null,capture:opts&&opts.capture||null}}
const navFamily=k=>String(k||"").split(":")[0];
/* View state of a level that is about to be covered: scroll, form fields and previews, the element the user activated,
   the map view. Restored after the level is re-rendered on the way back. */
function navSelectorOf(el){
  if(!el)return null;if(el.id)return "#"+CSS.escape(el.id);
  const keys=Object.keys(el.dataset||{}).filter(k=>!/^(ctx|lib|slot|kind|to)$/.test(k)).slice(0,2);
  return keys.length?keys.map(k=>"[data-"+k.replace(/[A-Z]/g,m=>"-"+m.toLowerCase())+'="'+CSS.escape(el.dataset[k])+'"]').join(""):null;
}
function navCapture(entry){
  const sheet=$("#sheet"),body=$("#sheetIn");if(!entry||!body)return;
  entry.scroll=sheet.scrollTop;
  try{entry.form=DGIntegration.captureForm(body)}catch(e){entry.form=null}
  entry.previews=[...body.querySelectorAll("img[id]")].map(el=>({id:el.id,src:el.getAttribute("src"),hidden:el.hidden}));
  entry.map=typeof gmap!=="undefined"&&gmap&&gmap.getCenter?{center:gmap.getCenter(),zoom:gmap.getZoom(),filters:document.getElementById("mapKind")?mapFilterState():null}:null;
  if(entry.capture)try{entry.state=entry.capture()}catch(e){}
}
function navRestoreState(entry){
  const sheet=$("#sheet"),body=$("#sheetIn");if(!entry||!body)return;
  if(entry.form)try{DGIntegration.restoreForm(body,entry.form.map(f=>({...f,focused:false})))}catch(e){}
  for(const p of entry.previews||[]){const el=document.getElementById(p.id);if(el&&body.contains(el)&&p.src){el.src=p.src;el.hidden=p.hidden}}
  sheet.scrollTop=entry.scroll||0;
  const sel=entry.focusSel;
  requestAnimationFrame(()=>{if(navTop()!==entry)return;sheet.scrollTop=entry.scroll||0;
    const el=sel?body.querySelector(sel):null;if(!el)return;el.focus({preventScroll:true});
    const r=el.getBoundingClientRect(),h=sheet.getBoundingClientRect();if(r.bottom<h.top||r.top>h.bottom)el.scrollIntoView({block:"center"})});
}
// remember which control the user activated on the current level: Back puts focus (and the view) back on it
document.addEventListener("click",e=>{const top=navTop();if(!top||!$("#sheet").classList.contains("open"))return;const b=e.target.closest("#sheetIn button,#sheetIn a,#sheetIn .row");if(!b)return;const sel=navSelectorOf(b);if(sel)top.focusSel=sel},true);
function navDepth(){return NAV.stack.length}
function navGen(){return NAV.gen}
function navAlive(g){return g===NAV.gen}
function navTop(){return NAV.stack[NAV.stack.length-1]||null}
function navState(){return{nav:NAV.stack.length,tab:S.tab}}
// The screen being covered or replaced releases its camera, sensors, maps and panels first (its DOM is about to go).
function sheetLeave(){
  if(typeof regPickStop==="function")regPickStop();
  if(document.getElementById("rvMapSummary"))cleanupLightingReviewMap();cancelPhotoEditor();cancelScanPhoto();
  if(typeof repConfirmClose==="function")repConfirmClose();if(typeof posCheckStop==="function")posCheckStop();
  if(typeof scan==="object"&&scan)scan.active=false;if(typeof stopCam==="function")stopCam(false);if(typeof stopTilt==="function")stopTilt();if(typeof arStop==="function")arStop();
  if(typeof gmap!=="undefined"&&gmap)cleanupLightingReviewMap();
}
function openSheet(html){
  const p=NAV.pending;NAV.pending=null;const top=navTop();const sheet=$("#sheet");
  const wasOpen=sheet.classList.contains("open");
  // the covered level's view (scroll, fields, map view) is captured before its camera/map are released
  if(top&&wasOpen&&!(NAV.restoring&&NAV.restoring.gen===NAV.gen)&&!NAV.replaceNext)navCapture(top);
  sheetLeave();
  // closeSheet() was just called and its history.back has not landed yet: this screen takes the leaving level's place
  if(NAV.leaving&&NAV.leaving===NAV.stack.length&&!NAV.restoring){NAV.leaving=0;NAV.replaceNext=true;NAV.absorb=(NAV.absorb||0)+1}
  const rs=NAV.restoring&&NAV.restoring.gen===NAV.gen?NAV.restoring.e:null;NAV.restoring=null;
  if(rs){ // re-rendering an existing level after back: no History change
    if(p&&p.key!==rs.key){NAV.gen++;rs.key=p.key;rs.reopen=p.reopen;rs.back=p.back;rs.guard=p.guard;rs.capture=p.capture;rs.form=null;rs.previews=null;rs.focusSel=null;rs.scroll=0;rs.map=null} // a different screen took the level: the pending restore is cancelled
    else if(p){rs.reopen=p.reopen||rs.reopen;rs.back=p.back||rs.back;rs.guard=p.guard||rs.guard;rs.capture=p.capture||rs.capture}
    NAV.mapView=rs.map||null;
  }else if(top&&(NAV.replaceNext||(p&&(p.replace||p.key===top.key||(!p.push&&navFamily(p.key)===navFamily(top.key)))))){ // same level, new content (same screen, or a sibling of the same kind: candidate next/previous, another item of the same list)
    if(p){top.key=p.key;top.reopen=p.reopen;top.back=p.back;top.guard=p.guard;top.capture=p.capture}else if(NAV.replaceNext){top.key="screen:"+(++NAV.seq);top.reopen=null;top.back=null;top.guard=null;top.capture=null}
    top.scroll=0;top.form=null;top.previews=null;top.focusSel=null;top.map=null;top.state=null;
  }else{ // a new level on top of the current one
    NAV.stack.push({key:p?p.key:"screen:"+(++NAV.seq),reopen:p?p.reopen:null,back:p?p.back:null,guard:p?p.guard:null,capture:p?p.capture:null,scroll:0});
    try{history.pushState(navState(),"")}catch(e){}
  }
  if(!rs){NAV.mapView=null;NAV.forward.length=0}
  NAV.replaceNext=false;sheetHist=true;if(!rs)NAV.gen++; // a restore re-renders a level the user already returned to; leaving it bumped the generation
  $("#sheetIn").innerHTML=`<div class="grab"></div>`+html;sheet.classList.add("open");$("#sheetBg").classList.add("open");
  sheet.classList.toggle("wide",sheetWide(navTop()&&navTop().key)); // PC: desk screens and maps use the whole workspace
  if(rs)navRestoreState(rs);else sheet.scrollTop=0;
  document.body.style.overflow="hidden";
  const x=sheet.querySelector(".sheet-head .x[data-close]");if(x)x.setAttribute("aria-label",NAV.stack.length>1?"뒤로":"닫기");
  DongguUI.open(sheet,{label:$("#sheet h3")?.textContent||"상세 화면",close:()=>closeSheet()});
  setTimeout(()=>{const h=$("#sheet .sheet-head"),n=$("#sheet .subnav")||$("#sheet .rv-map-nav");if(h&&n)n.style.top=h.offsetHeight+"px"},30);
}
function sheetHide(){
  if(typeof regPickStop==="function")regPickStop();
  const sheet=$("#sheet");sheet.classList.remove("open");$("#sheetBg").classList.remove("open");DongguUI.close(sheet);document.body.style.overflow="";
  NAV.stack.length=0;NAV.restoring=null;NAV.replaceNext=false;NAV.leaving=0;sheetHist=false;NAV.gen++;
}
function clearFirebaseView(){
  DGIntegration.suspend?.();
  window.DGLighting?.suspend();
  DGOffline.configure({namespace:"firebase:locked",durable:false,networkRequired:true});
  window.DongguPrint?.cancel();
  window.DGDialog?.cancelAll();
  RAW_OV={};OV={};LIGHT_FIELDS=[];ALL_LIGHTS=[];ALL_FROM=null;LIDX=null;LG=null;GAL={};
  S.pos=null;
  if(S.posWatch!=null){navigator.geolocation?.clearWatch(S.posWatch);S.posWatch=null}
  if(pt.watch!=null){navigator.geolocation?.clearWatch(pt.watch);pt.watch=null}
  pt.on=false;pt.hist=false;ptListen(false);ptStopCam();ptWakeRelease();ptHide();
  if(pt.map){pt.map.remove();pt.map=null}
  sheetLeave();sheetHide();NAV.pending=null;NAV.forward.length=0;
  $("#sheetIn").replaceChildren();
  const overlay=$("#ovl");
  overlay.hidden=true;overlay.replaceChildren();
}
// A route that found nothing to show (deleted item, lost permission) calls this instead of opening: drop the level.
function navAbandon(){if(!NAV.restoring)return false;NAV.restoring=null;NAV.stack.pop();if(!NAV.stack.length){sheetHide();try{history.go(-1)}catch(e){}return true}NAV.forceRender=true;try{history.go(-1)}catch(e){sheetHide()}return true}
// Bring the stack to `target` levels (the depth stored in the History entry we arrived at) and re-render the new top.
function navSyncTo(target,fromLeave){
  if(NAV.syncing)return;NAV.syncing=true;
  try{
    target=Math.max(0,target|0);
    if(target>NAV.stack.length){ // Forward: re-enter the screens Back left, from memory; nothing is submitted again
      const need=target-NAV.stack.length;
      if(NAV.forward.length>=need&&NAV.forward.slice(-need).every(e=>e.reopen)){
        for(let i=0;i<need;i++)NAV.stack.push(NAV.forward.pop());
        const top=navTop();NAV.gen++;const gen=NAV.gen;NAV.restoring={e:top,gen};
        let r;try{r=top.reopen()}catch(e){r=null}
        const settled=()=>{if(NAV.restoring&&NAV.restoring.gen===gen&&NAV.restoring.e===top)navAbandon()};
        if(r&&typeof r.then==="function")r.then(settled,settled);else settled();
        return;
      }
      try{history.go(NAV.stack.length-target)}catch(e){}return} // a level we cannot rebuild: realign
    if(target===NAV.stack.length&&!NAV.forceRender)return;NAV.forceRender=false;
    if(target<NAV.stack.length&&!fromLeave&&!navMayLeave(()=>{try{history.go(target-NAV.stack.length)}catch(e){}})){try{history.pushState(navState(),"")}catch(e){}return} // stay: restore the depth Back took away
    let popped=null;
    while(NAV.stack.length>target){popped=NAV.stack.pop();if(popped.reopen)NAV.forward.push(popped);closeSheet({pop:true})}
    if(!fromLeave)NAV.gen++; // phone/browser Back: anything still loading for the popped screens must not render
    if(!NAV.stack.length){sheetHide();return}
    const top=navTop();
    const render=popped&&popped.back?popped.back:top.reopen;
    if(!render){NAV.stack.pop();NAV.syncing=false;try{history.go(-1)}catch(e){sheetHide()}return}
    const gen=NAV.gen;NAV.restoring={e:top,gen}; // consumed by the openSheet the route performs (possibly after an await)
    let r;try{r=render()}catch(e){r=null}
    // a route that did not open anything (deleted item, lost permission, error) drops its level and goes back once more
    const settled=()=>{if(NAV.restoring&&NAV.restoring.gen===gen&&NAV.restoring.e===top)navAbandon()};
    if(r&&typeof r.then==="function")r.then(settled,settled);else settled();
  }finally{NAV.syncing=false}
}
// Back: top overlay first, then the patrol screen, then one sheet level.
window.addEventListener("popstate",e=>{
  if(window.DGDialog&&DGDialog.isOpen()){DGDialog.cancel();try{history.pushState(pt.hist?{pt:1}:navState(),"")}catch(err){}return} // Back answers "no" to an open dialog and stays
  if(NAV.absorb){NAV.absorb--;try{history.pushState(navState(),"")}catch(err){}return} // a back whose level was replaced before it landed
  const fromLeave=NAV.leaving>0;NAV.leaving=0;
  const overlay=["#ovl","#cmpSheet"].map($).find(el=>el&&!el.hidden);
  if(overlay){if(photoEditor)cancelPhotoEditor();else{const x=overlay.querySelector('.x');if(x)x.click();else overlay.hidden=true}NAV.gen++;
    if(sheetHist||pt.hist)try{history.pushState(pt.hist?{pt:1}:navState(),"")}catch(err){}return}
  if(pt.on&&pt.hist){try{history.pushState({pt:1},"")}catch(err){} // a stray Back while driving must not end the patrol
    ptEndOk().then(ok=>{if(ok&&pt.on){pt.hist=false;ptFinish()}});return}
  const st=e&&e.state||{};
  navSyncTo(typeof st.nav==="number"?st.nav:0,fromLeave);
  if(!NAV.stack.length){const tab=st.tab||history.state?.tab;if(tab&&tab!==S.tab){S.tab=tab;render();window.scrollTo(0,0)}}
});
/* closeSheet(mode): undefined → back one level (History drives the pop); true → leave this level now, the very next
   openSheet replaces it (older call sites that close-then-open); "all" → close every level; {pop:true} → internal,
   cleanup only while navSyncTo pops. */
let closeSheet=function(mode){
  if((mode===undefined||mode==="all")&&!navMayLeave(()=>closeSheet(mode)))return false; // the screen keeps its unsaved input
  if(document.getElementById("rvMapSummary"))cleanupLightingReviewMap();cancelPhotoEditor();if(stashDraft())setTimeout(render,0);draft=null;
  if(mode&&typeof mode==="object"&&mode.pop)return;
  NAV.gen++;
  if(mode===true){ // leave now; the level stays on the stack and the next openSheet takes its place
    if(!NAV.stack.length){sheetHide();return}
    NAV.replaceNext=true;const sheet=$("#sheet");sheet.classList.remove("open");$("#sheetBg").classList.remove("open");DongguUI.close(sheet);document.body.style.overflow="";return}
  if(mode==="all"){const n=NAV.stack.length;if(n){try{history.go(-n)}catch(e){sheetHide()}}else sheetHide();return}
  if(NAV.stack.length){NAV.leaving=NAV.stack.length;try{history.back()}catch(e){NAV.leaving=0;sheetHide()}}else sheetHide();
};
// Ask the top level whether it may be left (guard returns true to allow). Used by ×/Escape and by Back.
function navMayLeave(retry){
  const top=navTop();if(!top||!top.guard)return true;
  if(NAV.guardPass===top){NAV.guardPass=null;return true} // the person already agreed in the dialog below
  let r;try{r=top.guard()}catch(e){return true}
  if(r&&typeof r.then==="function"){ // the guard is asking: stay for now, repeat the leave if the answer is yes
    if(NAV.guardAsking===top)return false;NAV.guardAsking=top;
    r.then(ok=>{NAV.guardAsking=null;if(ok&&navTop()===top){NAV.guardPass=top;if(retry)retry()}},()=>{NAV.guardAsking=null});
    return false}
  return r!==false}
let draft=null;const DRAFTS={};
function draftDirty(d){return d&&(Object.keys(d.checks||{}).length||d.result||(d.photos&&d.photos.length)||d.memo||Object.keys(d.checkReasons||{}).length||(d.readings&&d.readings.length)||typeof d.tilt==="number")}
function stashDraft(){if(!draft||!draft.lightId)return false;syncInspectionEvidence(draft);const m=$("#iMemo");if(m)draft.memo=m.value;const had=!!DRAFTS[draft.lightId];if(draftDirty(draft))DRAFTS[draft.lightId]=draft;else delete DRAFTS[draft.lightId];return had!==!!DRAFTS[draft.lightId]}
function syncInspectionEvidence(d){
  if(!d||d!==draft)return d;d.checkReasons=d.checkReasons||{};
  document.querySelectorAll('[data-inspection-reason]').forEach(el=>{const key=el.dataset.inspectionReason;if(el.value.trim())d.checkReasons[key]=el.value.trim();else delete d.checkReasons[key]});
  const old=d.readings||[],values=[];
  for(const[kind,id,unit]of[['insulationResistance','iInsulation','MΩ'],['leakageCurrent','iLeakage','mA']]){const input=$("#"+id);if(!input||input.value==='')continue;const value=Number(input.value),previous=old.find(r=>r.kind===kind&&r.value===value);values.push({kind,value,unit,at:previous?.at||Date.now(),by:S.me||''})}
  if($("#iInsulation")||$("#iLeakage"))d.readings=values;return d;
}
function inspectionEvidenceHTML(i){
  const reasons=Object.entries(i.checkReasons||{}).map(([key,reason])=>`${esc((CHECKS.find(c=>c[0]===key)||[])[1]||key)}: ${esc(reason)}`);
  return(i.inspectionComplete===false?'<div class="notice slim">일부 미실시 · 정식 점검일 미갱신</div>':'')+(reasons.length?`<div class="muted">${reasons.join(' · ')}</div>`:'')+(i.readings?.length?`<div>${i.readings.map(r=>`${r.kind==='insulationResistance'?'절연저항':'누설전류'} ${esc(r.value)} ${esc(r.unit)} (${fmtDT(r.at)})`).join(' · ')}</div>`:'');
}
function preparedLightHTML(id){
  if(navigator.onLine!==false)return'';const saved=globalThis.DGFieldKit?.facility?.(id);if(!saved)return'';
  const asset=row=>row?[row.code,row.label].filter(Boolean).map(esc).join(' · '):'보관한 연결 정보 없음';
  return `<div class="panel" id="preparedLight"><h3>출동 준비 자료 · 받은 시각의 사본</h3><p class="muted">${fmtDT(saved.preparedAt)} · ${saved.source==='server'?'서버에서 받은 자료':'이 기기에서 준비한 자료'} · 이후 변경 내용은 다시 받아야 반영돼요.</p><h4>보관한 신고 ${saved.reports.length}건</h4>${saved.reports.length?saved.reports.map(r=>`<p><b>${esc(r.issue||'신고')}</b> · ${esc(r.status||'')}<br>${esc(r.desc||'추가 내용 없음')}</p>`).join(''):'<p class="muted">준비한 작업·시설 범위에 보관한 신고가 없어요.</p>'}<h4>보관한 분전함·회로 연결</h4><p>분전함: ${asset(saved.cabinet)}<br>회로: ${asset(saved.circuit)}</p>${saved.link?.confirmationNote?`<p class="muted">연결 확인: ${esc(saved.link.confirmationNote)}</p>`:''}</div>`;
}
document.addEventListener('input',event=>{
  if(!draft)return;
  const el=event.target;
  if(el.matches?.('#iInsulation,#iLeakage,[data-inspection-reason]')){syncInspectionEvidence(draft);globalThis.DGIntegration?.scheduleDraft()}
  if(el.value?.trim()&&(el.getAttribute?.('aria-describedby')==='inspectionError'||el.id==='iMemo'&&$("#checks .inspection-error")))clearInspectionError();
});
function restoreDraft(id){const d=DRAFTS[id];if(!d)return false;draft=d;
  Object.entries(d.checks||{}).forEach(([k,v])=>document.querySelectorAll(`#checks [data-ck="${k}"]`).forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===v)));
  if(d.result)document.querySelectorAll("#resSeg button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.res===d.result));
  const m=$("#iMemo");if(m&&d.memo)m.value=d.memo;document.querySelectorAll('[data-inspection-reason]').forEach(el=>{el.value=d.checkReasons?.[el.dataset.inspectionReason]||'';el.hidden=!['uninspected','na'].includes(d.checks[el.dataset.inspectionReason])});for(const[k,id]of[['insulationResistance','iInsulation'],['leakageCurrent','iLeakage']]){const input=$("#"+id),reading=d.readings?.find(r=>r.kind===k);if(input&&reading)input.value=reading.value}suggestResult();renderPhotoStrip();toast("작성 중이던 점검 내용을 불러왔어요.");return true}
async function openLight(id){
  const l=byId(id);if(!l)return;
  draft={lightId:id,checks:{},checkReasons:{},readings:[],photo:null,photos:[],result:null};
  navRoute("light:"+id,()=>openLight(id));
  openSheet(`<div class="sheet-head st-${esc(l.status)}"><div><h3 style="font-size:19px">${kindBadge(l.kind)}${l.reg?`<span class="reg ${l.reg==="대장반영"?"ok":""}">${esc(l.reg)}</span>`:""}${esc(l.code)} <span class="chip">${esc(l.status)}</span></h3>
    <div class="muted">${esc(adongOf(l)||"")}${adongOf(l)!==l.dong?` · ${esc(l.dong)}`:""}${l.road?` · ${esc(l.road)}`:""} · ${esc(l.address)}</div><div class="muted">${esc(l.lampType||"")}${l.installedYear?` · ${esc(l.installedYear)}년 설치`:""}${l.poleNo?` · 전주 ${esc(l.poleNo)}`:""}${l.lampId?` · 관리ID ${esc(l.lampId)}`:""} · 마지막 점검 ${fmtD(l.lastInspected)}${PT_LAST[l.id]?` · 순찰 기록 ${fmtD(PT_LAST[l.id].at)}${PT_LAST[l.id].mark?` (${esc(PT_LAST[l.id].mark)})`:" · GPS 근접 통과(점등 미확인)"}`:""}</div></div>
    ${can("admin")?`<button class="btn ghost sm hact" data-ledit="${esc(l.id)}">정보 수정</button>`:""}<button class="x" aria-label="닫기" data-close>×</button></div>
    <div id="inspectionExtras"><details class="inspection-extra"><summary>대표 사진</summary>${repBox(l)}</details></div>
    ${posBox(l)}
    ${(()=>{const li=lightInfo(l);if(!li)return"";return `<div class="muted" style="margin:2px 0 6px">💡 예상 조명 반경 ${li.reach}m${li.on===0?" · 현재 꺼짐":li.on<1?" · 점검필요로 감쇠":""}${li.n1?` · 가장 가까운 등 ${esc(li.n1.code)} ${li.n1.d}m`:""}${li.gapNow?` · <span style="color:var(--warn)">이웃 등과 간격이 넓어요</span>`:""}${li.riskIfOut?` · <span style="color:var(--bad)">꺼지면 ${li.riskIfOut}개 구간이 어두워져요</span>`:""}</div>`})()}
    ${l.redoNote?`<div class="notice slim"><b>재점검 요청</b> ${esc(l.redoNote)}</div>`:""}
    ${preparedLightHTML(id)}
    ${(()=>{const rs=S.reports.filter(r=>r.lightId===l.id&&r.status!=="완료");return rs.length?`<div class="notice slim"><b>신고 ${rs.length}건</b> ${esc(rs[0].issue)}${rs[0].desc?` · ${esc(rs[0].desc.slice(0,40))}`:""} <span class="muted">${fmtD(rs[0].createdAt)}</span><button class="btn ghost sm" data-asec="inbox" style="margin-left:auto">신고함</button></div>`:""})()}
    ${l.removed?`<div class="muted" style="margin:2px 0 6px;color:var(--bad)">철거된 등으로 기록돼 있어요${l.removedAt?` (${fmtD(l.removedAt)})`:""}.</div>`:""}${l.note?`<div class="muted" style="margin:2px 0 6px">📝 ${esc(l.note)}</div>`:""}
    ${S.canWrite&&can("admin")?`<div class="split" style="margin:6px 0 4px;align-items:center"><span class="muted" title="점검 기록 없이 상태만 바꿔요(관리자)">상태 바꾸기</span>${LSTAT.filter(s=>s!==l.status).map(s=>`<button class="btn ghost sm" data-lstat="${s}">${s}</button>`).join("")}</div>`:""}
    <div class="subnav" id="lightNav"><button type="button" data-sjump="shCheck">점검표</button><button type="button" data-sjump="shRes">결과·사진</button><button type="button" data-sjump="shHist">이력</button><button type="button" data-sjump="shGal">사진 이력</button><button type="button" data-dossier="${esc(l.id)}" style="margin-left:auto;border-style:dashed">이력서 인쇄</button>${l.edits&&l.edits.length?`<button type="button" data-sjump="shEdit">변경 이력</button>`:""}</div>
    <h2 id="shCheck">점검표</h2>
    <div class="panel" id="checks">${CHECKS.map(([k,t,s])=>`<div class="check inspection-check"><div class="q">${t}<small>${s}</small></div><div class="pair inspection-outcomes" role="group" aria-label="${t}"><button class="g" data-ck="${k}" data-v="ok" aria-pressed="false">양호</button><button class="b" data-ck="${k}" data-v="bad" aria-pressed="false">불량</button><button data-ck="${k}" data-v="uninspected" aria-pressed="false">미실시</button><button data-ck="${k}" data-v="na" aria-pressed="false">해당 없음</button></div><input class="f-in inspection-reason" data-inspection-reason="${k}" aria-label="${t} 미실시·해당 없음 사유" maxlength="300" placeholder="미실시·해당 없음 사유 (또는 아래 공통 메모)" hidden></div>`).join("")}
      <div class="split"><button class="btn ghost sm" id="allOk">빈 ${CHECKS.length}개만 양호</button><button class="btn ghost sm" id="tiltBtn">등주 기울기 측정</button></div>
      <div id="tiltBox" hidden></div></div>
    <div class="panel"><h3>전기 측정값 (선택)</h3><p class="muted">실제로 측정한 값만 기록해요. 값만으로 합격 판정을 자동으로 내리지 않아요. 측정하지 못한 항목은 미실시로 남겨 주세요.</p><div class="grid2"><div><label class="f" for="iInsulation">절연저항 (MΩ)</label><input class="f-in" id="iInsulation" type="number" min="0" max="1000000000" step="any" placeholder="측정한 경우 입력"></div><div><label class="f" for="iLeakage">누설전류 (mA)</label><input class="f-in" id="iLeakage" type="number" min="0" max="1000000000" step="any" placeholder="측정한 경우 입력"></div></div></div>
    <label class="f" id="shRes">점검 결과</label>
    <div class="seg" id="resSeg">${["정상","점검필요","고장"].map(s=>`<button type="button" data-res="${s}" aria-pressed="false" aria-describedby="resHint" ${s==="정상"?"disabled":""}>${s}</button>`).join("")}</div>
    <p class="muted" id="resHint">빈 항목은 미실시로 남고, 모든 항목을 확인하면 정상 판정을 선택할 수 있어요.</p>
    <label class="f" for="iMemo">메모</label><textarea class="f-in" id="iMemo" placeholder="측정값, 조치 내용, 필요한 부품 등"></textarea>
    <label class="f">현장 사진 <span class="muted">최대 ${PHOTO_MAX}장 · 찍은 뒤 구분(전경·표찰·고장 부위·조치 전/후)을 고르고 빨간 펜으로 표시할 수 있어요</span></label><div class="photo-in"><button type="button" class="btn ghost sm" data-pick="iPhoto">사진 찍기</button><button type="button" class="btn ghost sm" data-pick="iPhotoLib">앨범에서 선택</button><input type="file" id="iPhoto" accept="image/*" capture="environment" hidden><input type="file" id="iPhotoLib" accept="image/*" multiple hidden></div><div class="pstrip" id="iPhotos"></div>
    ${S.canWrite&&can("inspect")?`<div class="sheet-foot inspection-foot"><div id="inspectionProgress" role="status">0/${CHECKS.length} 입력 · 점검할 항목을 선택하세요</div><div id="inspectionPending" role="status" hidden><span></span><button class="btn ghost sm" type="button" data-asec="outbox">대기함 보기</button></div><button class="btn sodium block" id="saveInsp">점검 결과 저장</button></div>`:""}
    <h2 id="shHist">점검 이력</h2><div id="histBox" class="muted">불러오는 중…</div>
    <h2 id="shGal">사진 이력 <span class="muted" id="galN"></span></h2><div id="galBox" class="muted">불러오는 중…</div>
    ${l.edits&&l.edits.length?`<h2 id="shEdit">정보 변경 이력</h2><div class="panel">${editHistory(l)}</div>`:""}`);
  restoreDraft(id);if(typeof refreshPendingStatus==="function")refreshPendingStatus();loadGallery(id);ensureRepPhotos(l).then(()=>refreshRepBox(id));posCheckStart(id);
  const historyOwner={draft,db,actor:S.me,namespace:globalThis.DGOffline?.namespace,nav:navGen()},historyCurrent=()=>historyOwner.draft===draft&&historyOwner.db===db&&historyOwner.actor===S.me&&historyOwner.namespace===globalThis.DGOffline?.namespace&&historyOwner.nav===navGen();
  try{
    let prepared=navigator.onLine===false?await globalThis.DGFieldKit?.forLight?.('inspections',id):null,rows;
    try{rows=prepared?prepared.rows:await listAllRecords("inspections",{where:[["lightId","==",id]],orderBy:[["date","desc"]]})}catch(error){if(['permission-denied','unauthenticated'].includes(String(error.code||'').replace(/^firestore\//,'')))throw error;prepared=await globalThis.DGFieldKit?.forLight?.('inspections',id);if(!prepared)throw error;rows=prepared.rows}
    const box=$("#histBox");if(!box||!historyCurrent())return;
    box.innerHTML=(prepared?`<p class="notice slim">출동 준비 자료 · ${fmtDT(prepared.preparedAt)}에 받은 최근 3건 범위예요. 전체 점검 이력은 연결 후 확인해 주세요.</p>`:'')+(rows.length?rows.map(i=>`<div class="hist st-${esc(i.result)}"><b>${fmtDT(i.date)}</b> <span class="chip">${esc(i.result)}</span> <span>${esc(S.names[i.inspector]||i.inspectorName||"점검자")}</span>${inspectionEvidenceHTML(i)}${typeof i.tiltDeg==="number"?`<div>등주 기울기 ${i.tiltDeg.toFixed(1)}°</div>`:""}${posChip(i)?`<div>${posChip(i)}</div>`:""}${inspectionFaults(i).length?`<div>불량: ${inspectionFaults(i).map(esc).join(", ")}</div>`:""}${i.memo?`<div>${esc(i.memo)}</div>`:""}${inspectionThumbs(i).length?`<div class="pgrid">${inspectionThumbs(i).map(t=>`<button type="button" data-pview="${esc(t.id)}"><img src="${esc(safeImageSrc(t.t))}" alt="${esc(t.label||"점검 사진")}" loading="lazy"><div class="lab">${esc(t.label||"")}</div></button>`).join("")}</div>`:i.photo?`<img class="thumb" src="${esc(safeImageSrc(i.photo))}" alt="점검 사진" style="max-height:200px">`:""}</div>`).join(""):prepared?"보관한 최근 점검 기록이 없어요.":"아직 점검 기록이 없어요.");
  }catch(e){const b=$("#histBox");if(b&&historyCurrent())b.textContent="기록을 불러오지 못했어요."}
}
function suggestResult(){
  if(!draft)return;
  const {checks}=draft,keys=CHECKS.map(([k])=>k);
  const {blank,skipped,bad,inspectionComplete,minimum,result}=DGInspectionCore.assess(checks,keys,draft.manual?draft.result:null);
  const answered=keys.length-blank.length;
  // A temporary mandatory escalation must not become a manual choice.
  if(draft.manual&&result!==draft.result)draft.manual=false;
  draft.result=answered||draft.manual?result:null;
  document.querySelectorAll("#checks [data-ck]").forEach(b=>b.setAttribute("aria-pressed",checks[b.dataset.ck]===b.dataset.v));
  document.querySelectorAll("#checks [data-inspection-reason]").forEach(el=>{el.hidden=!["uninspected","na"].includes(checks[el.dataset.inspectionReason])});
  document.querySelectorAll("#resSeg button").forEach(b=>{
    const choice=b.dataset.res;
    b.setAttribute("aria-pressed",choice===draft.result);
    b.disabled=(choice==="정상"&&minimum!=="정상")||(choice==="점검필요"&&minimum==="고장");
    b.setAttribute("aria-describedby","resHint");
  });
  const fill=$("#allOk");
  if(fill){fill.disabled=!blank.length;fill.textContent=blank.length?"빈 "+blank.length+"개만 양호":"빈 항목 없음"}
  const h=$("#resHint");
  if(h)h.textContent=minimum==="고장"?"점등·누전·등주 불량은 고장으로 저장돼요.":bad.length?"불량 항목이 있으면 정상으로 저장할 수 없어요.":!inspectionComplete?"빈 항목과 미실시는 사유가 필요해요. 정식 점검일은 갱신하지 않아요.":"확인한 항목과 현장 상황에 맞게 결과를 선택해 주세요.";
  const progress=$("#inspectionProgress");
  if(progress)progress.textContent=[answered+"/"+keys.length+" 입력",bad.length?"불량 "+bad.length:"",skipped.length?"미실시 "+skipped.length:"",draft.result||"판정 대기"].filter(Boolean).join(" · ");
}
function showInspectionError(input,message){
  if(!input)return;
  clearInspectionError();
  const note=document.createElement("p");note.id="inspectionError";note.className="inspection-error";note.setAttribute("role","alert");note.textContent=message;
  input.setAttribute("aria-invalid","true");input.setAttribute("aria-describedby",note.id);
  input.after(note);input.focus({preventScroll:true});input.scrollIntoView({block:"center",behavior:"instant"});
}
function clearInspectionError(){
  const note=$("#inspectionError");if(!note)return;
  const input=note.previousElementSibling;input?.removeAttribute("aria-invalid");input?.removeAttribute("aria-describedby");note.remove();
}

const INSPECTION_JOBS=new WeakMap(),INSPECTION_BUSY=new Set();
function inspectionDraftKey(d){return JSON.stringify({checks:d.checks,checkReasons:d.checkReasons||{},readings:d.readings||[],result:d.result,memo:(d.memo||"").trim().slice(0,1000),tilt:d.tilt,photo:d.photo,photos:d.photos||[]})}
function newInspectionJob(l,source){
  const d=JSON.parse(JSON.stringify(source)),now=Date.now();
  const id="insp-"+(globalThis.crypto&&crypto.randomUUID?crypto.randomUUID():now.toString(36)+Math.random().toString(36).slice(2));
  const evidence=DGInspectionCore.prepare(d,CHECKS.map(([key])=>key),S.me||'',now);
  const rec={lightId:l.id,code:l.code,dong:l.dong,date:now,...evidence,faults:CHECKS.filter(([k])=>d.checks[k]==="bad").map(([,t])=>t),memo:(d.memo||"").trim().slice(0,1000),inspector:S.me||null};
  if(typeof d.tilt==="number")rec.tiltDeg=d.tilt;
  if(d.pos){rec.pos={lat:+d.pos.lat.toFixed(6),lng:+d.pos.lng.toFixed(6),acc:d.pos.acc||0};if(typeof d.posDist==="number")rec.posDist=d.posDist}
  if(d.photo)rec.photo=d.photo;
  const photos=(d.photos||[]).map((ph,i)=>({id:id+"-p"+i,data:{lightId:l.id,code:l.code,dong:l.dong,inspId:id,label:ph.label,note:ph.note||"",data:ph.data,w:ph.w,h:ph.h,at:now,by:S.me||null,kind:"inspection"},thumb:ph.thumb}));
  if(photos.length){rec.thumbs=photos.map(p=>({id:p.id,label:p.data.label,t:p.thumb}));rec.photoN=photos.length}
  const reps=repSlots(l),fill=[];
  if(rec.inspectionComplete)for(const k of ["전경","표찰"]){const ph=photos.find(p=>p.data.label===k);if(!reps[k]&&ph){reps[k]={id:ph.id,at:now,by:S.me||null};fill.push(k)}}
  return{id,rec,photos,reps,fill,key:inspectionDraftKey(d),patch:null};
}
async function inspectionOperations(job,server=false){
  let current=arguments[2];if(current===undefined)try{current=await lightState(job.rec.lightId,server)}catch(e){if(server)throw e;current=byId(job.rec.lightId)||{}}
  const patch=DGInspectionCore.lightPatch(current||{},job.rec);
  const currentSlots=repSlots(current),reps={...currentSlots},fill=[];
  if(job.rec.inspectionComplete!==false)for(const slot of job.fill||[]){const target=job.reps[slot];if(!currentSlots[slot]||currentSlots[slot].id===target.id){reps[slot]=target;fill.push(slot)}}
  if(fill.length){const pending=Object.fromEntries(job.photos.map(p=>[p.id,p.data]));Object.assign(patch,await repPatchFor(reps,pending,fill));patch.updatedAt=Math.max(job.rec.date,current.updatedAt||current.lastInspected||0)}
  job.patch=patch;
  const proof=DGInspectionCore.proof(job.id,job.rec),measurements=DGInspectionCore.measurementProof(job.id,job.rec);
  return [...job.photos.map(p=>({path:"photos/"+p.id,data:p.data,merge:true})),{path:"inspections/"+job.id,data:job.rec,merge:true},...(proof?[{path:"inspectionDetails/"+job.id,data:proof,merge:true}]:[]),...(measurements?[{path:"inspectionMeasurements/"+job.id,data:measurements,merge:true}]:[]),...(Object.keys(patch).length?[{path:"lights/"+job.rec.lightId,data:patch,merge:true}]:[])];
}
async function commitInspectionJob(job){
  const database=db,firebaseBackend=FB,actor=S.me;
  const current=()=>db===database&&FB===firebaseBackend&&S.me===actor;
  const ensure=()=>{if(!current()||job.rec.inspector!==actor)throw Object.assign(new Error("계정 또는 저장소가 바뀌어 이전 점검을 저장하지 않았어요."),{code:"permission-denied"})};
  const value=snap=>snap&&snap.exists!==false&&typeof snap.data==="function"?snap.data()||null:null;
  ensure();
  if(firebaseBackend){
    await firebaseBackend.fs.runTransaction(async transaction=>{
      ensure();const snap=await transaction.get(firebaseBackend.fs.doc("lights/"+job.rec.lightId));ensure();
      const ops=await inspectionOperations(job,true,value(snap)||{});ensure();
      for(const op of ops)transaction.set(firebaseBackend.fs.doc(op.path),op.data,{mergeFields:Object.keys(op.data)});
    });
  }else if(typeof database.commitMany==="function"){
    for(let attempt=0;;attempt++){
      ensure();const observed=value(await database.doc("lights/"+job.rec.lightId).get());ensure();
      const ops=await inspectionOperations(job,false,observed||{});ensure();
      const expected=ops.some(op=>op.path==="lights/"+job.rec.lightId)?{["lights/"+job.rec.lightId]:observed?{document:observed}:null}:{};
      try{await database.commitMany(ops,{expected});break}catch(error){if(error.code!=="conflict"||attempt>=3)throw error}
    }
  }else{
    const ops=await inspectionOperations(job);ensure();
    for(const op of ops){ensure();if(op.path.startsWith("lights/"))await patchLight(job.rec.lightId,op.data,job.id+"-light");else{
      const ref=database.doc(op.path),snap=await ref.get();ensure();if(value(snap))await ref.update(op.data);else await ref.set(op.data);
    }}
  }
  if(current())for(const ph of job.photos)GAL[ph.id]={id:ph.id,...ph.data};
}

/* Replaced at startup by app/legacy-bridge.js (DGIntegration.saveInspection, through the outbox). Kept only as the
   pre-bridge reference; change the bridge version. */
async function saveInspection(){
  const source=draft;if(!source)return;const l=byId(source.lightId);if(!l)return;
  if(INSPECTION_BUSY.has(l.id)){toast("이 등의 점검 결과를 저장 중이에요.");return}
  let job=INSPECTION_JOBS.get(source);
  if(!job){const done=Object.keys(source.checks).length;
    if(done<CHECKS.length){const left=CHECKS.length-done;if(!await dgConfirm(`점검표 ${left}개 항목이 비어 있어요. 미실시로 기록하며 정식 점검일은 갱신하지 않아요. 사유를 메모에 적었나요?`,{ok:"미실시로 기록하고 저장",cancel:"돌아가기"}))return;CHECKS.forEach(([k])=>{if(!source.checks[k])source.checks[k]="uninspected"});if(!source.result)suggestResult()}
    if(!source.result){toast("점검 결과를 선택해 주세요.");return}
    source.memo=($("#iMemo")||{}).value??source.memo??"";
    job=newInspectionJob(l,source);INSPECTION_JOBS.set(source,job);
  }
  const btn=$("#saveInsp");if(btn){btn.disabled=true;btn.textContent="저장 중…"}
  INSPECTION_BUSY.add(l.id);DRAFTS[l.id]=source;
  const ok=await write(()=>commitInspectionJob(job),job.fill.length?`점검 결과를 저장했어요. ${job.fill.map(k=>"'"+k+"'").join("·")} 사진을 대표 사진으로 넣었어요.`:"점검 결과를 저장했어요.");
  INSPECTION_BUSY.delete(l.id);
  if(ok){INSPECTION_JOBS.delete(source);
    if(draft===source&&$("#iMemo"))source.memo=$("#iMemo").value;
    const unchanged=inspectionDraftKey(source)===job.key;
    if(unchanged&&DRAFTS[l.id]===source)delete DRAFTS[l.id];
    if(draft===source&&unchanged){draft=null;closeSheet()}
    else if(!unchanged)toast("점검 결과를 저장했어요. 이후 수정한 내용은 초안으로 유지돼요.");
    render();
  }
  if(draft===source){const current=$("#saveInsp");if(current){current.disabled=false;current.textContent="점검 결과 저장"}}
}

/* ---------- events ---------- */
document.addEventListener("click",async e=>{
  const rc=e.target.closest("[data-repconf]");
  if(rc){e.preventDefault();e.stopPropagation();const ctx=rc.dataset.ctx||"list";const id=rc.dataset.repconf;
    const cands=ctx==="ar"?arNear().slice(0,6).map(x=>x.l.id):ctx==="patrol"?pt.ahead.map(a=>a.l.id):ctx==="scan"?[...document.querySelectorAll("#liveRes [data-livecand]")].map(b=>b.dataset.livecand):(S.near&&S.pos?filtered().slice(0,6).map(l=>l.id):[]);
    repConfirm(id,ctx,cands);return}
  if(e.target.closest("#cmpSheet .strip img")){const f=e.target.closest("figure");const l=byId(CMP.id);if(l&&f){openRepPhoto(l.id,f.dataset.slot)}return}
  const t=e.target.closest("button,circle");if(!t)return;
  if(t.id==="coordinateQueue"){if(need("inspect"))openCoordinateQueue();return}
  if(t.id==="coordinateMore"){COORD_QUEUE.show+=60;openCoordinateQueue();return}
  if(t.hasAttribute("data-ptplan")){await ptLaunchPlan();return}
  if(t.hasAttribute("data-ptnext")){await ptLaunchCarryover();return}
  if(t.hasAttribute("data-ptcarry")){await ptCarryTargets();return}
  if(t.id==="cmpX"){repConfirmClose();return}
  if(t.id==="cmpYes"){repConfirmYes();return}
  if(t.id==="cmpNo"){repConfirmNext();return}
  if(t.dataset.tab){navTabSwitch(t.dataset.tab);render();window.scrollTo(0,0);return}
  if(t.dataset.close!==undefined){if(pt.on&&(pt.passed.size||pt.marks.length||pt.spots.length)){ptFinish();return}closeSheet();return}
  if(t.dataset.light){openLight(t.dataset.light);return}
  if(t.dataset.stat){S.stat=S.stat===t.dataset.stat?null:t.dataset.stat;S.limit=60;render();return}
  if(t.id==="moreList"){S.limit+=100;render();return}
  if(t.id==="rmMore"){S.rmlimit=(S.rmlimit||60)+100;openAdminSection("removed");return}
  if(t.closest("[data-openremoved]")){S.rmq=S.q.trim();S.tab="admin";render();openAdminSection("removed");return}
  if(t.id==="clearFilters"){S.stat=null;S.dong="전체";S.kind="전체";S.q="";S.limit=60;render();return}
  if(t.id==="nearSort"){nearToggle();return}
  if(t.id==="filterBtn"){S.filterOpen=!S.filterOpen;render();return}
  if(t.id==="filterDone"){S.filterOpen=false;render();return}
  if(t.id==="filterReset"){S.dong="전체";S.kind="전체";S.stat=null;S.mine=false;S.limit=60;render();return}
  if(t.dataset.fclear){const k=t.dataset.fclear;if(k==="dong")S.dong="전체";else if(k==="kind")S.kind="전체";else if(k==="mine"){S.mine=false;try{localStorage.setItem("dg-mine","0")}catch(e){}}else S.stat=null;S.limit=60;render();return}
  if(t.id==="rvRun"){runLightingReview();return}
  if(t.dataset.rvmode){S.rvMode=t.dataset.rvmode;invalidateLightingReview("검토 방식이 바뀌었어요.");render();return}
  if(t.id==="rvRoads"){if(t.dataset.refetch&&!need("admin"))return;t.disabled=true;t.textContent="받는 중…";const st=$("#rvRoadsStat");invalidateLightingReview("도로망을 갱신하고 있어요.");roadsLoad(m=>{if(st)st.textContent=m},{refresh:!!t.dataset.refetch}).then(r=>{S.rvMode="roads";invalidateLightingReview("도로망이 바뀌었어요.");S.rvRoadsStat="";toast(r.shareFailed?"이 기기에서 도로망을 갱신했어요. 다른 기기와의 공유는 실패했어요.":`도로 ${r.ways.length.toLocaleString()}개를 불러왔어요.`);render()}).catch(e=>{if(e.message==="road-load-superseded")return;S.rvRoadsStat="도로망을 받지 못했어요. 네트워크를 확인하고 다시 시도하세요. (OpenStreetMap 서버 응답 없음)";render()});return}
  if(t.id==="rvMore"){S.review.show+=30;render();return}
  if(t.hasAttribute("data-rvback")){if(navDepth()>1&&navTop().key==="rvmap")closeSheet();else returnLightingReview();return}
  if(t.dataset.rvpage!==undefined){openReviewMap("all",+t.dataset.rvpage);return}
  if(t.dataset.rvpagesize!==undefined){const v=t.dataset.rvpagesize;S.rvMapPageSize=v==="all"?"all":+v;openReviewMap("all",0);return}
  if(t.hasAttribute("data-rvclear")){S.rvQuery="";S.rvEvidence="all";S.rvSort="priority";if(S.review)S.review.show=20;for(const[id,value]of [["rvQuery",""],["rvEvidence","all"],["rvSort","priority"]]){const el=document.getElementById(id);if(el)el.value=value}render();return}
  if(t.dataset.rvmap!==undefined){openReviewMap(t.dataset.rvmap);return}
  if(t.dataset.rvreg){reviewToForm(t.dataset.rvreg);return}
  if(t.id==="csv4"){exportReviewCSV();return}
  if(t.id==="workRetry"){if(!todayStrip.loading){todayStrip.at=0;todayStrip.failed=false;render();$("#workCounts [data-work-shortcut]")?.focus({preventScroll:true})}return}
  if(t.dataset.workShortcut){if(S.canWrite&&can("inspect")&&window.DGOperations){DGOperations.applyShortcut(t.dataset.workShortcut,DEV.field);openAdminSection("works")}return}
  if(t.dataset.asec){if(t.dataset.irunreviewed!==undefined){IR.period=0;IR.only=true;IR.result="전체";IR.who="전체";if(!IR.more&&!IR.loading&&S.insp.length>=40)inspLoadMore()}openAdminSection(t.dataset.asec);return}
  if(t.id==="sync"){if(can("inspect")&&ADMIN_SECTIONS.outbox)openAdminSection("outbox");else toast(t.title||"동기화 상태");return}
  if(t.dataset.devmodeOpen!==undefined){devModeChoose();return}
  if(t.closest("[data-verinfo]")){openVersionInfo();return}
  if(t.closest("[data-myrole]")){openMyRole();return}
  if(t.closest("[data-vercheck]")){verCheck();return}
  if(t.closest("[data-vercopy]")){(async()=>{const txt=verText();try{await navigator.clipboard.writeText(txt);toast("버전 정보를 복사했어요")}catch(e){await dgPrompt("아래 내용을 길게 눌러 복사해 주세요.",{title:"버전 정보",value:txt,multiline:true})}})();return}
  if(t.dataset.camstart!==undefined){startCam();return}
  if(t.id==="openOnly"){S.stat=S.stat&&S.stat!=="정상"?null:"__open";S.limit=60;render();return}
  if(t.dataset.kind&&t.closest("#kindFilter")){S.kind=t.dataset.kind;S.limit=60;render();return}
  if(t.dataset.kind&&t.closest("#mapKind")){gmapKind=t.dataset.kind;document.querySelectorAll("#mapKind button").forEach(b=>b.setAttribute("aria-pressed",b===t));mapApplyFilters();return}
  if(t.dataset.mstat&&t.closest("#mapStat")){GM.status=t.dataset.mstat;document.querySelectorAll("#mapStat button").forEach(b=>b.setAttribute("aria-pressed",b===t));mapApplyFilters();return}
  if(t.dataset.legend&&t.closest("#mapLegend")){if(GM.hidden.has(t.dataset.legend))GM.hidden.delete(t.dataset.legend);else GM.hidden.add(t.dataset.legend);t.setAttribute("aria-pressed",String(!GM.hidden.has(t.dataset.legend)));t.title=GM.hidden.has(t.dataset.legend)?"다시 보이기":"잠시 숨기기";mapApplyFilters();return}
  if(t.id==="mapCluster"){
    GM.cluster=!GM.cluster;
    try{localStorage.setItem("dg_mapCluster",GM.cluster?"1":"0")}catch(e){}
    t.setAttribute("aria-pressed",String(GM.cluster));
    $("#mapMarkerHint").textContent=mapMarkerHint();
    toast(GM.cluster?"묶어 보기를 켰어요.":"대장 좌표에 개별 표시해요. 추정 위치도 포함됩니다.");
    drawMapMarkers();if(GM.sel){GM.group=GM.groups.get(GM.sel)||null;const selected=byId(GM.sel);if(selected)$("#mapCard").innerHTML=mapCardHtml(selected)}return;
  }
  if(t.dataset.maphit){mapFocus(t.dataset.maphit);return}
  if(t.id==="mapNear"){mapNear();return}
  if(t.dataset.mapCardclose!==undefined){hideMapCard(true);return}
  if(t.dataset.mapChoice){showMapCard(t.dataset.mapChoice,true);return}
  if(t.dataset.mapGroup!==undefined){showMapGroup(GM.group||[]);return}
  if(t.dataset.mapRoute){mapRoute(t.dataset.mapRoute);return}
  if(t.dataset.mapMove&&t.closest("#mapCard")){mapMoveStop(t.dataset.id,t.dataset.mapMove);return}
  if(t.dataset.kind&&t.closest("#arKind")){ar.kind=t.dataset.kind;document.querySelectorAll("#arKind button").forEach(b=>b.setAttribute("aria-pressed",b===t));arList();arDraw();return}
  if(t.dataset.ck&&draft){draft.checks[t.dataset.ck]=t.dataset.v;clearInspectionError();suggestResult();return}
  if(t.id==="allOk"&&draft){for(const [key] of CHECKS)if(!draft.checks[key])draft.checks[key]="ok";clearInspectionError();suggestResult();return}
  if(t.dataset.res&&draft&&!t.disabled){draft.result=t.dataset.res;draft.manual=true;suggestResult();return}
  if(t.id==="saveInsp"){if(need("inspect"))saveInspection();return}
  if(t.id==="fbSignIn"){fbSignIn();return}
  if(t.id==="fbSignOut"){fbSignOut();return}
  if(t.id==="fbRetry"){location.reload();return}
  if(t.id==="pwaInstall"){if(PWA.prompt){PWA.prompt.prompt();PWA.prompt.userChoice.then(r=>{if(r.outcome==="accepted"){PWA.canInstall=false;PWA.prompt=null;render()}})}return}
  if(t.id==="pwaDismiss"){PWA.canInstall=false;PWA.iosHint=false;try{localStorage.setItem("dg-pwa-dismiss",String(Date.now()))}catch(e){}render();return}
  if(t.id==="pwaReload"||t.dataset.updapply!==undefined){DongguPWA.applyUpdate();return}
  if(t.id==="updRecheck"){const r=await updateItems();if(!r.lose.length){closeSheet("all");DongguPWA.applyUpdate()}else updateSheet(r);return}
  if(t.dataset.updgo){const g=t.dataset.updgo;if(g==="outbox"){openAdminSection("outbox");return}if(g==="patrol"){closeSheet("all");return}if(g.startsWith("light:")){openLight(g.slice(6));return}closeSheet();return}
  if(t.id==="ptCoverageRetry"){loadPatrolCoverage();return}
  if(t.id==="themeBtn"){const cur=document.documentElement.dataset.theme||"auto";const next=cur==="auto"?"dark":cur==="dark"?"light":"auto";try{localStorage.setItem("dg-theme",next)}catch(e){}applyTheme(next);toast(`화면을 ${next==="auto"?"자동":next==="dark"?"야간":"주간"}으로 바꿨어요.`);return}
  if(t.id==="claimAdmin"){if(FB){toast("최초 관리자는 승인된 사용자 ID로 서버 초기 설정 도구에서 지정합니다.");return}if(rolesReady()){toast("이미 관리자가 있어요.");render();return}setRole(S.me,"admin").then(()=>{if(FB)db.collection("meta").doc("setup").set({at:Date.now(),by:S.me}).catch(()=>{})});return}
  if(t.dataset.roledong){S.roleDongEdit=S.roleDongEdit===t.dataset.roledong?null:t.dataset.roledong;render();return}
  if(t.dataset.rdtoggle){if(!need("admin"))return;const r=S.roles.find(x=>x.id===t.dataset.rdtoggle);if(!r)return;const cur=Array.isArray(r.dongs)?r.dongs.slice():[];let next;if(t.dataset.v==="*")next=[];else next=cur.includes(t.dataset.v)?cur.filter(x=>x!==t.dataset.v):[...cur,t.dataset.v];r.dongs=next;setRoleDongs(r.id,next);render();return}
  if(t.id==="mineBtn"){S.mine=!S.mine;try{localStorage.setItem("dg-mine",S.mine?"1":"0")}catch(e){}S.limit=60;render();return}
  if(t.dataset.roledel){if(!need("admin"))return;const r=S.roles.find(x=>x.id===t.dataset.roledel);if(r&&r.role==="admin"&&S.roles.filter(x=>x.role==="admin").length<=1){toast("마지막 관리자는 뺄 수 없어요.");return}if(!await dgConfirm("이 사용자의 역할을 빼면 주민으로 취급돼요.",{title:"역할을 뺄까요?",ok:"역할 빼기",danger:true}))return;write(()=>db.doc("roles/"+t.dataset.roledel).delete(),"역할을 뺐어요.");return}
  if(t.id==="roleAdd"){if(!need("admin"))return;const id=$("#roleAddId").value.trim();if(!id){toast("사용자 ID를 넣어 주세요.");return}setRole(id,$("#roleAddRole").value);return}
  if(t.id==="tiltBtn"){startTilt();return}
  if(t.id==="tiltKeep"){keepTilt();return}
  if(t.id==="tiltZero"){zeroTilt();return}
  if(t.id==="tiltStop"){stopTilt();return}
  if(t.dataset.lstat&&draft){if(!need("admin"))return;const id=draft.lightId,to=t.dataset.lstat,now=Date.now();if(await write(()=>patchLight(id,{status:to,statusAt:now,updatedAt:now}),`${to}(으)로 변경했어요.`))closeSheet();return}
  if(t.dataset.issue){document.querySelectorAll("#issueSeg button").forEach(b=>b.setAttribute("aria-pressed",b===t));return}
  if(t.id==="sendReport"){sendReport(t);return}
  if(t.dataset.rstat){if(!need("admin"))return;const to=t.dataset.to,r=S.reports.find(x=>x.id===t.dataset.rstat);
    if(to==="완료"&&r){const work=r.workId&&window.DGOperations&&(DGOperations.state.orders||[]).find(w=>w.id===r.workId&&!["completed","verified","cancelled"].includes(w.status));
      const lines=[r.contact?"신고자 연락처를 지워요. 되돌릴 수 없어요(처리 결과를 먼저 안내했는지 확인하세요).":"",work?"연결된 보수 작업이 아직 끝나지 않았어요.":""].filter(Boolean);
      if(lines.length&&!await dgConfirm(lines.join("\n"),{title:"신고를 완료로 바꿀까요?",ok:"완료로 변경",cancel:"취소",danger:!!r.contact}))return}
    write(()=>db.doc("reports/"+t.dataset.rstat).update({status:to,updatedAt:Date.now(),...(to==="완료"?{contact:""}:{})}),`신고를 ${to}(으)로 변경했어요.`);return}
  if(t.dataset.tofault){if(!need("admin"))return;const r=S.reports.find(x=>x.id===t.dataset.tofault);if(!r)return;write(async()=>{const now=Date.now();await patchLight(r.lightId,{status:"고장",statusAt:now,updatedAt:now});if(r.status==="접수")await db.doc("reports/"+r.id).update({status:"처리중",updatedAt:Date.now()})},"가로등을 고장으로 등록했어요.");return}
  if(t.id==="addLight"){if(need("inspect"))addLight();return}
  if(t.dataset.regset){if(!need("admin"))return;const to=t.dataset.to;write(()=>patchLight(t.dataset.regset,{reg:to,regAt:Date.now(),updatedAt:Date.now()}),`'${to}'(으)로 바꿨어요.`);return}
  if(t.dataset.reglink){if(need("admin"))regLink(t.dataset.reglink);return}
  if(t.dataset.regdel){if(!need("admin"))return;const l=byId(t.dataset.regdel);if(!l)return;if(!await dgConfirm(`${l.code} 미등록 항목을 삭제해요. 되돌릴 수 없어요.`,{title:"삭제할까요?",ok:"삭제",danger:true}))return;write(()=>deleteLight(l.id),"삭제했어요.");return}
  if(t.dataset.platefix){if(need("inspect"))plateFix(t.dataset.platefix);return}
  if(t.dataset.ir){IR[t.dataset.ir]=t.dataset.ir==="period"?+t.dataset.v:t.dataset.v;IR.show=30;render();return}
  if(t.id==="irMore"){IR.show+=30;render();return}
  if(t.id==="irLoad"){inspLoadMore();render();return}
  if(t.id==="repRefresh"){REP.err="";REP.data=null;repLoad();return}
  if(t.dataset.ichk){if(need("admin"))inspReview(t.dataset.ichk,false);return}
  if(t.dataset.iredo){if(need("admin"))inspReview(t.dataset.iredo,true);return}
  if(t.dataset.sjump){const el=document.getElementById(t.dataset.sjump),sh=$("#sheet");if(el&&sh){const h=$("#sheet .sheet-head"),n=$("#sheet .subnav");sh.scrollTo({top:el.offsetTop-((h?h.offsetHeight:0)+(n?n.offsetHeight:0)+8),behavior:"smooth"})}return}
  if(t.dataset.pdel){if(draft&&draft.photos){draft.photos.splice(+t.dataset.pdel,1);renderPhotoStrip()}return}
  if(t.dataset.pedit){const ph=draft&&draft.photos&&draft.photos[+t.dataset.pedit];if(ph)editPhotoMeta(ph);return}
  if(t.dataset.pview){openPhotoViewer(t.dataset.pview);return}
  if(t.dataset.repview){openRepPhoto(t.dataset.repview,t.dataset.slot);return}
  if(t.dataset.fdclear){const key=t.dataset.fdclear;fdClear(key).then(()=>{window.__nPhoto=null;window.__nAcc=null;if(navFamily(key)==="asec")openAdminSection(key.slice(5));else if(navFamily(key)==="ledit")openLightEdit(key.slice(6))});return}
  if(t.id==="posAgain"){if(PK.id)posCheckStart(PK.id);return}
  if(t.id==="posFix"){if(!need("inspect"))return;posFix();return}
  if(t.id==="posMapBtn"){if(PK.map){$("#posMap").hidden=true;PK.map.remove();PK.map=null;t.textContent="지도 보기"}else{posMapShow();t.textContent="지도 닫기"}return}
  if(t.dataset.posapply){if(!need("admin"))return;posApplySuggest(t.dataset.posapply);return}
  if(t.dataset.posdrop){if(!need("admin"))return;const id=t.dataset.posdrop;write(()=>patchLight(id,{posSuggest:null,updatedAt:Date.now()}),"좌표 제안을 지웠어요.").then(ok=>{if(ok){if($("#leSave"))openLightEdit(id);else openLight(id)}});return}
  if(t.dataset.repshoot){if(!need("inspect"))return;const box=t.closest("#repBox");if(!box)return;repTarget={id:box.dataset.id,slot:t.dataset.repshoot};const inp=box.querySelector(t.dataset.lib?"#repPhotoLib":"#repPhoto");if(inp){inp.value="";inp.click()}return}
  if(t.dataset.repclear){if(!need("inspect"))return;const box=t.closest("#repBox");if(!box)return;const id=box.dataset.id;clearRepPhoto(id,t.dataset.repclear).then(ok=>{if(ok)setTimeout(()=>refreshRepBox(id),60)});return}
  if(t.dataset.pcmp){openPhotoCompare(t.dataset.pcmp);return}
  if(t.dataset.psheet){openPhotoSheet(t.dataset.psheet);return}
  if(t.id==="psPrint"||t.id==="repPrint"){printSheet(t);return}
  if(t.dataset.rep){REP[t.dataset.rep]=t.dataset.v;REP.err="";render();return}
  if(t.dataset.repph){REP_PH[t.dataset.repph]=t.dataset.v;REP_PH.page=0;render();return}
  if(t.dataset.repphPage!==undefined){REP_PH.page=+t.dataset.repphPage;render();return}
  if(t.id==="repPhotosRetry"){for(const[id,doc]of Object.entries(REP_PH.docs))if(doc.missing)delete REP_PH.docs[id];render();return}
  if(t.id==="csv7"){exportReportCSV();return}
  if(t.id==="bkExport"){if(need("admin"))backupExport();return}
    if(t.id==="bkImport"){if(need("admin"))backupImport();return}
    if(t.id==="bkPreview"){if(need("admin"))backupPreview();return}
  if(t.id==="csv8"){exportReportsCSV();return}
  if(t.id==="ibAdd"){if(need("inspect"))addInboxReport(t);return}
  if(t.id==="ibMore"){IB.show+=30;render();return}
  if(t.dataset.rmap){const r=S.reports.find(x=>x.id===t.dataset.rmap);if(r&&typeof r.lat==="number")openMap("custom",{pts:S.lights.filter(l=>typeof l.lat==="number"&&distM(r,l)<=150).concat([{id:"rp",code:"신고 위치",status:"고장",kind:"신고",lat:r.lat,lng:r.lng,dong:"",address:r.desc||""}]),title:`신고 위치 · ${r.code||r.issue}`});return}
  if(t.id==="ibImport"){if(need("inspect"))importCitizenReports();return}
  if(t.dataset.ibissue){document.querySelectorAll("#ibIssue button").forEach(b=>b.setAttribute("aria-pressed",b===t));return}
  if(t.dataset.dongv){S.dongLegal=t.dataset.dongv==="l";render();return}
  if(t.dataset.qrsize){QR.size=t.dataset.qrsize;render();return}
  if(t.id==="repShare"){navigator.share({title:"가로등 점검 요약",text:repSummaryText()}).catch(()=>{});return}
  if(t.dataset.dossier){openLightDossier(t.dataset.dossier);return}
  if(t.dataset.ledit){if(need("admin"))openLightEdit(t.dataset.ledit);return}
  if(t.id==="leGps"){
    if(!navigator.geolocation){toast("위치를 사용할 수 없어요. 지도에서 핀을 끌거나 좌표를 직접 입력해 주세요.");return}
    t.disabled=true;t.textContent="위치 확인 중…";
    const finish=()=>{if(t.isConnected){t.disabled=false;t.textContent="현재 위치로"}};
    navigator.geolocation.getCurrentPosition(p=>{
      if(!t.isConnected){finish();return}
      const quality=positionQuality(p);
      if(!quality.ok){const msg=`PC·네트워크 위치는 오차 ${quality.label}로 부정확할 수 있어요. 기존 좌표를 유지했어요. 지도에서 핀을 옮겨 주세요.`;const hint=$("#leAcc");if(hint)hint.textContent=msg;toast("위치 정확도가 낮아 좌표를 바꾸지 않았어요.");finish();return}
      $("#leLat").value=p.coords.latitude.toFixed(6);$("#leLng").value=p.coords.longitude.toFixed(6);
      const hint=$("#leAcc");if(hint)hint.textContent=`브라우저 위치 ${quality.label}로 입력했어요. 실제 설치 지점인지 지도를 확인해 주세요.`;
      for(const id of ["leLat","leLng"])$("#"+id).dispatchEvent(new Event("input",{bubbles:true}));
      leMoveMarker();finish();
    },err=>{if(t.isConnected){const hint=$("#leAcc");if(hint)hint.textContent=positionErrorText(err);toast(positionErrorText(err))}finish()}, {enableHighAccuracy:true,timeout:15000,maximumAge:0});return
  }
  if(t.id==="leReset"){const l=byId(t.dataset.id);if(!l)return;$("#leLat").value=typeof l.lat==="number"?l.lat.toFixed(6):"";$("#leLng").value=typeof l.lng==="number"?l.lng.toFixed(6):"";$("#leAcc").textContent="원래 좌표로 되돌림";leMoveMarker();return}
  if(t.id==="leSave"){if(need("admin"))saveLightEdit(t.dataset.id,t);return}
  if(t.id==="leUndo"){if(need("admin"))undoLightEdit(t.dataset.id);return}
  if(t.id==="csv5"){exportEditsCSV();return}
  if(t.dataset.mapone){const l=byId(t.dataset.mapone);if(l)openMap("one",l);return}
  if(t.id==="csv3"){exportPendingCSV();return}
  if(t.id==="regMapPickBtn"){regPickToggle();return}
  if(t.id==="gps"){
    if(!navigator.geolocation){const msg="브라우저 위치 기능을 사용할 수 없어요. 지도에서 위치를 선택해 주세요.";const hint=$("#regLocHelp");if(hint)hint.textContent=msg;toast(msg);return}
    t.disabled=true;t.textContent="위치 확인 중…";
    const finish=()=>{if(t.isConnected){t.disabled=false;t.textContent="현재 위치 넣기"}};
    navigator.geolocation.getCurrentPosition(p=>{
      if(!t.isConnected){finish();return}
      const q=positionQuality(p), hint=$("#regLocHelp");
      if(!q.ok){const msg=`브라우저 추정 위치 오차 ${q.label}: 좌표를 입력하지 않았어요. 지도에서 설치 지점을 선택해 주세요.`;if(hint)hint.textContent=msg;toast("정확도가 낮아 위치 입력을 중단했어요.");finish();return}
      $("#nLat").value=p.coords.latitude.toFixed(6);$("#nLng").value=p.coords.longitude.toFixed(6);window.__nAcc=q.acc;
      for(const id of ["nLat","nLng"])$("#"+id).dispatchEvent(new Event("input",{bubbles:true}));
      if(regPickMap){regPickMark(p.coords.latitude,p.coords.longitude);regPickMap.panTo([p.coords.latitude,p.coords.longitude])}
      if(hint)hint.textContent=`현재 위치 추정값 ${q.label}을 입력했어요. 저장 전 실제 설치 지점과 맞는지 확인하세요.`;
      finish();
    },err=>{if(t.isConnected){const msg=positionErrorText(err);const hint=$("#regLocHelp");if(hint)hint.textContent=msg;toast(msg)}finish()},{enableHighAccuracy:true,timeout:15000,maximumAge:0});return
  }
  if(t.id==="csv"||t.id==="csv2"){exportCSV(t.id==="csv")}
  if(t.dataset.pick){const inp=document.getElementById(t.dataset.pick);if(inp){inp.value="";inp.click()}return}
  if(t.dataset.scan){openScanner(t.dataset.scan);return}
  if(t.id==="arBtn"){openAR();return}
  if(t.id==="ptBtn"){if(need("inspect")&&await patrolStartOk()&&await patrolHere())openPatrol();return}
  if(t.dataset.ptmark){ptMark(t.dataset.ptmark);return}
  if(t.dataset.ptsel){pt.sel=pt.sel===t.dataset.ptsel?null:t.dataset.ptsel;ptDraw(true);return}
  if(t.dataset.ptshowchecked!==undefined){pt.showChecked=!pt.showChecked;ptDraw(true);return}
  if(t.dataset.ptlogfilter){pt.historyFilter=t.dataset.ptlogfilter;pt.historyLimit=10;ptDraw(true);return}
  if(t.id==="ptHistoryMore"){pt.historyLimit=Math.min(500,pt.historyLimit+10);ptDraw(true);return}
  if(t.dataset.ptdrop){if(pt.on&&$("#ptHistory")?.open&&!await dgConfirm("이 순찰 기록을 빼고 다시 확인할까요?",{ok:"빼기",cancel:"그대로 두기"}))return;pt.marks=pt.marks.filter(m=>m.id!==t.dataset.ptdrop);if($("#ptSumm"))ptSummary();else ptDraw(true);return}
  if(t.id==="ptUndo"){ptUndoLast();return}
  if(t.id==="ptVoice"){pt.voice=!pt.voice;t.setAttribute("aria-pressed",pt.voice);if(pt.voice)ptSay("음성 안내를 켰어요.");return}
  if(t.id==="ptPause"){pt.paused=!pt.paused;t.textContent=pt.paused?"계속":"일시정지";t.setAttribute("aria-pressed",pt.paused);return}
  if(t.id==="ptEnd"){if(await ptEndOk())ptFinish();return}
  if(t.id==="ptSave"){if(need("inspect"))ptSave(t);return}
  if(t.id==="ptContinue"){ptContinue();return}
  if(t.id==="ptDiscard"){if((pt.marks.length||pt.spots.length)&&!await dgConfirm("표시한 내용을 저장하지 않고 끝낼까요?",{ok:"저장 없이 끝내기",cancel:"돌아가기",danger:true}))return;ptReset();closeSheet();return}
  if(t.dataset.ptmap){openPatrolMap(t.dataset.ptmap);return}
  if(t.dataset.ptspot){ptSpot();return}
  if(t.dataset.ptspotdel){if(pt.on&&$("#ptHistory")?.open&&!await dgConfirm("이 어두운 지점 기록을 뺄까요?",{ok:"빼기",cancel:"그대로 두기"}))return;pt.spots.splice(+t.dataset.ptspotdel,1);if($("#ptSumm"))ptSummary();else ptDraw(true);return}
  if(t.dataset.ptspotobserve!==undefined){const i=+t.dataset.ptspotobserve,sp=pt.spots[i];if(!sp||!need("inspect"))return;if(!pt.sessionId)pt.sessionId=DGData.newId("patrol-session");DGLighting.openObservation({lat:sp.lat,lng:sp.lng,observedAt:sp.at,level:"dark",label:"순찰 중 어두운 지점",note:"순찰 기록 · GPS ±"+sp.acc+"m"+(sp.near?" · "+sp.near+" 근처":""),originKind:"patrol",originId:pt.sessionId,originPointId:String(i),positionAccuracy:sp.acc}).catch(error=>toast(error.message));return}
  if(t.dataset.ptspotform){const sp=pt.spots[+t.dataset.ptspotform];if(!sp)return;S.tab="admin";render();openAdminSection("reg");const la=$("#nLat");if(!la){toast("등록 권한이 없어요.");return}la.value=sp.lat;$("#nLng").value=sp.lng;$("#nAddr").value=`순찰 중 어두운 지점${sp.near?` (${sp.near} 근처 ${sp.nearD}m)`:""}`;$("#nNote").value=`야간 순찰 ${fmtDT(sp.at)} 어두운 지점, GPS ±${sp.acc}m`;const el=document.getElementById("sec-reg");if(el)window.scrollTo({top:el.getBoundingClientRect().top+window.scrollY-64,behavior:"smooth"});return}
  if(t.id==="ptListen"){ptListen(!pt.listen);return}
  if(t.dataset.ptview){ptView(t.dataset.ptview);return}
  if(t.id==="ptMapFollow"){pt.mapFollow=true;t.setAttribute("aria-pressed","true");if(pt.map&&pt.pos)pt.map.setView([pt.pos.lat,pt.pos.lng],Math.max(pt.map.getZoom(),17));if(pt.map)ptMapDraw(true);return}
  if(t.id==="ptMapHeadUp"){pt.headUp=!pt.headUp;try{localStorage.setItem("dg_ptHeadUp",pt.headUp?"1":"0")}catch(e){}ptMapHeadLabel();if(pt.map){pt.mapFollow=true;$("#ptMapFollow")?.setAttribute("aria-pressed","true");ptMapDraw(true)}toast(pt.headUp?"진행 방향이 위로 가도록 지도를 돌려요.":"북쪽이 위로 가는 지도예요.");return}
  if(t.id==="ptShare"){const p={start:pt.start,end:pt.end,dist:pt.dist,dong:pt.dong,passed:[...pt.passed.keys()],marks:pt.marks,spots:pt.spots};navigator.share({title:"야간 순찰 일지",text:ptReportText(p)}).catch(()=>{});return}
  if(t.dataset.ptgo){if(need("inspect")&&await patrolStartOk()&&await patrolHere())openPatrol(t.dataset.ptgo);return}
  if(t.dataset.ptunmap){const cut=Date.now()-PT_DAYS*86400000;const pts=S.lights.filter(l=>!l.removed&&typeof l.lat==="number"&&!(PT_LAST[l.id]&&PT_LAST[l.id].at>cut));openMap("custom",{pts,title:`최근 ${PT_DAYS}일 순찰 안 된 등`});return}
  if(t.id==="csv6"){exportPatrolCSV();return}
  if(t.dataset.mapscope){openMap(t.dataset.mapscope);return}
  if(t.id==="mapLoc"){mapLocate();return}
  if(t.dataset.mapOpen){openLight(t.dataset.mapOpen);return}
  if(t.dataset.arOpen){arStop();openLight(t.dataset.arOpen);return}
  if(t.dataset.arTarget!==undefined){arSetTarget(t.dataset.arTarget);return}
  if(t.dataset.range){ar.range=+t.dataset.range;document.querySelectorAll("#arRange [data-range]").forEach(b=>b.setAttribute("aria-pressed",b===t));arList();arDraw();return}
  if(t.id==="arOnlyOpen"){ar.onlyOpen=!ar.onlyOpen;t.setAttribute("aria-pressed",ar.onlyOpen);arList();arDraw();return}
  if(t.dataset.turn){toast(t.dataset.turn==="l"?"왼쪽으로 돌아보세요":"오른쪽으로 돌아보세요");return}
  if(t.id==="arCal"){arCalCheck(true);$("#arCalBox").scrollIntoView({behavior:"smooth",block:"center"});return}
  if(t.id==="arCalHide"){const b=$("#arCalBox");b.hidden=true;b.innerHTML="";ar.courseDiff=null;ar.calMuted=performance.now();ar.badSince=0;return}
  if(t.id==="arUseCourse"){if(ar.gpsHeading==null||performance.now()-ar.gpsHeadAt>10000||ar.acc>25){toast("GPS 정확도가 좋아진 뒤 후면 카메라를 진행 방향으로 들고 몇 걸음 걸어 주세요.");return}arCalibrateTo(ar.gpsHeading,"걷는 방향");return}
  if(t.id==="arFront"){const l=ar.target&&byId(ar.target);if(!l||!ar.pos){toast("먼저 목록에서 정면에 보이는 등을 고르세요.");return}arCalibrateTo(bearing(ar.pos,l),l.code);return}
  if(t.id==="arResetCal"){ar.offset=0;ar.courseDiff=null;toast("보정을 해제했어요.");arCalCheck();arDraw();return}
  if(t.id==="arRetry"){arStart();return}
  if(t.id==="arFreeze"){ar.frozen=!ar.frozen;t.setAttribute("aria-pressed",ar.frozen);t.textContent=ar.frozen?"고정 해제":"화면 고정";toast(ar.frozen?"방향을 고정했어요. 몸을 돌려도 화면이 움직이지 않아요.":"다시 방향을 따라가요.");return}
  if(t.id==="scanStop"){stopCam();return}
  if(t.id==="scanStart"){startCam();return}
  if(t.dataset.apply){applyScan(t.dataset.apply);return}
  if(t.id==="cropManual"){openManualCrop();return}
  if(t.dataset.livecand){onLiveCand(t.dataset.livecand);return}
  if(t.dataset.livedetail){liveDetail();return}
  if(t.dataset.livenew){const n=t.dataset.livenew,k=t.dataset.kind||"보안등";const g=n.match(/^(\d{1,4})-(\d{1,3})$/);const code=k==="가로등"&&g?{kind:"가로등",road:"",main:g[1],sub:g[2]}:null;
    scan.found={code,kind:k,how:"plate",raw:"",plate:live.snap&&live.box?cropTo(live.snap,live.box,480).toDataURL("image/jpeg",.7):null,pick:code?null:{kind:k,num:n,dong:"",road:"",auto:true}};stopCam(false);showScanResult(scan.found);return}
  if(t.id==="camBack"){backToCam();return}
  if(t.id==="pkGo"){confirmPick();return}
  if(t.dataset.cand){const c=byId(t.dataset.cand);if(!c)return;const prev=scan.found||{};const code=plateRef(c);
    showScanResult({...prev,code,kind:c.kind,raw:"",pick:prev.pick?{...prev.pick,kind:c.kind,dong:c.dong||"",road:c.road||"",num:c.kind==="가로등"?`${c.main}${c.sub?"-"+c.sub:""}`:c.num}:null});return}
});
$("#sheetBg").addEventListener("click",()=>closeSheet());
document.addEventListener("keydown",e=>{if(e.defaultPrevented)return;if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest("input,textarea,select,[contenteditable]")&&!(window.DGDialog&&DGDialog.isOpen())){const box=document.querySelector("#sheet.open #mapQ")||document.querySelector("#sheet.open input[type=search]")||(!document.querySelector("#sheet.open")&&$("#q"));if(box){e.preventDefault();box.focus();box.select&&box.select();return}}if(e.key==="Enter"&&e.target.id==="mapQ"){e.preventDefault();const first=document.querySelector("#mapHits [data-maphit]");if(first)first.click();return}const tab=e.target.closest('[role="tab"]');if(tab&&["ArrowLeft","ArrowRight","Home","End"].includes(e.key)){const tabs=[...document.querySelectorAll('nav [role="tab"]')].filter(b=>!b.hidden);const i=tabs.indexOf(tab),n=e.key==="Home"?0:e.key==="End"?tabs.length-1:(i+(e.key==="ArrowRight"?1:-1)+tabs.length)%tabs.length;e.preventDefault();tabs[n].focus();tabs[n].click()}});
document.addEventListener("input",e=>{if(e.target.id==="mapQ"){mapCancelFocus();clearTimeout(window.mapQTimer);const input=e.target,owner=gmap;window.mapQTimer=setTimeout(()=>{if(gmap===owner&&input.isConnected&&$("#mapQ")===input)mapSearchInput(input.value)},120);return}if(e.target.id==="rvQuery"){S.rvQuery=e.target.value;if(S.review)S.review.show=20;clearTimeout(window.rvQueryTimer);if(e.isComposing||window.rvQueryComposing)return;window.rvQueryTimer=setTimeout(()=>{if(document.getElementById("rvQuery"))render()},150);return}if(e.target.id==="ibNum"){delete e.target.dataset.lightId;delete e.target.dataset.lightCode;return}if(e.target.id==="qrQ"){QR.q=e.target.value;clearTimeout(QR.t);QR.t=setTimeout(()=>{const pos=e.target.selectionStart;render();const x=$("#qrQ");if(x){x.focus();x.setSelectionRange(pos,pos)}},300);return}if(e.target.id==="q"){S.q=e.target.value;S.limit=60;renderList();return}if(e.target.id==="rmQ"){S.rmq=e.target.value;S.rmlimit=60;const t=document.createElement("div");t.innerHTML=removedSection();for(const id of["rmList","rmCount"]){const a=$("#"+id),b=t.querySelector("#"+id);if(a&&b)a.replaceWith(b)}}});
document.addEventListener("compositionstart",e=>{if(e.target.id==="rvQuery"){window.rvQueryComposing=true;clearTimeout(window.rvQueryTimer)}});
document.addEventListener("compositionend",e=>{if(e.target.id==="rvQuery"){window.rvQueryComposing=false;S.rvQuery=e.target.value;if(S.review)S.review.show=20;clearTimeout(window.rvQueryTimer);window.rvQueryTimer=setTimeout(()=>{if(document.getElementById("rvQuery"))render()},150)}});
document.addEventListener("change",async e=>{
  if(e.target.id==="coordinateDong"||e.target.id==="coordinateCircuit"){COORD_QUEUE[e.target.id==="coordinateDong"?"dong":"circuit"]=e.target.value;COORD_QUEUE.show=60;openCoordinateQueue();return}
  if(["rvEvidence","rvSort"].includes(e.target.id)){S[e.target.id]=e.target.value;if(S.review)S.review.show=20;render();return}
  if(["rvDong","rvKind","rvTime"].includes(e.target.id)){const id=e.target.id;S[id==="rvTime"?"rvMinute":id]=id==="rvTime"?DGLighting.parseMinute(e.target.value):e.target.value;invalidateLightingReview("검토 조건이 바뀌었어요.");render();return}
  if(e.target.id==="ibOnly"){IB.only=e.target.checked;render();return}
  if(e.target.id==="qrDong"){QR.dong=e.target.value;render();return}
  if(e.target.id==="qrKind"){QR.kind=e.target.value;render();return}
  if(e.target.id==="bkPhotos"){if(BK.busy)return;BK.photos=e.target.checked;return}
  if(e.target.id==="bkPii"){if(BK.busy)return;BK.pii=e.target.checked;return}
  if(e.target.id==="bkOver"){if(BK.busy)return;BK.overwrite=e.target.checked;BK.preview=null;render();return}
  if(e.target.id==="bkRoles"){if(BK.busy)return;BK.roles=e.target.checked;BK.preview=null;render();return}
  if(e.target.id==="bkFile"){if(BK.busy)return;BK.file=e.target.files&&e.target.files[0]||null;BK.preview=null;render();return}
  if(e.target.id==="repDong"){REP.dong=e.target.value;render();return}
  if(e.target.id==="repPhotos"){REP.photos=e.target.checked;render();return}
  if(e.target.id==="repInline"){REP.inlinePh=e.target.checked;render();return}
  if(e.target.id==="repFrom"||e.target.id==="repTo"){REP[e.target.id==="repFrom"?"from":"to"]=e.target.value;REP.err="";REP.data=null;render();return}
  if(e.target.id==="irWho"){IR.who=e.target.value;IR.show=30;render();return}
  if(e.target.id==="irOnly"){IR.only=e.target.checked;IR.show=30;render();return}
  if(e.target.id==="ptDong"){pt.dong=e.target.value;pt.total=S.lights.filter(l=>ptEligible(l)&&inDong(l,pt.dong)).length;ptDraw(true);return}
  if(e.target.id==="demoRole"){S.demoRole=e.target.value;try{localStorage.setItem("dg-role",S.demoRole)}catch(x){}toast(`체험: ${ROLE_LABEL[S.demoRole]} 화면으로 바꿨어요.`);render();return}
  if(e.target.dataset.rolesel){if(!need("admin")){render();return}setRole(e.target.dataset.rolesel,e.target.value);return}
  if(e.target.id==="dong"){S.dong=e.target.value;S.limit=60;render();return}
  if(e.target.id==="pkKind"){const g=e.target.value==="가로등";$("#pkDongBox").hidden=g;$("#pkRoadBox").hidden=!g;$("#pkNum").placeholder=g?"65-5":"642";return}
  if(e.target.id==="nNoPlate"){const on=e.target.checked;["nNum","nRoad"].forEach(id=>{const x=$("#"+id);if(x)x.disabled=on});return}
  const pid0=e.target.id.replace(/Lib$/,"");
  if(pid0==="nPhoto"){const f=e.target.files&&e.target.files[0];if(!f)return;try{const d=await compress(f);const prev=$("#nPrev");prev.src=d;prev.hidden=false;window.__nPhoto=d}catch(err){toast("사진을 읽지 못했어요.")}return}
  if(e.target.id==="nKind"){const n=$("#nNum"),rb=$("#nRoadBox");if(n)n.placeholder=e.target.value==="가로등"?"65-5":"642";if(rb)rb.hidden=e.target.value!=="가로등";return}
  const pid=e.target.id.replace(/Lib$/,"");
  if(pid==="repPhoto"){const f=e.target.files&&e.target.files[0];const box=$("#repBox");if(!f||!box||!repTarget)return;const {id,slot}=repTarget;box.querySelectorAll("button").forEach(b=>b.disabled=true);const ok=await setRepPhoto(id,f,slot);setTimeout(()=>refreshRepBox(id),ok?80:0);return}
  if(pid==="iPhoto"){const fs=[...(e.target.files||[])],owner=draft;if(!fs.length||!owner)return;for(const f of fs){if(draft!==owner)break;if((owner.photos||[]).length>=PHOTO_MAX){toast(`사진은 ${PHOTO_MAX}장까지예요.`);break}const added=await openPhotoEditor(f,{code:(byId(owner.lightId)||{}).code||"",isCurrent:()=>draft===owner,onDone:ph=>{owner.photos.push(ph);renderPhotoStrip()}});if(!added)break}return}
  if(pid==="rPhoto"){
    const f=e.target.files&&e.target.files[0];if(!f)return;
    try{const d=await compress(f);const prev=$("#rPrev");prev.src=d;prev.hidden=false;window.__rPhoto=d}
    catch(err){toast("사진을 읽지 못했어요. 다른 사진을 골라 주세요.")}
  }
});
async function sendReport(btn){
  const loc=$("#rLoc").value.trim();
  if(!loc){toast("위치를 적어 주세요.");$("#rLoc").focus();return}
  const issue=(document.querySelector("#issueSeg button[aria-pressed='true']")||{}).dataset?.issue||"기타";
  const rd=$("#rDong").value,p=parseTyped($("#rNum").value,rd);
  const l=lookup(p);const code=l?l.code:labelText(p);
  const rec={issue,location:loc.slice(0,200),dong:rd||(l?l.dong:""),code,lightId:l?l.id:null,desc:$("#rDesc").value.trim().slice(0,1000),status:"접수",createdAt:Date.now(),reporterId:S.me||null};
  if(window.__rPhoto)rec.photo=window.__rPhoto;
  btn.disabled=true;btn.textContent="접수 중…";
  const ok=await write(()=>db.collection("reports").add(rec),"신고가 접수됐어요. 감사합니다.");
  if(ok){window.__rPhoto=null;render()}else{btn.disabled=false;btn.textContent="신고 접수하기"}
}
async function addLight(){
  const dong=$("#nDong").value,kind=$("#nKind").value,raw=$("#nNum").value.trim(),addr=$("#nAddr").value.trim(),noPlate=$("#nNoPlate").checked;
  let p=null,code,id;
  if(!noPlate){
    if(kind==="가로등"){const q=parseTyped(raw,"");const road=($("#nRoad").value||"").trim()||(q&&q.road)||"";if(!q||q.kind!=="가로등"){toast("가로등 표찰 번호는 번호-가지번호 형식이에요. 예: 65-5 (표찰이 없으면 위 체크)");$("#nNum").focus();return}p={kind,road,main:q.main,sub:q.sub}}
    else{const n=raw.replace(/\D/g,"");if(!n){toast("보안등 표찰 번호를 숫자로 적어 주세요. 예: 642 (표찰이 없으면 위 체크)");$("#nNum").focus();return}p={kind,dong,num:n}}
    code=labelText(p);id=newIdFor(p);
    const dup=lookup(p)||byId(id);if(dup){toast(`${code}는 이미 ${dup.reg?"미등록으로 저장돼":"대장에"} 있어요.`);return}
  }else{id="np-"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);code=`${dong} 표찰없음(현장)`}
  const lat=parseFloat($("#nLat").value),lng=parseFloat($("#nLng").value);
  if(!addr&&!(isFinite(lat)&&isFinite(lng))){toast("설치 위치를 적거나 현재 위치를 넣어 주세요.");return}
  const pole=$("#nPole").value.trim().toUpperCase().replace(/\s+/g,"");
  const rec={code,dong,kind,num:p&&p.num||null,road:p&&p.road||null,main:p&&p.main||null,sub:p&&p.sub||null,poleNo:pole||null,address:addr.slice(0,200),lampType:$("#nType").value,status:"정상",lastInspected:null,
    reg:"미등록",noPlate:!!noPlate,note:($("#nNote").value||"").trim().slice(0,300)||null,foundAt:Date.now(),foundBy:S.me||null,updatedAt:Date.now()};
  if(window.__nPhoto)rec.photo=window.__nPhoto;
  if(isFinite(lat)&&isFinite(lng)){rec.lat=lat;rec.lng=lng;if(window.__nAcc)rec.acc=window.__nAcc}
  if(await write(()=>db.doc("lights/"+id).set(rec),`${code}을(를) 미등록으로 저장했어요.`)){
    window.__nPhoto=null;window.__nAcc=null;if(typeof fdClear==="function")fdClear("asec:reg");
    for(const key of ["nNum","nRoad","nPole","nAddr","nLat","nLng","nNote"]){const el=$("#"+key);if(el)el.value=""}
    for(const key of ["nPhoto","nPhotoLib"]){const el=$("#"+key);if(el)el.value=""}
    const preview=$("#nPrev");if(preview){preview.removeAttribute("src");preview.hidden=true}
    render();
  }
}
/* ---------- unregistered lights: field finds that are not in the registry yet ---------- */
const REG_STATES=["미등록","대장반영","반려"];
function pendingList(){return (S.allLights||S.lights).filter(l=>l.reg&&!l.removed).sort((a,b)=>(a.reg==="미등록"?0:1)-(b.reg==="미등록"?0:1)||(b.foundAt||0)-(a.foundAt||0))}
function pendingSection(){
  const ls=pendingList();
  if(!ls.length)return `<div class="empty">현장에서 저장한 미등록 등이 없어요. 표찰 스캔에서 '대장에 없는 번호'가 나오거나, 표찰 없는 등주를 발견하면 위 양식으로 남기세요.</div>`;
  return `<div class="list">${ls.map(l=>`<div class="panel pend">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${kindBadge(l.kind)}<b>${esc(l.code)}</b><span class="reg ${l.reg==="대장반영"?"ok":l.noPlate?"np":""}">${esc(l.reg)}${l.noPlate?" · 표찰없음":""}</span><span class="chip st-${esc(l.status)}" style="margin-left:auto">${esc(l.status)}</span></div>
    <div class="muted">${esc(l.dong)} · ${esc(l.address||"")}${typeof l.lat==="number"?` · ${l.lat.toFixed(5)}, ${l.lng.toFixed(5)}${l.acc?` (±${Math.round(l.acc)}m)`:""}`:" · 좌표 없음"}</div>
    <div class="muted">${esc(l.lampType||"")}${l.poleNo?` · 전주 ${esc(l.poleNo)}`:""}${l.note?` · ${esc(l.note)}`:""} · ${fmtDT(l.foundAt)} ${esc(S.names[l.foundBy]||"")}</div>
    ${l.photo?`<img class="thumb" src="${esc(l.photo)}" alt="현장 사진" loading="lazy">`:""}
    ${l.linkedId?`<div class="muted">대장 ${esc((byId(l.linkedId)||{}).code||l.linkedId)}에 연결됨</div>`:""}
    <div class="split">
      <button class="btn ghost sm" data-light="${esc(l.id)}">열기</button>
      ${l.reg==="미등록"&&can("admin")?`<button class="btn sm" data-regset="${esc(l.id)}" data-to="대장반영">대장 반영 완료</button><button class="btn ghost sm" data-reglink="${esc(l.id)}">기존 등과 연결</button><button class="btn ghost sm" data-regset="${esc(l.id)}" data-to="반려">반려</button>`:`<button class="btn ghost sm" data-regset="${esc(l.id)}" data-to="미등록">미등록으로 되돌리기</button>`}
      ${typeof l.lat==="number"?`<button class="btn ghost sm" data-mapone="${esc(l.id)}">지도</button>`:""}
      ${can("admin")?`<button class="btn ghost sm" data-regdel="${esc(l.id)}" style="color:var(--bad)">삭제</button>`:""}
    </div></div>`).join("")}</div>
  ${dl?`<div class="split"><button class="btn ghost sm" id="csv3">미등록 목록 CSV 내려받기</button></div>`:""}`;
}
function noPlateSection(){
  const ls=S.lights.filter(l=>l.noPlate&&!l.reg&&!l.plateFixed);
  if(!ls.length)return `<div class="empty">대장에 '표찰없음'으로 남은 등이 없어요.</div>`;
  return `<details class="help"><summary>이 목록은</summary><p>관리시스템 대장에 표찰 번호 없이 올라 있는 등이에요. 현장에서 표찰을 달면 그 번호를 여기에 기록하세요.</p></details>
  <div class="list">${ls.slice(0,30).map(l=>`<div class="panel" style="border-left:5px solid var(--bad)">
    <div style="display:flex;gap:8px;align-items:center">${kindBadge(l.kind)}<b>${esc(l.code)}</b><span class="reg np">표찰없음</span><span class="muted" style="margin-left:auto">ID ${esc(l.lampId||"")}</span></div>
    <div class="muted">${esc(l.dong)} · ${esc(l.address||"")}</div>
    <div class="split"><button class="btn sodium sm" data-platefix="${esc(l.id)}">표찰 번호 기록</button><button class="btn ghost sm" data-light="${esc(l.id)}">열기</button>${typeof l.lat==="number"?`<button class="btn ghost sm" data-mapone="${esc(l.id)}">지도</button>`:""}</div></div>`).join("")}${ls.length>30?`<div class="muted">외 ${ls.length-30}개</div>`:""}</div>`;
}
async function regLink(id){
  const l=byId(id);if(!l)return;
  const txt=await dgPrompt(`${l.code} 을(를) 대장의 어느 등에 연결할까요?`,{title:"대장 등 연결",placeholder:"표찰 번호 (예: 산수동 642, 지호로 65-5)",ok:"찾기",required:true});if(!txt)return;
  const p=parseCode(txt);const t=p&&lookup(p);
  if(!t||t.reg){toast("대장에서 그 번호를 찾지 못했어요.");return}
  if(!await dgConfirm(`${t.code} (${t.dong}) 에 연결하고, 이 미등록 항목은 '대장반영'으로 바꿔요.`,{title:"연결할까요?",ok:"연결"}))return;
  await write(async()=>{await patchLight(id,{reg:"대장반영",linkedId:t.id,updatedAt:Date.now()});if(l.status&&l.status!=="정상"){const now=Date.now();await patchLight(t.id,{status:l.status,statusAt:now,updatedAt:now})}},`${t.code}에 연결했어요.`);
}
/* ---------- inspection review: the office checks what came back from the field, stamps it as seen, or sends it back ---------- */
const IR={period:7,result:"전체",who:"전체",only:false,show:30,more:null,loading:false};
/* Inspections waiting for review, whatever the review screen's filters are. Until the full list is loaded only the newest
   40 are known, so the count then reads "40+" instead of pretending to be complete. */
function reviewBacklog(){const base=IR.more||S.insp;return{n:base.filter(i=>!i.reviewedAt&&!i.redo).length,capped:!IR.more&&S.insp.length>=40}}
function inspList(){const base=IR.more||S.insp;const cut=IR.period?Date.now()-IR.period*86400000:0;return base.filter(i=>(!cut||i.date>=cut)&&(IR.result==="전체"||i.result===IR.result)&&(IR.who==="전체"||i.inspector===IR.who)&&(!IR.only||!i.reviewedAt))}
async function inspLoadMore(){
  if(IR.loading||!db)return;IR.loading=true;IR.pending=false;const revision=IR.revision||0;
  try{const rows=await listAllRecords("inspections",{orderBy:[["date","desc"]]});if(revision===(IR.revision||0)){IR.more=rows;IR.at=Date.now();IR.error=""}else IR.pending=true}catch(e){IR.error=e.message||"점검 기록을 불러오지 못했어요.";toast(IR.error)}
  IR.loading=false;render();resolveNames();if(IR.pending)setTimeout(inspLoadMore,0);
}

/* ---------- citizen reports come in by phone, SMS, e-mail or the public QR page; staff log them here ---------- */
const IB={show:30,only:true};
function inboxSection(){
  const rs=S.reports.filter(r=>!IB.only||r.status!=="완료"), official=window.REPORT_CONFIG?.backend==="official";
  return `<details class="help"><summary>신고 접수는</summary><p>주민은 표찰의 QR로 여는 신고 페이지(앱과 분리)나 전화·문자로 신고해요. 여기서는 담당자가 받은 신고를 기록하고 처리 상태(접수→처리중→완료)를 관리해요.${official?" 공식 운영서비스에서 접수한 신고는 확인 후 여기에 직접 등록해 주세요.":""} 접수 시 등 번호를 넣으면 그 등과 연결되고, 등 상세에서도 보여요.</p></details>
  <div class="panel">
    <div class="grid2"><div><label class="f" for="ibVia">접수 경로</label><select class="f-in" id="ibVia">${INBOX_VIA.map(v=>`<option>${v}</option>`).join("")}</select></div><div><label class="f" for="ibRc">접수번호 (QR 신고면)</label><input class="f-in" id="ibRc" placeholder="R251013-AB12"></div></div>
    <label class="f" for="ibNum">등 번호 <span class="muted">(표찰 번호, 모르면 비움)</span></label><div class="row" style="display:flex;gap:8px"><input class="f-in" id="ibNum" placeholder="산수동 642 / 지호로 65-5" autocomplete="off"><button type="button" class="btn ghost sm" data-scan="inbox" style="flex:none">스캔</button></div>
    <label class="f">문제 유형</label><div class="seg" id="ibIssue">${ISSUES.map((i,k)=>`<button type="button" data-ibissue="${esc(i)}" aria-pressed="${k===0}">${i}</button>`).join("")}</div>
    <label class="f" for="ibLoc">위치 설명</label><input class="f-in" id="ibLoc" placeholder="예: ○○마트 앞 두 번째 기둥">
    <label class="f" for="ibDesc">내용</label><textarea class="f-in" id="ibDesc" placeholder="신고자가 말한 내용"></textarea>
    <label class="f" for="ibContact">신고자 연락처 <span class="muted">(선택 · 처리 후 지움)</span></label><input class="f-in" id="ibContact" inputmode="tel" placeholder="010-">
    <div class="split"><button class="btn sodium" id="ibAdd">신고 접수</button></div>
  </div>
  <h2 style="display:flex;align-items:center;gap:8px">신고 목록 <span class="muted">${rs.length}</span><label class="muted" style="margin-left:auto;font-weight:400;display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" id="ibOnly" ${IB.only?"checked":""}> 미완료만</label></h2>
  ${rs.length?`<div class="list">${rs.slice(0,IB.show).map(r=>reportCard(r,can("admin"))).join("")}${rs.length>IB.show?`<button class="btn ghost block" id="ibMore">더 보기 · ${rs.length-IB.show}건 남음</button>`:""}</div>`:`<div class="empty">${IB.only?"미완료 신고가 없어요.":"접수된 신고가 없어요."}</div>`}
  <div class="split">${dl&&S.reports.length?`<button class="btn ghost sm" id="csv8">신고 CSV</button>`:""}${fsReady()?`<button class="btn ghost sm" id="ibImport" ${IB.importing?"disabled":""}>${IB.importing?"가져오는 중…":official?"기존 QR 신고 가져오기":"QR 신고 가져오기"}</button>`:""}<span class="muted" style="align-self:center;font-size:12px">${IB.importMsg||(official?(fsReady()?"기존 자체 신고 서버의 미이관 기록을 받아요 (Google 로그인).":"공식 운영서비스 접수 건은 확인 후 직접 등록해 주세요."):(fsReady()?"신고 페이지로 들어온 건을 서버에서 받아요 (Google 로그인)":"자동 접수(Firestore)는 report/config.js에 설정하면 켜져요"))}</span></div>`;
}
/* ---------- stage 2: pull citizen reports from Firestore (staff Google sign-in), file them in the inbox ---------- */
// The resident delivery choice must not hide earlier reports from authorized staff.
function fsReady(){const c=window.REPORT_CONFIG;return !!(c&&["gateway","firestore","official"].includes(c.backend)&&c.firestore&&c.firestore.projectId&&c.firestore.apiKey)}
const SCRIPT_LOADS=new Map();
function loadScript(src,integrity){
  if(SCRIPT_LOADS.has(src))return SCRIPT_LOADS.get(src);
  const pending=new Promise((res,rej)=>{const sc=document.createElement("script");if(integrity){sc.integrity=integrity;sc.crossOrigin="anonymous"}sc.src=src;sc.onload=()=>res();sc.onerror=()=>{sc.remove();SCRIPT_LOADS.delete(src);rej(new Error("load "+src))};document.head.appendChild(sc)});
  SCRIPT_LOADS.set(src,pending);return pending;
}
async function fsApp(){
  const c=window.REPORT_CONFIG.firestore;const V="10.12.2";
  if(FB&&FB.auth.currentUser){if((window.FIREBASE_CONFIG||{}).projectId!==c.projectId)throw new Error("직원 저장소와 신고 저장소의 프로젝트가 달라요. 같은 프로젝트 설정을 확인해 주세요.");return FB.fs;}
  for(const m of ["app","auth","firestore"])await loadScript(`https://www.gstatic.com/firebasejs/${V}/firebase-${m}-compat.js`);
  if(!firebase.apps.length)firebase.initializeApp({apiKey:c.apiKey,authDomain:c.authDomain||`${c.projectId}.firebaseapp.com`,projectId:c.projectId});
  if(firebase.app().options.projectId!==c.projectId)throw new Error("현재 로그인한 저장소와 신고 프로젝트 설정이 달라요.");
  await firebase.auth().setPersistence("session");
  if(!firebase.auth().currentUser){const prov=new firebase.auth.GoogleAuthProvider();try{await firebase.auth().signInWithPopup(prov)}catch(e){if(e&&/popup/.test(e.code||""))await firebase.auth().signInWithRedirect(prov);else throw e}}
  return firebase.firestore();
}
/* New QR reports waiting on the server (citizen_reports, imported==false), counted for staff every 2 minutes and when the
   app comes back to the screen, so 관리 현황 can say "새 QR 신고 N건". Only a count is read — no report content or photos.
   Opening 신고함 with new ones waiting brings them in at once. */
const QRNEW={n:null,at:0,busy:false};
async function qrCount(force){
  if(!(FB&&FB.auth&&FB.auth.currentUser&&can("inspect")&&fsReady()))return;
  if(QRNEW.busy||(!force&&Date.now()-QRNEW.at<120000))return;QRNEW.busy=true;
  try{const q=FB.fs.collection(window.REPORT_CONFIG.firestore.collection||"citizen_reports").where("imported","==",false);
    const n=typeof q.count==="function"?(await q.count().get()).data().count:(await q.limit(50).get()).size;
    const changed=n!==QRNEW.n;QRNEW.n=n;QRNEW.at=Date.now();
    if(changed){if(S.tab==="admin")render();if(n&&S.asec==="inbox"&&navTop()&&navTop().key==="asec:inbox"&&!IB.importing)importCitizenReports()}
  }catch(e){}finally{QRNEW.busy=false}
}
try{setInterval(()=>{if(!document.hidden)qrCount()},30000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)qrCount()})}catch(e){}
async function importCitizenReports(){
  if(IB.importing)return;IB.importing=true;IB.importMsg="";render();let n=0,skipped=0,failed=0;
  try{
    const c=window.REPORT_CONFIG.firestore,fs=await fsApp(),collection=c.collection||"citizen_reports";
    const actor=FB&&FB.auth&&FB.auth.currentUser?FB.auth.currentUser.uid:typeof firebase.auth==="function"&&firebase.auth().currentUser?firebase.auth().currentUser.uid:S.me;
    if(fs!==db&&typeof db.commitMany!=="function"&&typeof db.runTransaction!=="function")throw new Error("이 공유 저장소는 원자적 신규 생성을 지원하지 않아요. Firebase 또는 기기 저장 모드로 신고를 가져오세요.");
    if(fs!==db){const role=await fs.doc("roles/"+actor).get();if(!role.exists||role.data().role!=="admin")throw new Error("서로 다른 저장소로 가져오기는 신고 서버 관리자가 실행해야 해요.")}
    const source=await DGData.readAll(fs,collection,{where:[["imported","==",false]],requireServer:true});
    const existing=await listAllRecords("reports",{requireServer:!!FB}),byExternal=new Map(existing.filter(r=>r.ext).map(r=>[r.ext,r]));
    for(const x of source){const sourceId=x.id,prior=byExternal.get(sourceId);
      const targetId=prior?prior.id:DGData.stableId("citizen",c.projectId||fs.app&&fs.app.options.projectId||"configured",collection,sourceId);
      const hasLightId=typeof x.lightId==="string"&&x.lightId.length>0;
      let l=hasLightId?byId(x.lightId):null,code=x.code||"";if(l)code=l.code;else if(!hasLightId&&code){const p=parseCode(code);if(p){l=lookup(p);code=l?l.code:labelText(p)}}
      if(!hasLightId&&!l&&typeof x.lat==="number"){const G=lightGrid(),me=G.toXY({lat:x.lat,lng:x.lng}),nb=G.near(me.x,me.y,40).filter(o=>!o.it.l.removed).sort((a,b)=>a.d-b.d)[0];if(nb&&!code)l=nb.it.l}
      const rec={issue:x.issue||"기타",location:"",dong:l?l.dong:"",code,lightId:l?l.id:null,desc:(x.desc||"").slice(0,1000),via:"QR 신고 페이지",receipt:x.receipt||"",contact:x.contact||"",photo:x.photo||null,lat:x.lat??null,lng:x.lng??null,status:"접수",createdAt:x.at||0,importedAt:x.at||0,ext:sourceId,reporterId:null,...(Number.isFinite(x.privacyExpiresAt)?{privacyExpiresAt:x.privacyExpiresAt}:{})};
      const marker={imported:true,importedAt:Date.now(),importedBy:actor,reportId:targetId,contact:firebase.firestore.FieldValue.delete(),photo:firebase.firestore.FieldValue.delete()};
      try{let exists=false;const rawRef=fs.doc(collection+"/"+sourceId),target=db.doc("reports/"+targetId);
        if(fs===db&&typeof fs.runTransaction==="function"){
          await fs.runTransaction(async tx=>{const [raw,current]=await Promise.all([tx.get(rawRef),tx.get(target)]);if(!raw.exists)throw new Error("원본 신고가 삭제됐어요.");exists=current.exists;
            if(raw.data().imported===true){if(exists&&current.data().ext===sourceId)return;throw new Error("이미 다른 신고로 연결된 원본이에요. 연결 내용을 확인하세요.")}
            if(!exists)tx.set(target,rec);else if(current.data().ext!==sourceId)throw new Error("신고 식별자가 충돌했어요.");
            tx.update(rawRef,marker);
          });
        }else{
          const found=await target.get();exists=!!(found&&found.exists!==false&&typeof found.data==="function"&&found.data());
          if(exists&&found.data().ext!==sourceId)throw new Error("신고 식별자가 충돌했어요.");
          if(!exists){if(typeof db.commitMany==="function"){const result=await db.commitMany([{path:"reports/"+targetId,data:rec,ifAbsent:true}]);exists=!!(result&&result[0]&&result[0].skipped)}else await db.runTransaction(async tx=>{const current=await tx.get(target);exists=current.exists;if(!exists)tx.set(target,rec);else if(current.data().ext!==sourceId)throw new Error("신고 식별자가 충돌했어요.")})}
          await rawRef.update(marker);
        }
        byExternal.set(sourceId,{id:targetId,...rec});if(exists)skipped++;else n++;
      }catch(e){failed++;IB.importMsg=`가져오기 실패 ${failed}건: ${e.message||e.code||"연결 확인"}`}
    }
    IB.importMsg=`${n}건 가져옴 · 기존 ${skipped}건 연결 확인 · 실패 ${failed}건${failed?" (원본을 유지했어요. 다시 가져오면 이어서 처리돼요.)":""}`;toast(IB.importMsg);
    if(typeof qrCount==="function"){QRNEW.n=failed?QRNEW.n:0;QRNEW.at=0;qrCount(true)}
  }catch(e){IB.importMsg="가져오지 못했어요: "+(e.message||e.code||"오류");toast(IB.importMsg)}
  IB.importing=false;render();
}
async function addInboxReport(btn){
  const issue=(document.querySelector("#ibIssue button[aria-pressed='true']")||{}).dataset?.ibissue||"기타";
  const input=$("#ibNum"),num=input.value.trim();let l=null,code=num;
  if(num){if(input.dataset.lightId&&input.dataset.lightCode===num){l=byId(input.dataset.lightId);if(l)code=l.code}
    else{const p=parseCode(num);if(p){l=lookup(p);code=l?l.code:labelText(p)}}}
  const loc=$("#ibLoc").value.trim(),desc=$("#ibDesc").value.trim();
  if(!code&&!loc){toast("등 번호나 위치 설명 중 하나는 적어 주세요.");return}
  const rec={issue,location:loc.slice(0,200),dong:l?l.dong:"",code,lightId:l?l.id:null,desc:desc.slice(0,1000),via:$("#ibVia").value,receipt:$("#ibRc").value.trim().slice(0,20),contact:$("#ibContact").value.trim().slice(0,40),status:"접수",createdAt:Date.now(),reporterId:S.me||null};
  btn.disabled=true;btn.textContent="접수 중…";
  const ok=await write(()=>db.collection("reports").add(rec),`신고를 접수했어요${l?` (${l.code}에 연결)`:""}.`);
  if(ok){if(typeof fdClear==="function")fdClear("asec:inbox");for(const id of ["ibNum","ibLoc","ibDesc","ibRc","ibContact"]){const el=$("#"+id);if(el){el.value="";delete el.dataset.lightId;delete el.dataset.lightCode}}render()}else{btn.disabled=false;btn.textContent="신고 접수"}
}
async function exportReportsCSV(){
  // Inspectors get the work columns only; the reporter's contact and GPS position go to administrators alone.
  const q=csvCell,admin=can("admin"),pos=r=>typeof r.lat==="number"?`${r.lat}, ${r.lng}`:"";
  const rows=[["접수일시","상태","경로","접수번호","등 번호","동","위치","유형","내용",...(admin?["신고자 위치","연락처"]:[]),"처리일시"],...S.reports.map(r=>[fmtDT(r.createdAt),r.status,r.via||"",r.receipt||"",r.code||"",r.dong||"",r.ext?"":(r.location||""),r.issue,r.desc||"",...(admin?[pos(r)||(r.ext?r.location||"":""),r.contact||""]:[]),r.status!=="접수"?fmtDT(r.updatedAt):""])];
  const csv="\ufeff"+rows.map(r=>r.map(q).join(",")).join("\r\n");
  try{await dl.save({filename:`동구가로등_신고_${fmtD(Date.now()).replace(/\./g,"")}.csv`,data:csv})}catch(e){if(e&&e.code!=="cancelled"&&e.code!=="declined")toast("파일을 내려받지 못했어요.")}
}
/* ---------- QR labels: one QR per plate, pointing at the public report page with the plate number ---------- */
const QR={dong:"전체",kind:"전체",q:"",size:"m"};
function qrUrl(l){return `${REPORT_URL}?c=${encodeURIComponent(l.code)}&lid=${encodeURIComponent(l.id)}`}
function qrSvg(text,px){try{const q=qrcode(0,"M");q.addData(text);q.make();return q.createSvgTag({cellSize:Math.max(1,Math.floor(px/q.getModuleCount())),margin:0,scalable:true})}catch(e){return ""}}
function qrSection(){
  if(typeof qrcode!=="function")return `<div class="empty">QR 생성 라이브러리를 불러오지 못했어요. 네트워크를 확인하고 다시 열어 주세요.</div>`;
  const ls=S.lights.filter(l=>!l.removed&&!l.noPlate&&l.code&&inDong(l,QR.dong)&&(QR.kind==="전체"||l.kind===QR.kind)&&(!QR.q||l.code.replace(/\s+/g,"").toLowerCase().includes(QR.q.replace(/\s+/g,"").toLowerCase())));
  const show=ls.slice(0,120);const mm=QR.size==="s"?22:QR.size==="l"?38:30;
  return `<details class="help"><summary>어떻게 쓰나요</summary><p>표찰마다 QR을 인쇄해 붙이면, 주민이 휴대폰으로 찍었을 때 등 번호가 채워진 신고 페이지가 열려요(직원 앱과 분리). 점검자가 앱의 표찰 스캔으로 찍으면 그 등이 바로 열려요. 라벨은 인쇄 → PDF 저장 후 라벨지에 출력하세요. 한 번에 120장까지 보여요.</p><p>QR 주소: <code>${esc(REPORT_URL)}?c=표찰번호</code></p></details>
  <div class="panel noprint" style="margin-bottom:10px">
    <div class="grid2"><select class="f-in" id="qrDong">${dongOptions(QR.dong,"모든 동")}</select><select class="f-in" id="qrKind">${["전체",...KINDS].map(k=>`<option value="${k}" ${k===QR.kind?"selected":""}>${k==="전체"?"모든 종류":k}</option>`).join("")}</select></div>
    <div class="grid2" style="margin-top:8px"><input class="f-in" id="qrQ" placeholder="번호 검색 (예: 지호로 65)" value="${esc(QR.q)}"><div class="seg">${[["s","작게"],["m","보통"],["l","크게"]].map(([v,t])=>`<button type="button" data-qrsize="${v}" aria-pressed="${QR.size===v}">${t}</button>`).join("")}</div></div>
    <div class="split"><button class="btn sm" id="psPrint">인쇄 / PDF 저장</button><span class="muted" style="align-self:center">${ls.length.toLocaleString()}개 중 ${show.length}개 표시</span></div></div>
  <div class="qrgrid" style="--mm:${mm}mm">${show.map(l=>`<div class="qrl"><div class="qrimg">${qrSvg(qrUrl(l),200)}</div><div class="qrt"><b>${esc(l.code)}</b><span>${esc(l.kind)} · 고장 신고는 QR을 찍어 주세요</span></div></div>`).join("")}</div>`;
}
/* ---------- backup: every collection as one JSON, and the reverse — for moving between the artifact, Firebase and other backends ---------- */
const BK={busy:false,msg:"",photos:true,pii:false,overwrite:false,roles:false,file:null,preview:null};
const BK_COLS=["lights","lightFields","inspections","inspectionDetails","inspectionMeasurements","reports","reportEvents","patrols","roles","photos","workOrders","workEvents","auditEvents","settings","inventory","inventoryMoves","lightingContext","lightingOperations","lightingTasks","lightingRuns","lightingWorkflowOperations","lightingAreas","lightingAreaOperations","cabinets","circuits","assetLinks","outageIncidents","assetReplacements","assetOperations","preventivePlans","preventiveRuns","preventiveOperations"];
function backupSection(){
  const p=BK.preview;
  return `<details class="help"><summary>백업과 복원</summary><p>배포 대장을 제외한 운영 기록을 전체 조회해 JSON으로 내려받아요. 먼저 추가·건너뜀·덮어쓰기 건수를 확인하세요. Firebase의 보수·재고·재확인 업무와 불변 이력은 관리자 서버에서 연결 관계를 검증하고 원작성자를 보존해 복원해요. 이 묶음은 200문서·4MB까지 한 번에 반영하며 큰 자료는 관리자 대량 이전 도구를 사용해요. 사용자 역할은 별도로 선택하며 서버 감사 기록과 처리 영수증은 직접 복원하지 않아요.</p></details>
  <div class="panel"><h3>내보내기</h3><label class="muted"><input type="checkbox" id="bkPhotos" ${BK.busy?"disabled":""} ${BK.photos?"checked":""}> 사진 포함</label><label class="muted" style="display:block"><input type="checkbox" id="bkPii" ${BK.busy?"disabled":""} ${BK.pii?"checked":""}> 신고자 개인정보 포함 (연락처·신고 사진·위치) — 서버 이전용, 파일을 안전하게 보관하세요</label>
  <div class="split"><button class="btn sm" id="bkExport" ${BK.busy?"disabled":""}>전체 JSON 내려받기</button></div>
  <h3>가져오기</h3><input type="file" id="bkFile" ${BK.busy?"disabled":""} accept="application/json,.json" class="f-in">
  <label class="muted" style="display:block;margin:8px 0"><input type="checkbox" id="bkOver" ${BK.busy?"disabled":""} ${BK.overwrite?"checked":""}> 기존 문서를 덮어쓰기</label>
  <label class="muted" style="display:block;margin:8px 0"><input type="checkbox" id="bkRoles" ${BK.busy?"disabled":""} ${BK.roles?"checked":""}> 사용자 역할도 복원 (현재 접근 권한이 바뀔 수 있어요)</label>
  ${p?`<div class="notice slim"><b>복원 미리보기</b> 추가 ${p.add}건 · 기존 건너뜀 ${p.skip}건 · 덮어쓰기 ${p.replace}건 · 제외 ${p.excluded}건${p.notes.length?`<p>${p.notes.map(esc).join(" · ")}</p>`:""}</div>`:""}
  <div class="split"><button class="btn sodium sm" id="bkImport" ${BK.busy||!BK.file?"disabled":""}>${p?"검토한 내용 가져오기":"복원 내용 검토"}</button>${p?`<button class="btn ghost sm" id="bkPreview" ${BK.busy?"disabled":""}>현재 자료와 다시 비교</button>`:""}<span class="muted">${esc(BK.msg||"")}</span></div></div>`;
}
async function backupExport(){
  if(BK.busy)return;const includePhotos=BK.photos,includePii=!!BK.pii;BK.busy=true;BK.msg="전체 기록 모으는 중…";render();
  try{const out={app:"donggu-streetlight",version:2,complete:true,at:Date.now(),by:S.me||null,mode:FB?"firebase":db.mode==="local"?"local":"artifact",collections:{},counts:{}};
    for(const c of BK_COLS){if(c==="photos"&&!includePhotos)continue;out.collections[c]=await listAllRecords(c,{requireServer:!!FB,onPage:n=>{BK.msg=`${c} ${n}건 확인 중…`;render()}})}
    // Include a materialized light state so an artifact backup can be restored into a
    // backend that does not subscribe to the artifact's immutable patch log.
    if(out.collections.lightFields&&out.collections.lightFields.length){const base=Object.fromEntries((out.collections.lights||[]).map(({id,...v})=>[id,v]));out.collections.lights=Object.entries(DGData.mergeLightFields(base,out.collections.lightFields)).map(([id,v])=>({id,...v}))}
    // Reporter details stay out of the file unless asked for: the file lives outside the retention schedule.
    if(!includePii)for(const c of["reports","citizen_reports"])if(out.collections[c])out.collections[c]=out.collections[c].map(withoutReporter);out.personalData=includePii;
    for(const[c,rows]of Object.entries(out.collections))out.counts[c]=rows.length;
    const data=JSON.stringify(out);await dl.save({filename:`동구가로등_백업_${fmtD(Date.now()).replace(/\./g,"")}.json`,data:new Blob([data],{type:"application/json"})});
    BK.msg=`전체 ${Object.values(out.counts).reduce((a,b)=>a+b,0)}건 내보냈어요 (${Math.round(data.length/1048576*10)/10}MB).`;
  }catch(e){BK.msg="백업을 완료하지 못했어요: "+(e.message||e.code||"오류")}
  BK.busy=false;render();
}
async function backupPreview(){
  if(BK.busy||!BK.file)return;const selected={file:BK.file,overwrite:BK.overwrite,roles:BK.roles};BK.busy=true;BK.preview=null;BK.msg="백업과 기존 자료 확인 중…";render();
  try{const input=JSON.parse(await selected.file.text());DGData.validateBackup(input);
    for(const c of["reports","citizen_reports"])if(Array.isArray(input.collections[c]))input.collections[c]=input.collections[c].map(r=>r&&(r.privacyPurgedAt||(Number.isFinite(r.privacyExpiresAt)&&r.privacyExpiresAt<=Date.now()))?withoutReporter(r):r);
    if(BK.file!==selected.file||BK.overwrite!==selected.overwrite||BK.roles!==selected.roles)throw new Error("파일 또는 복원 선택이 바뀌었어요. 선택한 내용으로 다시 검토해 주세요.");
    if(input.collections.lightFields&&input.collections.lightFields.length){const base=Object.fromEntries((input.collections.lights||[]).map(({id,...v})=>[id,v]));input.collections.lights=Object.entries(DGData.mergeLightFields(base,input.collections.lightFields)).map(([id,v])=>({id,...v}))}
    const plan={...selected,at:Date.now(),collections:{},add:0,skip:0,replace:0,excluded:0,notes:[],operational:null};
    if(FB){
      plan.operational=await DGRestore.prepareBackup(input,{overwrite:plan.overwrite,call:globalThis.DGSecurity?.call,functionsEnabled:!!globalThis.FIREBASE_CONFIG?.functionsEnabled});
      if(plan.operational){const p=plan.operational;plan.add+=p.counts.added;plan.skip+=p.counts.skipped;plan.replace+=p.counts.replaced;plan.notes.push(...p.notes,"서버에서 묶음 복원을 먼저 실행해요. 일반 자료와 역할은 그 다음에 처리해요.")}
    }
    const handled=new Set(plan.operational?.handledPaths||[]);
    for(const[c,rows]of Object.entries(input.collections)){
      if(!BK_COLS.includes(c)||c==="roles"&&!plan.roles||c==="auditEvents"&&FB||c==="lightFields"&&FB||["lightingOperations","lightingWorkflowOperations","lightingAreaOperations","restoreOperations","systemHealth"].includes(c)){plan.excluded+=rows.length;if(rows.length)plan.notes.push(c+" 제외");continue}
      const remaining=rows.filter(r=>!handled.has(c+"/"+r.id));if(!remaining.length)continue;
      const current=new Set((await listAllRecords(c,{requireServer:!!FB})).map(r=>r.id));plan.collections[c]=[];
      for(const r of remaining){if(c==="lightingContext"&&r.removed&&!current.has(r.id)){plan.excluded++;continue}if(c==="lightingAreas"&&r.disabled&&!current.has(r.id)){plan.excluded++;continue}if(c==="lightingAreas")DGLightingAreaCore.normalize(r);if(c==="lightingContext")DGLightingCommands.normalize(r);plan.collections[c].push(r);if(!current.has(r.id))plan.add++;else if(plan.overwrite)plan.replace++;else plan.skip++}
    }
    if(!FB&&typeof db.commitMany!=="function"&&!plan.overwrite)plan.notes.push("이 공유 저장소는 원자적 신규 생성 기능이 없어 덮어쓰기 방지 복원을 실행할 수 없어요. Firebase 또는 기기 저장 모드로 이관하세요.");
    if(BK.file!==selected.file||BK.overwrite!==selected.overwrite||BK.roles!==selected.roles)throw new Error("파일 또는 복원 선택이 바뀌었어요. 선택한 내용으로 다시 검토해 주세요.");
    BK.preview=plan;BK.msg="예상 변경 내용을 확인한 뒤 가져오기를 눌러 주세요.";
  }catch(e){BK.msg="백업을 검토하지 못했어요: "+(e.message||"파일 형식을 확인하세요.")}
  BK.busy=false;render();
}
async function backupImport(){
  if(BK.busy||!BK.file)return;if(!BK.preview||BK.preview.file!==BK.file||BK.preview.overwrite!==BK.overwrite||BK.preview.roles!==BK.roles){await backupPreview();return}
  if(!FB&&typeof db.commitMany!=="function"&&!BK.overwrite){toast("이 저장소에서는 덮어쓰기 방지 복원을 보장할 수 없어요. Firebase 또는 기기 저장 모드를 이용하세요.");return}
  const plan=BK.preview;
  if(!await dgConfirm(`추가 ${plan.add}건, 덮어쓰기 ${plan.replace}건, 건너뜀 ${plan.skip}건${plan.roles?"\n사용자 역할도 바뀝니다.":""}`,{title:"백업을 가져올까요?",ok:"가져오기",danger:plan.replace>0||!!plan.roles}))return;
  BK.busy=true;BK.msg="복원하는 중…";render();let n=0,skip=0;const failures=[];
  if(plan.operational){
    BK.msg="연결된 업무 기록을 서버에서 복원하는 중…";render();
    try{const result=await DGRestore.applyBackup(plan.operational);n+=result.restored;skip+=result.skipped}
    catch(e){BK.busy=false;BK.msg="업무 묶음 복원 결과를 확인하지 못했어요: "+(e.message||e.code||"오류")+" 일반 자료는 아직 가져오지 않았어요. 같은 계획으로 재시도하거나 현재 자료와 다시 비교하세요.";render();return}
  }
  const collections=Object.entries(plan.collections).sort(([a],[b])=>(a==="roles")-(b==="roles"));
  for(const[c,rows]of collections)for(const row of (c==="roles"?[...rows].sort((a,b)=>(a.id===S.me)-(b.id===S.me)):rows)){const{id,...original}=row;let data=original;
    // A report whose reporter details were already destroyed (or are past their keep-until date) never gets them back from a file.
    if((c==="reports"||c==="citizen_reports")&&(data.privacyPurgedAt||(Number.isFinite(data.privacyExpiresAt)&&data.privacyExpiresAt<=Date.now())))data=withoutReporter(data);
    try{let skipped=false;
      if(c==="lightingAreas"){const result=await DGLightingAreas.restoreRecord(row,plan.overwrite);skipped=result.skipped}
      else if(c==="lightingContext"){const result=await DGLighting.restoreRecord(row,plan.overwrite);skipped=result.skipped}
      else if(FB){await FB.fs.runTransaction(async tx=>{const ref=FB.fs.doc(c+"/"+id),snap=await tx.get(ref);if(snap.exists&&!plan.overwrite){skipped=true;return}
        let value=data;if(c==="lights"&&plan.overwrite)value={...data,restoredAt:Math.max(plan.at,(snap.exists&&snap.data().restoredAt||0)+1),restoredBy:S.me};tx.set(ref,value);
      })}
      else if(typeof db.commitMany==="function"){const result=await db.commitMany([{path:c+"/"+id,data,ifAbsent:!plan.overwrite}]);skipped=!!(result&&result[0]&&result[0].skipped)}
      else await db.doc(c+"/"+id).set(data);
      if(skipped)skip++;else n++;
    }catch(e){failures.push({collection:c,id,message:e.message||e.code||"오류"})}
    if((n+skip+failures.length)%25===0){BK.msg=`저장 ${n}건 · 건너뜀 ${skip}건 · 실패 ${failures.length}건`;render()}
  }
  BK.msg=`가져오기 결과: ${n}건 저장, ${skip}건 건너뜀, ${failures.length}건 실패${plan.excluded?`, ${plan.excluded}건 제외`:""}.`;
  BK.preview=null;
  try{
  if(plan.collections.lightingContext||plan.operational?.payload.collections.lightingContext)await DGLighting.load();
  if(plan.collections.lightingAreas)await DGLightingAreas.load();
  if(plan.operational){await DGOperations.load(true).catch(()=>{});await DGLightingWorkflows.loadTasks().catch(()=>{});await DGLightingWorkflows.loadHistory().catch(()=>{})}
  }catch(e){BK.msg+=" 화면 자료를 새로고침해 주세요."}finally{BK.busy=false}
  if(failures.length){BK.msg+=" 실패 목록을 내려받아 확인하고 다시 시도하세요.";try{await dl.save({filename:"동구가로등_복원실패.json",data:new Blob([JSON.stringify({at:Date.now(),failures},null,2)],{type:"application/json"})})}catch(e){}}
  else BK.file=null;toast(BK.msg);render();
}
/* Reporter details (what identifies a citizen or where they stood): kept out of backups unless asked, never restored once destroyed. */
const REPORTER_FIELDS=["contact","photo","lat","lng","acc","ua"];
function withoutReporter(r){const out={...r};for(const k of REPORTER_FIELDS)delete out[k];if(out.ext&&out.location)out.location="";return out}
/* ---------- period report: one printable page the office can file ---------- */
const REP={period:"month",from:"",to:"",dong:"전체",photos:true,inlinePh:true,detail:"issues",data:null,loading:false,err:""};
const REPORT_KST_OFFSET=9*3600000;
function repMonthStart(at, offset=0){
  const [year,month]=DGOperationsCore.kstDateKey(at).split("-").map(Number);
  return Date.UTC(year,month-1+offset,1)-REPORT_KST_OFFSET;
}
function repDate(at,withTime=false){
  if(!at||!Number.isFinite(at))return withTime?"":"기록 없음";
  const shifted=new Date(at+REPORT_KST_OFFSET);
  if(!Number.isFinite(shifted.getTime()))return withTime?"":"기록 없음";
  const iso=shifted.toISOString(),date=iso.slice(0,10).replace(/-/g,".");
  return withTime?date+" "+iso.slice(11,16):date;
}
function repRange(now=Date.now()){let a,b=now;
  if(REP.period==="month"){a=repMonthStart(now)}
  else if(REP.period==="last"){a=repMonthStart(now,-1);b=repMonthStart(now)-1}
  else if(REP.period==="7"){a=b-7*86400000}
  else if(REP.period==="30"){a=b-30*86400000}
  else{
    const valid=value=>!value||(/^\d{4}-\d{2}-\d{2}$/.test(value)&&new Date(value+"T00:00:00Z").toISOString().slice(0,10)===value);
    try{if(!valid(REP.from)||!valid(REP.to))return{error:"올바른 날짜를 입력해 주세요."}}catch(e){return{error:"올바른 날짜를 입력해 주세요."}}
    a=REP.from?new Date(REP.from+"T00:00:00+09:00").getTime():b-30*86400000;b=REP.to?new Date(REP.to+"T23:59:59.999+09:00").getTime():b;
  }
  if(!Number.isFinite(a)||!Number.isFinite(b)||a>b)return{error:"시작일이 종료일보다 늦어요. 보고서 기간을 확인해 주세요."};
  return{a,b};}
function reportQueryKey(){return [REP.period,REP.from,REP.to].join("|")}
function reportSourceText(){
  const m=REP.data?.metadata||{source:FB?"server":db?.mode==="local"?"local":"unknown",complete:!!FB||db?.mode==="local"};
  const label={server:"서버 조회",local:"이 기기 기록 조회",artifact:"공유 저장소 조회",cache:"기기 캐시",mixed:"출처 혼합",unknown:"자료 출처 미확인"}[m.source]||"자료 출처 미확인";
  return label+" · "+(m.complete?"전체 조회 확인":"전체 여부 미확인");
}
async function repLoad(){
  if(REP.loading||!db)return;
  const now=Date.now(),range=repRange(now);if(range.error){REP.err=range.error;REP.data=null;render();return}
  REP.loading=true;REP.err="";const key=reportQueryKey(),revision=REP.revision||0,actor=S.me,database=db,firebase=FB,metadata=[];render();
  const trendStart=repMonthStart(now,-5);
  try{const [insp,patrols]=await Promise.all([
    listAllRecords("inspections",{where:[["date",">=",Math.min(range.a,trendStart)],["date","<=",Math.max(range.b,now)]],orderBy:[["date","desc"]],onMetadata:m=>metadata.push(m)}),
    listAllRecords("patrols",{where:[["start",">=",range.a],["start","<=",range.b]],orderBy:[["start","desc"]],onMetadata:m=>metadata.push(m)})
  ]);if(key===reportQueryKey()&&revision===(REP.revision||0)&&S.me===actor&&db===database&&FB===firebase){
    const sources=[...new Set(metadata.map(m=>m.source))];
    REP.data={insp,patrols,at:Date.now(),key,owner:{actor,database,firebase},metadata:{source:sources.length===1?sources[0]:sources.length?"mixed":"unknown",complete:metadata.length===2&&metadata.every(m=>m.complete===true)}};
  }}
  catch(e){REP.err="기록을 모두 불러오지 못했어요: "+(e.message||"연결을 확인하세요.")}
  REP.loading=false;render();resolveNames();
}

function repMonthKey(at){return repDate(at).slice(0,7)}
// One selection drives the on-screen report, shared summary and CSV.
function reportData(){
  const {a,b}=repRange();const inD=l=>!!l&&inDong(l,REP.dong);
  const lights=S.lights.filter(l=>!l.removed&&inD(l));
  const all=(REP.data?REP.data.insp:S.insp).filter(i=>inD(byId(i.lightId)||{dong:i.dong}));
  const ins=all.filter(i=>i.date>=a&&i.date<=b);
  const open=lights.filter(l=>l.status!=="정상");
  const pats=(REP.data&&REP.data.patrols||S.patrols).filter(p=>p.start>=a&&p.start<=b&&(REP.dong==="전체"||p.dong===REP.dong||[...(p.passed||[]),...(p.marks||[]).map(m=>m.id)].some(id=>inD(byId(id)))));
  const pend=(S.allLights||S.lights).filter(l=>l.reg&&l.foundAt>=a&&l.foundAt<=b&&inD(l));
  const edits=(S.allLights||S.lights).flatMap(l=>(l.edits||[]).filter(e=>e.at>=a&&e.at<=b&&!e.undone&&inD(l)).map(e=>({l,e})));
  const reportDong=l=>adongOf(l)||"행정동 미확인",inspectionDong=i=>reportDong(byId(i.lightId)||{dong:i.dong});
  const aKeys=[...new Set([...lights.map(reportDong),...ins.map(inspectionDong)])].sort((x,y)=>adongOrder(x)-adongOrder(y));
  const byDong=aKeys.map(d=>{const ls=lights.filter(l=>reportDong(l)===d),ii=ins.filter(i=>inspectionDong(i)===d);return{d,n:ls.length,insp:ii.length,ok:ii.filter(i=>i.result==="정상").length,warn:ii.filter(i=>i.result==="점검필요").length,bad:ii.filter(i=>i.result==="고장").length,open:ls.filter(l=>l.status!=="정상").length}}).sort((x,y)=>y.insp-x.insp||y.n-x.n);
  const byWho=[...new Set(ins.map(i=>i.inspector).filter(Boolean))].map(w=>{const ii=ins.filter(i=>i.inspector===w);return{w,n:ii.length,ok:ii.filter(i=>i.result==="정상").length,warn:ii.filter(i=>i.result==="점검필요").length,fault:ii.filter(i=>i.result==="고장").length,bad:ii.filter(i=>i.result!=="정상").length,ph:ii.reduce((s,i)=>s+(i.photoN||(i.photo?1:0)),0),pt:ii.filter(i=>i.patrol).length}}).sort((x,y)=>y.n-x.n);
  return{a,b,lights,ins,all,open,pats,pend,edits,byDong,byWho,...DGOperationsCore.inspectionMetrics(ins)};
}
function reportControls(){
  const seg=(key,opts,cur)=>`<div class="seg">${opts.map(([v,t])=>`<button type="button" data-rep="${key}" data-v="${v}" aria-pressed="${String(cur)===String(v)}">${t}</button>`).join("")}</div>`;
  const ready=!!REP.data&&!REP.loading&&!repRange().error&&REP.data.key===reportQueryKey();
  return `<div class="panel noprint" style="margin-bottom:12px">
    ${seg("period",[["month","이번 달"],["last","지난 달"],["7","최근 7일"],["30","최근 30일"],["custom","직접"]],REP.period)}
    ${REP.period==="custom"?`<div class="grid2" style="margin-top:8px"><label>시작일<input class="f-in" type="date" id="repFrom" value="${esc(REP.from)}"></label><label>종료일<input class="f-in" type="date" id="repTo" value="${esc(REP.to)}"></label></div>`:""}
    <div class="grid2" style="margin-top:8px"><select class="f-in" id="repDong" aria-label="보고서 동">${dongOptions(REP.dong)}</select><label class="muted" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="repPhotos" ${REP.photos?"checked":""}> 사진 부록</label></div>
    <div style="margin-top:8px"><span class="muted small">점검 내역 범위</span>${seg("detail",[["issues","이상 발견만"],["all","전체 점검"]],REP.detail||"issues")}</div>
    <label class="muted" style="display:flex;gap:8px;align-items:center;margin-top:6px"><input type="checkbox" id="repInline" ${REP.inlinePh?"checked":""}> 점검 내역 표에 사진 칸</label>
    <p class="muted small">A4 세로·배율 100%를 권장해요. 브라우저의 머리글·바닥글을 끄면 제목·주소 중복을 줄일 수 있어요. 미리보기의 표시 한도와 관계없이 선택한 내역·사진 전체를 출력해요.</p>
    <div class="split"><button class="btn sm" id="repPrint" ${ready?"":"disabled"}>인쇄 / PDF 저장</button>${dl?`<button class="btn ghost sm" id="csv7" ${ready?"":"disabled"}>표 CSV</button>`:""}${navigator.share?`<button class="btn ghost sm" id="repShare" ${ready?"":"disabled"}>요약 공유</button>`:""}<span class="muted" style="align-self:center;font-size:12px">${REP.loading?"기간 기록 불러오는 중…":ready?`기간 조회 완료 · ${repDate(REP.data.at,true)}`:esc(REP.err||"")}</span></div></div>`;
}
function reportSection(forPrint=false){
  if(REP.data&&REP.data.key!==reportQueryKey())REP.data=null;
  if(REP.data?.owner&&(REP.data.owner.actor!==S.me||REP.data.owner.database!==db||REP.data.owner.firebase!==FB))REP.data=null;
  const range=repRange();if(range.error){REP.data=null;REP.err=range.error}
  const controls=reportControls();
  if(!REP.data&&!REP.loading&&!REP.err)setTimeout(repLoad,0);
  if(!REP.data)return controls+`<div class="panel"><p role="${REP.err?"alert":"status"}">${esc(REP.err||"기간 전체 기록을 불러오는 중이에요…")}</p>${REP.err&&!range.error?`<button class="btn sm" id="repRefresh">다시 불러오기</button>`:""}</div>`;
  const {a,b,lights,ins,all,open,pats,pend,edits,byDong,byWho,uniqueInspected,incompleteCount}=reportData();
  const cnt=r=>ins.filter(i=>i.result===r).length;
  const faults={};ins.forEach(i=>inspectionFaults(i).forEach(f=>faults[f]=(faults[f]||0)+1));const faultTop=Object.entries(faults).sort((x,y)=>y[1]-x[1]);
  // 6-month trend from everything loaded (not just the period)
  const trendAt=Date.now(),months=Array.from({length:6},(_,index)=>repMonthKey(repMonthStart(trendAt,index-5)));
  const trend=months.map(m=>{const ii=all.filter(i=>repMonthKey(i.date)===m);return{m,ok:ii.filter(i=>i.result==="정상").length,warn:ii.filter(i=>i.result==="점검필요").length,bad:ii.filter(i=>i.result==="고장").length}});const tmax=Math.max(1,...trend.map(t=>t.ok+t.warn+t.bad));
  const detailRows=REP.detail==="all"?ins:ins.filter(i=>i.result!=="정상"),found=detailRows.slice(0,forPrint?undefined:100);
  const longNotes=forPrint?found.filter(i=>String(i.memo||"").length>600||String(i.memo||"").split("\n").length>10):[],noteNumbers=new Map(longNotes.map((i,n)=>[i,n+1]));
  const memoHTML=i=>!i.memo?"":noteNumbers.has(i)?`<br><span class="muted">${esc(String(i.memo).slice(0,180))}…</span><br><strong>전체 내용: 상세 메모 ${noteNumbers.get(i)}번</strong>`:`<br><span class="muted" style="white-space:pre-wrap">${esc(i.memo)}</span>`;
  const title=`${dongLabel(REP.dong)} 가로등·보안등 점검 보고서`;
  const periodTxt=`${repDate(a)} ~ ${repDate(b)}`;
  const photoAppendix=REP.photos?repPhotoAppendix(ins,{all:forPrint,load:!forPrint}):"";
  return controls+`<div class="rep" id="repBody">
    <div class="cover"><h2>${esc(title)}</h2><div class="muted">기간 ${periodTxt} · 작성 ${repDate(Date.now(),true)} · ${esc(S.names[S.me]||"담당자")}</div><div class="report-meta"><span>선택 범위: ${esc(dongLabel(REP.dong))}</span><span>기간 자료 조회: ${repDate(REP.data.at,true)}</span><span>자료 출처: ${esc(reportSourceText())}</span><span>내역 범위: ${REP.detail==="all"?"전체 점검":"이상 발견만"} · 사진 부록 ${REP.photos?"포함":"제외"}</span></div></div>
    <div class="kpi"><div><b>${lights.length.toLocaleString()}</b><span>현재 대상 시설</span></div><div><b>${ins.length}</b><span>기간 점검 기록 건수</span></div><div><b>${open.length}</b><span>현재 조치 필요</span></div>
      <div><b style="color:var(--ok)">${cnt("정상")}</b><span>정상</span></div><div><b style="color:var(--warn)">${cnt("점검필요")}</b><span>점검필요</span></div><div><b style="color:var(--bad)">${cnt("고장")}</b><span>고장</span></div></div>
    <div class="report-reading-notes"><p><b>정식 점검 시설 ${uniqueInspected}개 · 미완료 기록 ${incompleteCount}건</b> · 정식 점검 시설은 미완료를 제외하고 시설별로 한 번만 세요. 완료 구분이 없는 이전 기록은 포함해요.</p><p>점검은 기록 건수이며, 같은 시설의 반복 점검을 포함해요. 현재 대상 시설·현재 조치 필요는 작성 시점의 현황으로 기간 실적과 달라요.</p><p>행정동은 현재 시설 정보를 우선 사용해요. 현재 시설이 없는 동의 과거 기록도 포함하고, 확인되지 않은 동은 별도로 집계해요.</p><p>${REP.dong==="전체"?"순찰은 선택 기간의 전체 세션이에요.":"순찰은 선택한 동이 포함된 전체 세션의 거리·통과·표시예요. 해당 동 안의 구간만 계산한 값은 아니에요."} 누적 통과 기록은 같은 시설의 중복을 포함하며 점등 확인 건수가 아니에요.</p></div>
    <h3>월별 점검 추이 <span class="muted">최근 6개월</span></h3>
    <div class="trend">${trend.map(t=>{const tot=t.ok+t.warn+t.bad;const h=v=>Math.round(v/tmax*84);return `<div class="m"><b>${tot||""}</b><div class="bar" style="height:${h(tot)}px">${t.ok?`<i style="height:${h(t.ok)}px;background:var(--ok)" title="정상 ${t.ok}"></i>`:""}${t.warn?`<i style="height:${h(t.warn)}px;background:var(--warn)" title="점검필요 ${t.warn}"></i>`:""}${t.bad?`<i style="height:${h(t.bad)}px;background:var(--bad)" title="고장 ${t.bad}"></i>`:""}</div><small>${t.m.slice(2)}</small></div>`}).join("")}</div>
    <div class="legend"><span><i style="background:var(--ok)"></i>정상</span><span><i style="background:var(--warn)"></i>점검필요</span><span><i style="background:var(--bad)"></i>고장</span></div>
    <h3>행정동별</h3><table><thead><tr><th>행정동</th><th class="n">등 수</th><th class="n">점검</th><th class="n">고장 발견</th><th class="n">현재 조치 필요</th></tr></thead><tbody>${byDong.map(r=>`<tr><td>${esc(r.d)}</td><td class="n">${r.n.toLocaleString()}</td><td class="n">${r.insp}</td><td class="n">${r.bad}</td><td class="n">${r.open}</td></tr>`).join("")}</tbody></table>
    <h3>점검자별</h3>${byWho.length?`<table><thead><tr><th>점검자</th><th class="n">점검</th><th class="n">이상 발견</th><th class="n">순찰 표시</th><th class="n">사진</th></tr></thead><tbody>${byWho.map(r=>`<tr><td>${esc(S.names[r.w]||"점검자")}</td><td class="n">${r.n}</td><td class="n">${r.bad}</td><td class="n">${r.pt}</td><td class="n">${r.ph}</td></tr>`).join("")}</tbody></table>`:`<p class="muted">기간 내 점검 기록이 없어요.</p>`}
    ${faultTop.length?`<h3>불량 항목</h3><table><tbody>${faultTop.map(([f,n])=>`<tr><td>${esc(f)}</td><td class="n">${n}</td></tr>`).join("")}</tbody></table>`:""}
    <h3>순찰·등록·수정</h3><table><tbody><tr><td>야간 순찰</td><td class="report-summary-value">${pats.length}회 · ${(pats.reduce((s,p)=>s+(p.dist||0),0)/1000).toFixed(1)}km · 누적 통과 ${pats.reduce((s,p)=>s+(p.passed||[]).length,0)}개 · 표시 ${pats.reduce((s,p)=>s+(p.marks||[]).length,0)}건</td></tr><tr><td>현장 등록(미등록)</td><td class="n">${pend.length}건 (대장반영 ${pend.filter(l=>l.reg==="대장반영").length} · 반려 ${pend.filter(l=>l.reg==="반려").length})</td></tr><tr><td>등 정보 수정</td><td class="n">${edits.length}건</td></tr></tbody></table>
    <h3>${REP.detail==="all"?"점검 내역":"이상 발견 내역"} <span class="muted">${found.length}${detailRows.length>found.length?" / "+detailRows.length:""}건</span></h3>
    ${found.length?`<table class="report-findings-table"><colgroup><col class="col-date"><col class="col-light"><col class="col-result"><col>${REP.inlinePh?'<col class="col-photo">':""}</colgroup><thead><tr><th>일시</th><th>등</th><th>결과</th><th>내용</th>${REP.inlinePh?`<th>사진</th>`:""}</tr></thead><tbody>${found.map(i=>`<tr data-report-inspection="${esc(i.id||"")}"><td>${repDate(i.date,true)}</td><td><b>${esc(i.code)}</b><br><span class="muted">${esc((byId(i.lightId)||{}).dong||i.dong||"")} · ${esc(S.names[i.inspector]||"점검자")}</span></td><td><span class="chip st-${esc(i.result)}">${esc(i.result)}</span></td><td>${inspectionFaults(i).map(esc).join(", ")}${memoHTML(i)}${i.patrol?`<br><span class="muted">야간 순찰</span>`:""}</td>${REP.inlinePh?`<td class="phcell">${inspectionThumbs(i).slice(0,2).map(t=>`<img src="${esc(safeImageSrc(t.t))}" alt="${esc(t.label||"")}" title="${esc(t.label||"")}">`).join("")||(i.photo?`<img src="${esc(safeImageSrc(i.photo))}" alt="">`:"")}</td>`:""}</tr>`).join("")}</tbody></table>`:`<p class="muted">${REP.detail==="all"?"기간 내 점검 기록이 없어요.":"기간 내 이상 발견이 없어요."}</p>`}
    ${!forPrint&&detailRows.length>found.length?'<p class="report-preview-note">화면은 일부 내역만 표시하며 인쇄 / PDF에는 선택한 전체 내역이 포함돼요.</p>':""}
    <h3>현재 조치 필요 등 <span class="muted">${open.length}</span></h3>
    ${open.length?`<table><thead><tr><th>등</th><th>상태</th><th>마지막 점검</th><th>위치</th></tr></thead><tbody>${open.slice(0,forPrint?undefined:150).map(l=>`<tr><td><b>${esc(l.code)}</b><br><span class="muted">${esc(l.dong)}</span></td><td><span class="chip st-${esc(l.status)}">${esc(l.status)}</span></td><td style="white-space:nowrap">${repDate(l.lastInspected)}</td><td class="muted">${esc(l.address||"")}</td></tr>`).join("")}</tbody></table>${!forPrint&&open.length>150?`<p class="muted">외 ${open.length-150}개</p>`:""}`:`<p class="muted">모든 등이 정상이에요.</p>`}
    ${longNotes.length?`<section class="report-long-notes"><h3>상세 메모 · 긴 점검 내용</h3>${longNotes.map((i,n)=>`<article class="report-long-note"><h4>${n+1}. ${esc(i.code)} · ${repDate(i.date,true)} · ${esc(i.result)}</h4><p>${esc(i.memo)}</p></article>`).join("")}</section>`:""}
    ${photoAppendix}
    <p class="muted" style="margin-top:16px;font-size:11px">${REP.data?`조회한 기간 기록으로 집계했어요. 자료 기준 ${repDate(REP.data.at,true)} · ${esc(reportSourceText())}.`:""} 밝기·조명 범위는 모델 추정이며 실측값이 아니에요.</p>
  </div>`;
}
/* photo appendix: full-size photos of the period's inspections, before/after pairs side by side, loaded on demand */
const REP_PH={docs:{},pending:new Map(),loading:false,scope:"bad",size:"m",page:0,printing:false,cleanup:null};
function reportPhoto(id){
  if(REP_PH.docs[id])return Promise.resolve(REP_PH.docs[id]);
  if(REP_PH.pending.has(id))return REP_PH.pending.get(id);
  const task=Promise.resolve().then(()=>getPhoto(id)).then(value=>REP_PH.docs[id]=value||{missing:true}).catch(()=>REP_PH.docs[id]={missing:true}).finally(()=>REP_PH.pending.delete(id));
  REP_PH.pending.set(id,task);return task;
}
async function loadReportPhotos(items,progress){
  const ids=[...new Set(items.filter(x=>x.id).map(x=>x.id))];let cursor=0,done=0;
  await Promise.all(Array.from({length:Math.min(3,ids.length)},async()=>{while(cursor<ids.length){const id=ids[cursor++];await reportPhoto(id);if(progress)progress(++done,ids.length)}}));
}
function repPhotoAppendix(ins,options={}){
  const all=options.items||DGReporting.photoItems(ins,inspectionThumbs,REP_PH.scope);
  const size=options.size||REP_PH.size,names=options.names||S.names;
  const page=DGReporting.photoPage(all,size,REP_PH.page),items=options.all?all:page.items;
  if(!options.all)REP_PH.page=page.page;
  if(options.load!==false&&items.some(x=>x.id&&!REP_PH.docs[x.id])&&!REP_PH.loading){
    REP_PH.loading=true;loadReportPhotos(items).finally(()=>{REP_PH.loading=false;render()});
  }
  const ctl=options.all?"":'<div class="split noprint" style="margin:0 0 8px"><div class="seg">'+[["bad","이상 건만"],["all","기간 내 전부"]].map(([v,t])=>'<button type="button" data-repph="scope" data-v="'+v+'" aria-pressed="'+(REP_PH.scope===v)+'">'+t+'</button>').join("")+'</div><div class="seg">'+[["s","작게"],["m","보통"],["l","크게"]].map(([v,t])=>'<button type="button" data-repph="size" data-v="'+v+'" aria-pressed="'+(REP_PH.size===v)+'">'+t+'</button>').join("")+'</div></div>';
  const paging=options.all?"":'<p class="muted noprint">선택한 전체 '+all.length+'장 · 미리보기 '+page.first+'–'+page.last+'장 ('+(page.page+1)+'/'+page.pages+'쪽). 인쇄 / PDF에는 선택한 사진 전체가 포함돼요.</p>'+(page.pages>1?'<div class="split noprint"><button class="btn ghost sm" data-repph-page="'+(page.page-1)+'"'+(page.page===0?' disabled':'')+'>이전 사진</button><button class="btn ghost sm" data-repph-page="'+(page.page+1)+'"'+(page.page+1>=page.pages?' disabled':'')+'>다음 사진</button></div>':"");
  const fig=x=>{
    const d=x.id?REP_PH.docs[x.id]:null,src=safeImageSrc(x.full||(d&&d.data)||x.t);
    const fallback=x.id&&!(d&&d.data),note=fallback?(d?.missing?'원본 조회 실패 · 보관된 미리보기':'원본 확인 전 · 미리보기'):"";
    return '<figure>'+(src?'<img src="'+esc(src)+'" alt="'+esc(x.label)+'" loading="eager">':'<div class="notice">사진을 불러올 수 없어요.</div>')+'<figcaption><b>'+esc(x.code)+'</b> · '+esc(x.label)+(x.result!=="정상"?' · '+esc(x.result):"")+'<br>'+repDate(x.date,true)+' · '+esc(names[x.by]||"점검자")+(d?.note?' · '+esc(d.note):"")+(note?'<br><strong>'+note+'</strong>':"")+'</figcaption></figure>';
  };
  const blocks=DGReporting.photoGroups(items,REP_PH.docs).map(({before,after,rest})=>(before&&after?'<div class="pair-ba"><div class="pl">동일 작업·점검의 조치 전 · 후</div>'+fig(before)+fig(after)+'</div>':"")+rest.map(fig).join("")+(before&&!after?fig(before):"")+(after&&!before?fig(after):"")).join("");
  const missing=items.filter(x=>x.id&&REP_PH.docs[x.id]?.missing).length;
  return '<section id="repPhotoAppendix"'+(items.length?' class="has-photos"':'')+'><h3>부록 · 사진 <span class="muted">선택 전체 '+all.length+'장</span></h3>'+ctl+paging+(REP_PH.loading&&!options.all?'<p class="muted noprint" role="status">원본 사진 불러오는 중…</p>':"")+(missing?'<p class="notice">원본을 확인하지 못한 사진 '+missing+'장. 각 사진에 미리보기 대체 여부를 표시했어요.</p>'+(!options.all?'<button class="btn ghost sm noprint" id="repPhotosRetry">원본 다시 조회</button>':""):"")+(items.length?'<div class="psheet ph-'+esc(size)+'">'+blocks+'</div>':'<p class="muted">선택한 범위에 첨부된 사진이 없어요.</p>')+'</section>';
}
/* Prepare a frozen, complete print view. Preview pagination never limits the output. */
function prepareDossierPrint(target){
  const table=target.querySelector(".report-dossier-table");if(!table)return;
  const notes=[];
  for(const memo of table.querySelectorAll(".dossier-memo")){
    const text=memo.textContent||"";if(text.length<=600&&text.split("\n").length<=10)continue;
    const row=memo.closest("tr"),label=[...row.cells].slice(0,3).map(c=>c.textContent).join(" · ");
    notes.push({text,label});memo.textContent=text.slice(0,180)+"…";
    const ref=document.createElement("strong");ref.textContent="전체 내용: 상세 메모 "+notes.length+"번";
    memo.append(document.createElement("br"),ref);
  }
  if(notes.length){
    const appendix=document.createElement("section");appendix.className="report-long-notes";
    appendix.innerHTML='<h3>상세 메모 · 긴 점검 내용</h3>'+notes.map((n,i)=>'<article class="report-long-note"><h4>'+(i+1)+'. '+esc(n.label)+'</h4><p>'+esc(n.text)+'</p></article>').join("");
    table.after(appendix);
  }
}
async function printSheet(btn){
  if(btn?.id==="repPrint"&&repRange().error)return toast(repRange().error);
  const sheet=document.querySelector("#sheet"),report=sheet?.querySelector("#repBody");
  if(!sheet?.classList.contains("open"))return;
  if(report&&(!REP.data||REP.loading||REP.err||REP.data.key!==reportQueryKey()))return toast("기간 자료를 다시 조회한 뒤 인쇄해 주세요.");
  const generation=navGen(),actor=S.me,database=db,firebase=FB,role=myRole(),source=report||sheet.firstElementChild,data=REP.data;
  const signature=()=>JSON.stringify([reportQueryKey(),REP.dong,REP.photos,REP.inlinePh,REP.detail,REP_PH.scope,REP_PH.size]);
  const signatureAt=signature(),scope=REP_PH.scope,size=REP_PH.size,names={...S.names};
  const isCurrent=()=>navAlive(generation)&&S.me===actor&&db===database&&FB===firebase&&myRole()===role&&sheet.classList.contains("open")&&(report?!!sheet.querySelector("#repBody")&&REP.data===data&&!REP.loading&&!REP.err&&signature()===signatureAt:source?.isConnected);
  const html=report?reportSection(true):sheet.innerHTML;
  const title=report?`동구가로등_기간보고서_${repDate(repRange().a)}-${repDate(repRange().b)}`:(sheet.querySelector("h2,h3")?.textContent||"동구 가로등 출력");
  const items=report&&REP.photos?DGReporting.photoItems(reportData().ins,inspectionThumbs,scope):null;
  try{
    await DongguPrint.run({html,title,button:btn,isCurrent,kind:sheet.querySelector(".qrgrid")?"labels":"report",prepare:async target=>{
      prepareDossierPrint(target);if(!items)return;
      await loadReportPhotos(items,(done,total)=>{if(btn?.isConnected&&isCurrent())btn.textContent="사진 준비 "+done+"/"+total});
      if(!isCurrent())return;
      const appendix=target.querySelector("#repPhotoAppendix");if(appendix)appendix.outerHTML=repPhotoAppendix([],{all:true,load:false,items,size,names});
    }});
  }catch(error){toast(error.message||"인쇄 자료를 준비하지 못했어요.")}
}
function repSummaryText(){const {a,b,ins,open,pats,uniqueInspected,incompleteCount}=reportData();
  return `[${dongLabel(REP.dong)} 가로등 점검 요약] ${repDate(a)}~${repDate(b)}\n점검 ${ins.length}건 (정상 ${ins.filter(i=>i.result==="정상").length} · 점검필요 ${ins.filter(i=>i.result==="점검필요").length} · 고장 ${ins.filter(i=>i.result==="고장").length})\n정식 점검 시설 ${uniqueInspected}개 · 미완료 기록 ${incompleteCount}건\n현재 조치 필요 ${open.length}개\n야간 순찰 ${pats.length}회`}
async function exportReportCSV(){
  const range=repRange();if(range.error){REP.err=range.error;REP.data=null;toast(range.error);render();return}
  if(REP.data&&REP.data.key!==reportQueryKey())REP.data=null;
  if(!REP.data){await repLoad();if(!REP.data){toast("전체 기간 기록을 불러온 뒤 내보내세요.");return}}
  const q=csvCell;const {a,b,byDong,byWho}=reportData();
  const rows=[["구분","항목","등 수","점검","정상","점검필요","고장","현재 조치 필요"]];
  for(const r of byDong)rows.push(["행정동",r.d,r.n,r.insp,r.ok,r.warn,r.bad,r.open]);
  for(const r of byWho)rows.push(["점검자",S.names[r.w]||r.w,"",r.n,r.ok,r.warn,r.fault,""]);
  const csv="\ufeff"+rows.map(r=>r.map(q).join(",")).join("\r\n");
  try{await dl.save({filename:`동구가로등_보고서_${repDate(a).replace(/\./g,"")}-${repDate(b).replace(/\./g,"")}.csv`,data:csv})}catch(e){if(e&&e.code!=="cancelled"&&e.code!=="declined")toast("파일을 내려받지 못했어요.")}
}
/* per-light dossier: registry, status, inspections, photos — for a complaint file or a repair order */
async function openLightDossier(id){
  const l=byId(id);if(!l)return;const g=navGen();
  let rows,photos,workflow;try{[rows,photos,workflow]=await Promise.all([listAllRecords("inspections",{where:[["lightId","==",id]],orderBy:[["date","desc"]]}),listAllRecords("photos",{where:[["lightId","==",id]],orderBy:[["at","desc"]]}),DGWorkflows.facilitySection(id,{omitExistingDetails:true})]);photos.forEach(r=>GAL[r.id]=r)}catch(e){if(navAlive(g))toast("전체 이력을 불러오지 못했어요: "+(e.message||"연결을 확인하세요."));return}
  if(!navAlive(g))return; // the user moved on while records were loading
  await ensureRepPhotos(l);
  if(!navAlive(g))return;
  navRoute("dossier:"+id,()=>openLightDossier(id));
  openSheet(`<div class="sheet-head noprint"><div><h3>등 이력서</h3><div class="muted">${esc(l.code)} · 인쇄하거나 PDF로 저장</div></div><button class="x" aria-label="닫기" data-close>×</button></div>
    <div class="split noprint" style="margin:0 0 10px"><button class="btn sm" id="psPrint">인쇄 / PDF 저장</button></div>
    <div class="rep"><div class="cover" style="display:flex;gap:14px;align-items:flex-start"><div style="flex:1;min-width:0"><h2>${kindBadge(l.kind)}${esc(l.code)} <span class="chip st-${esc(l.status)}">${esc(l.status)}</span></h2><div class="muted">${esc(l.dong)}${l.road?` · ${esc(l.road)}`:""} · ${esc(l.address||"")} · 출력 ${fmtDT(Date.now())}</div></div>${(()=>{const rs=repSlots(l);const imgs=REP_SLOTS.map(k=>{const e=rs[k];if(!e)return null;const src=e.legacy||(e.id&&GAL[e.id]&&GAL[e.id].data)||(l.photoId===e.id?l.photoT:null);return src?`<img class="repimg" src="${esc(safeImageSrc(src))}" alt="대표 사진 ${k}" title="${k}">`:null}).filter(Boolean);return imgs.length?`<div class="repimgs">${imgs.join("")}</div>`:""})()}</div>
    <h3>대장 정보</h3><table><tbody><tr><td>관리ID</td><td>${esc(l.lampId||"")}</td><td>종류</td><td>${esc(l.kind||"")}</td></tr><tr><td>광원</td><td>${esc(l.lampType||"")}</td><td>등주</td><td>${esc(l.pole||"")}</td></tr><tr><td>점멸기</td><td>${esc(l.sw||"")}</td><td>전주번호</td><td>${esc(l.poleNo||"")}</td></tr><tr><td>좌표</td><td>${typeof l.lat==="number"?`${l.lat.toFixed(6)}, ${l.lng.toFixed(6)}`:""}</td><td>마지막 점검</td><td>${fmtD(l.lastInspected)}</td></tr>${l.note?`<tr><td>비고</td><td colspan="3">${esc(l.note)}</td></tr>`:""}${l.redoNote?`<tr><td>재점검 요청</td><td colspan="3">${esc(l.redoNote)}</td></tr>`:""}</tbody></table>
    <h3>점검 이력 <span class="muted">${rows.length}</span></h3>${rows.length?`<table class="report-dossier-table"><colgroup><col class="col-date"><col class="col-result"><col class="col-who"><col></colgroup><thead><tr><th>일시</th><th>결과</th><th>점검자</th><th>내용</th></tr></thead><tbody>${rows.map(i=>`<tr><td style="white-space:nowrap">${fmtDT(i.date)}</td><td><span class="chip st-${esc(i.result)}">${esc(i.result)}</span></td><td>${esc(S.names[i.inspector]||"점검자")}</td><td>${inspectionFaults(i).map(esc).join(", ")}${typeof i.tiltDeg==="number"?` · 기울기 ${i.tiltDeg.toFixed(1)}°`:""}${typeof i.posDist==="number"?` · 📍${i.posDist}m`:""}${i.memo?`<br><span class="muted dossier-memo">${esc(i.memo)}</span>`:""}${i.reviewedAt?`<br><span class="muted">검수 ${fmtD(i.reviewedAt)}</span>`:""}</td></tr>`).join("")}</tbody></table>`:`<p class="muted">점검 기록이 없어요.</p>`}
    ${l.edits&&l.edits.length?`<h3>정보 변경 이력</h3><div class="panel">${editHistory(l)}</div>`:""}
    ${workflow}
    ${PT_LAST[l.id]?`<h3>순찰</h3><p>마지막 순찰 기록 ${fmtD(PT_LAST[l.id].at)}${PT_LAST[l.id].mark?` (${esc(PT_LAST[l.id].mark)})`:" · GPS 근접 통과(점등 미확인)"}</p>`:""}
    ${photos.length?`<h3>사진 <span class="muted">${photos.length}</span></h3><div class="psheet">${photos.map((r,i)=>`<figure><img src="${esc(safeImageSrc(r.data))}" alt=""><figcaption>${i+1}. ${esc(r.label||"")} · ${fmtDT(r.at)}${r.note?` · ${esc(r.note)}`:""}</figcaption></figure>`).join("")}</div>`:""}
    </div>`);
}
function inspReviewSection(){
  const all=IR.more||S.insp;const ls=inspList();const who=[...new Set(all.map(i=>i.inspector).filter(Boolean))];
  const seg=(key,opts,cur)=>`<div class="seg" style="margin:0 0 8px">${opts.map(([v,t])=>`<button type="button" data-ir="${key}" data-v="${v}" aria-pressed="${String(cur)===String(v)}">${t}</button>`).join("")}</div>`;
  const byWho=who.map(w=>({w,n:ls.filter(i=>i.inspector===w).length})).filter(x=>x.n).sort((a,b)=>b.n-a.n);
  const cnt=r=>ls.filter(i=>i.result===r).length;
  const faultTop=(()=>{const m={};ls.forEach(i=>inspectionFaults(i).forEach(f=>m[f]=(m[f]||0)+1));return Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,4)})();
  return `<details class="help"><summary>검수는 이렇게</summary><p>현장에서 올라온 점검 결과를 기간·점검자·결과별로 훑어보고, 사진과 점검표를 확인한 뒤 "확인"을 눌러 검수 도장을 찍어요. 다시 봐야 하면 "재점검 요청"으로 돌려보내요.</p></details>
  ${seg("period",[[7,"7일"],[30,"30일"],[90,"90일"],[0,"전체"]],IR.period)}
  ${seg("result",[["전체","모든 결과"],["정상","정상"],["점검필요","점검필요"],["고장","고장"]],IR.result)}
  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 8px"><select class="f-in" id="irWho" style="flex:1"><option value="전체">모든 점검자</option>${who.map(w=>`<option value="${esc(w)}" ${IR.who===w?"selected":""}>${esc(S.names[w]||"점검자 "+w.slice(0,6))}</option>`).join("")}</select>
    <label class="muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="irOnly" ${IR.only?"checked":""}> 미확인만</label></div>
  <div class="tally" style="margin:4px 0 10px"><button tabindex=-1 style="--c:var(--ink-2)"><b>${ls.length}</b><span>점검 건</span></button><button tabindex=-1 style="--c:var(--ok)"><b>${cnt("정상")}</b><span>정상</span></button><button tabindex=-1 style="--c:var(--warn)"><b>${cnt("점검필요")}</b><span>점검필요</span></button><button tabindex=-1 style="--c:var(--bad)"><b>${cnt("고장")}</b><span>고장</span></button></div>
  ${byWho.length?`<div class="muted" style="margin:0 0 8px">점검자별: ${byWho.map(x=>`${esc(S.names[x.w]||"점검자")} ${x.n}건`).join(" · ")}${faultTop.length?`<br>불량 항목: ${faultTop.map(([f,n])=>`${esc(f)} ${n}`).join(" · ")}`:""}</div>`:""}
  ${ls.length?`<div class="list">${ls.slice(0,IR.show).map(i=>{const l=byId(i.lightId);return `<div class="panel" style="border-left:5px solid ${i.result==="고장"?"var(--bad)":i.result==="점검필요"?"var(--warn)":"var(--ok)"}">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${l?kindBadge(l.kind):""}<b>${esc(i.code)}</b><span class="chip st-${esc(i.result)}">${esc(i.result)}</span>${i.patrol?`<span class="reg">순찰</span>`:""}${i.redo?`<span class="reg np">재점검 요청</span>`:""}<span class="muted" style="margin-left:auto">${fmtDT(i.date)}</span></div>
    <div class="muted">${esc(S.names[i.inspector]||"점검자")}${l?` · ${esc(l.dong)}`:""}${typeof i.tiltDeg==="number"?` · 기울기 ${i.tiltDeg.toFixed(1)}°`:""}${i.checks&&Object.keys(i.checks).length?` · 점검표 ${Object.values(i.checks).filter(v=>v==="ok").length}/${Object.keys(i.checks).length} 양호`:""}</div>
    ${inspectionFaults(i).length?`<div class="muted">불량: ${inspectionFaults(i).map(esc).join(", ")}</div>`:""}${i.memo?`<div style="margin-top:4px">${esc(i.memo)}</div>`:""}
    ${inspectionThumbs(i).length?`<div class="pgrid">${inspectionThumbs(i).map(t=>`<button type="button" data-pview="${esc(t.id)}"><img src="${esc(safeImageSrc(t.t))}" alt="${esc(t.label||"")}" loading="lazy"><div class="lab">${esc(t.label||"")}</div></button>`).join("")}</div>`:i.photo?`<img class="thumb" src="${esc(safeImageSrc(i.photo))}" alt="" style="max-height:140px">`:""}
    <div class="split">${!validInspectionEvidence(i)?`<span class="muted">사진 형식 오류 · 원본을 확인한 뒤 복구해 주세요.</span>`:i.reviewedAt?`<span class="muted" style="align-self:center">✓ ${esc(S.names[i.reviewedBy]||"관리자")} 확인 ${fmtD(i.reviewedAt)}</span>`:can("admin")?`<button class="btn sm" data-ichk="${esc(i.id)}">확인</button>`:`<span class="muted" style="align-self:center">미확인</span>`}${can("admin")&&!i.redo&&!i.patrol?`<button class="btn ghost sm" data-iredo="${esc(i.id)}">재점검 요청</button>`:""}<button class="btn ghost sm" data-light="${esc(i.lightId)}">등 열기</button></div></div>`}).join("")}
    ${ls.length>IR.show?`<button class="btn ghost block" id="irMore">더 보기 · ${ls.length-IR.show}건 남음</button>`:""}</div>`:`<div class="empty">이 조건에 맞는 점검 기록이 없어요.</div>`}
  ${!IR.more&&S.insp.length>=40?`<p class="muted" style="margin:0 0 6px">최근 점검 40건만 불러와 있어요. 오래된 검수 대기까지 보려면 전체를 불러오세요.</p>`:""}<div class="split">${!IR.more?`<button class="btn ghost sm" id="irLoad" ${IR.loading?"disabled":""}>${IR.loading?"불러오는 중…":"전체 점검 기록 불러오기"}</button>`:`<span class="muted" style="align-self:center">전체 ${IR.more.length}건 · <button class="btn ghost sm" id="irLoad">새로고침</button></span>`}${dl?`<button class="btn ghost sm" id="csv">점검 이력 CSV 내려받기</button><button class="btn ghost sm" id="csv2">가로등 대장 CSV 내려받기</button>`:""}</div>`;
}
/* A redo request changes the light only when this inspection is the light's latest, and never lowers 고장/수리중 —
   the request is still recorded (redoNote) so the light shows up as 재점검 요청. */
function redoLightPatch(light,insp,reason,now){
  if((Number(light&&light.lastInspected)||0)>(Number(insp.date)||0))return null;
  return ["고장","수리중"].includes(light&&light.status)?{redoNote:reason,updatedAt:now}:{status:"점검필요",lastResult:"점검필요",redoNote:reason,statusAt:now,updatedAt:now};
}
async function inspReview(id,redo){
  if(!need("admin"))return;
  const i=(IR.more||S.insp).find(x=>x.id===id);if(!i)return;
  let reason="";if(redo){const value=await dgPrompt(`${i.code} 재점검을 요청하는 이유 (점검자에게 보여요)`,{title:"재점검 요청",multiline:true,maxLength:200,ok:"요청"});if(value==null)return;reason=value.trim().slice(0,200)||"재점검 요청"}
  let lightNote="";
  const now=Date.now(),patch=redo?{redo:true,redoNote:reason,redoBy:S.me||null,redoAt:now}:{reviewedBy:S.me||null,reviewedAt:now};
  const ok=await write(async()=>{
    const inspectionRef=db.doc("inspections/"+id);
    if(FB){await FB.fs.runTransaction(async tx=>{
      const snap=await tx.get(inspectionRef);if(!snap.exists)throw new Error("점검 기록이 없습니다.");const current=snap.data();
      if(!redo){if(!validInspectionEvidence(current))throw new Error("사진 형식이 올바르지 않습니다.");
        for(const thumb of inspectionThumbs(current)){const p=await tx.get(FB.fs.doc("photos/"+thumb.id));if(!p.exists||p.data().inspId!==id||p.data().lightId!==current.lightId||p.data().by!==current.inspector||!safeImageSrc(p.data().data))throw new Error("점검 원본 사진의 존재와 연결을 확인하세요.");}}
      const lightRef=FB.fs.doc("lights/"+current.lightId),light=redo?await tx.get(lightRef):null;
      tx.update(inspectionRef,patch);
      const lp=redo?redoLightPatch(light&&light.exists?light.data():{},current,reason,now):null;if(redo&&!lp)lightNote=" 더 최근 점검이 있어 등 상태는 그대로 뒀어요.";
      if(lp)tx.set(lightRef,lp,{merge:true});
    });}else{
      if(!redo){if(!validInspectionEvidence(i))throw new Error("사진 형식 오류");for(const thumb of inspectionThumbs(i)){const photo=await getPhoto(thumb.id);if(!photo||photo.inspId!==id||photo.lightId!==i.lightId||!safeImageSrc(photo.data))throw new Error("원본 사진 연결 오류");}}
      let lightNow={};if(redo){try{lightNow=await lightState(i.lightId,true)}catch(e){lightNow=byId(i.lightId)||{}}}
      const lp=redo?redoLightPatch(lightNow,i,reason,now):null;if(redo&&!lp)lightNote=" 더 최근 점검이 있어 등 상태는 그대로 뒀어요.";
      const ops=[{path:"inspections/"+id,data:patch,merge:true}];if(lp)ops.push({path:"lights/"+i.lightId,data:lp,merge:true});
      if(typeof db.commitMany==="function")await db.commitMany(ops);else{await inspectionRef.update(patch);if(lp)await patchLight(i.lightId,lp)}
    }
  },redo?"":`${i.code} 점검 결과를 확인했어요.`);
  if(ok&&redo)toast(`${i.code} 재점검을 요청했어요.${lightNote}`);
  if(ok&&IR.more){const j=IR.more.findIndex(x=>x.id===id);if(j>=0)IR.more[j]={...IR.more[j],...patch}}
  render();
}
/* ---------- inspection photos: several per inspection, each its own doc in "photos" (≈80 KB), a tiny thumb kept
   in the inspection record; an in-app editor adds a label, red-pen marks and a burned-in caption ---------- */
const PHOTO_MAX=6,PHOTO_LABELS=["전경","표찰","고장 부위","조치 전","조치 후","기타"];
let GAL={};
function renderPhotoStrip(){const box=$("#iPhotos");if(!box||!draft)return;box.innerHTML=(draft.photos||[]).map((ph,i)=>`<div class="pt"><button type="button" style="padding:0;border:0;background:none" data-pedit="${i}"><img src="${ph.thumb}" alt="${esc(ph.label)}"></button><div class="lab">${esc(ph.label)}${ph.marked?" ✎":""}</div><button type="button" class="x" data-pdel="${i}" aria-label="사진 빼기">×</button></div>`).join("")}
async function editPhotoMeta(ph){
  const l=await DGDialog.choose("이 사진은 무엇을 찍은 건가요?",{title:"사진 구분",options:PHOTO_LABELS.map(v=>({value:v,label:v})),value:ph.label});
  if(l==null)return;if(PHOTO_LABELS.includes(String(l).trim()))ph.label=String(l).trim();
  const n=await dgPrompt("사진 설명 (선택)",{title:ph.label,value:ph.note||"",placeholder:"예: 기둥 하단 부식",maxLength:120,ok:"저장"});if(n!=null)ph.note=n.trim().slice(0,120);renderPhotoStrip()}
function captionText(code,note){const d=new Date();const at=(draft&&draft.pos)||(S.near&&S.pos&&Date.now()-(S.pos.at||0)<120000?S.pos:null);const pos=at?` · ${at.lat.toFixed(5)}, ${at.lng.toFixed(5)}`:"";return `${code||""} · ${fmtDT(d.getTime())} · ${S.names[S.me]||"점검자"}${pos}${note?" · "+note:""}`}
let photoEditor=null,photoEditorRun=0;
function cancelPhotoEditor(){photoEditorRun++;if(photoEditor)photoEditor.close(false)}
async function openPhotoEditor(file,{code,onDone,isCurrent=()=>true}){
  cancelPhotoEditor();const run=photoEditorRun,current=()=>run===photoEditorRun&&isCurrent();
  let img;try{img=await decodeFile(file)}catch(e){if(current())toast("사진을 읽지 못했어요.");return false}
  if(!current()){if(img.close)img.close();return false}
  const W=img.width||img.naturalWidth,H=img.height||img.naturalHeight;const r=Math.min(1,1000/Math.max(W,H));
  const base=document.createElement("canvas");base.width=Math.round(W*r);base.height=Math.round(H*r);base.getContext("2d").drawImage(img,0,0,base.width,base.height);if(img.close)img.close();
  const ov=$("#ovl");let strokes=[],cur=null,pen=true,label=PHOTO_LABELS[0],caption=true;
  ov.innerHTML=`<div class="bar"><b>사진 확인</b><span class="muted" style="color:#A9B6CC">${esc(code)}</span><button class="x" id="peX" aria-label="취소">×</button></div>
    <div class="stage"><canvas id="peC"></canvas></div>
    <div class="cap">${PHOTO_LABELS.map(l=>`<button type="button" class="btn ghost sm" data-pelab="${l}" aria-pressed="${l===label}" style="margin:2px">${l}</button>`).join("")}</div>
    <div class="tools"><button type="button" id="pePen" aria-pressed="true">✎ 빨간 펜</button><button type="button" id="peUndo">되돌리기</button><button type="button" id="peCap" aria-pressed="true">캡션 새김</button><input id="peNote" aria-label="사진 설명 (선택)" placeholder="설명 (선택)" maxlength="120" style="flex:1;min-width:120px"><button type="button" class="go" id="peOk">이 사진 추가</button></div>`;
  ov.hidden=false;
  const c=$("#peC");c.width=base.width;c.height=base.height;const ctx=c.getContext("2d");
  const draw=()=>{ctx.drawImage(base,0,0);ctx.strokeStyle="#E8322B";ctx.lineWidth=Math.max(4,c.width/180);ctx.lineCap="round";ctx.lineJoin="round";for(const st of [...strokes,cur].filter(Boolean)){if(st.length<2)continue;ctx.beginPath();ctx.moveTo(st[0][0],st[0][1]);for(const [x,y] of st.slice(1))ctx.lineTo(x,y);ctx.stroke()}};
  draw();
  const pt=ev=>{const b=c.getBoundingClientRect();return[(ev.clientX-b.left)*c.width/b.width,(ev.clientY-b.top)*c.height/b.height]};
  c.addEventListener("pointerdown",ev=>{if(!pen)return;c.setPointerCapture(ev.pointerId);cur=[pt(ev)];ev.preventDefault()});
  c.addEventListener("pointermove",ev=>{if(!cur)return;cur.push(pt(ev));draw()});
  const up=()=>{if(cur){if(cur.length>1)strokes.push(cur);cur=null;draw()}};c.addEventListener("pointerup",up);c.addEventListener("pointercancel",up);
  return new Promise(res=>{
    let closed=false;
    const close=(added=false)=>{if(closed)return;closed=true;ov.hidden=true;ov.innerHTML="";photoEditor=null;DongguUI.close(ov);res(added)};
    photoEditor={close};DongguUI.open(ov,{label:"사진 확인",close:()=>close(false)});
    ov.querySelector("#peX").onclick=()=>close(false);
    ov.querySelector("#pePen").onclick=e=>{pen=!pen;e.currentTarget.setAttribute("aria-pressed",pen)};
    ov.querySelector("#peUndo").onclick=()=>{strokes.pop();draw()};
    ov.querySelector("#peCap").onclick=e=>{caption=!caption;e.currentTarget.setAttribute("aria-pressed",caption)};
    ov.querySelectorAll("[data-pelab]").forEach(b=>b.onclick=()=>{label=b.dataset.pelab;ov.querySelectorAll("[data-pelab]").forEach(x=>x.setAttribute("aria-pressed",x===b))});
    ov.querySelector("#peOk").onclick=()=>{
      if(!current()){close(false);return}
      const note=ov.querySelector("#peNote").value.trim();
      const out=document.createElement("canvas");out.width=c.width;out.height=c.height;const o=out.getContext("2d");o.drawImage(c,0,0);
      if(caption){const fs=Math.max(13,Math.round(out.width/48));o.font=`600 ${fs}px system-ui,sans-serif`;const txt=captionText(code,label);const h=fs*1.8;o.fillStyle="rgba(0,0,0,.55)";o.fillRect(0,out.height-h,out.width,h);o.fillStyle="#fff";o.textBaseline="middle";o.fillText(txt,fs*.6,out.height-h/2,out.width-fs*1.2)}
      const data=out.toDataURL("image/jpeg",.62);
      const th=document.createElement("canvas");const tr=Math.min(1,180/Math.max(out.width,out.height));th.width=Math.round(out.width*tr);th.height=Math.round(out.height*tr);th.getContext("2d").drawImage(out,0,0,th.width,th.height);
      try{onDone({data,thumb:th.toDataURL("image/jpeg",.5),label,note,w:out.width,h:out.height,marked:strokes.length>0});close(true)}catch(e){toast("사진을 추가하지 못했어요. 다시 선택해 주세요.");close(false)}};
  });
}
async function loadGallery(id){
  const box=$("#galBox");if(!box||!db)return;
  try{const rows=await listAllRecords("photos",{where:[["lightId","==",id]],orderBy:[["at","desc"]]});if($("#galBox")!==box)return;rows.forEach(r=>GAL[r.id]=r);
    const n=$("#galN");if(n)n.textContent=rows.length||"";
    if(!rows.length){box.innerHTML=`<span class="muted">아직 사진이 없어요. 점검 결과 저장 때 사진을 붙이면 여기에 쌓여요.</span>`;return}
    const before=rows.find(r=>r.label==="조치 전"),after=rows.find(r=>r.label==="조치 후");
    box.innerHTML=`<div class="pgrid">${rows.map(r=>`<button type="button" data-pview="${esc(r.id)}"><img src="${esc(safeImageSrc(r.data))}" alt="${esc(r.label||"")}" loading="lazy"><div class="lab">${esc(r.label||"")} · ${fmtD(r.at)}</div></button>`).join("")}</div>
      <div class="split noprint">${before&&after?`<button class="btn ghost sm" data-pcmp="${esc(id)}">조치 전·후 비교</button>`:""}<button class="btn ghost sm" data-psheet="${esc(id)}">사진 대지 (인쇄)</button></div>`;
  }catch(e){box.textContent="사진을 불러오지 못했어요."}
}
async function getPhoto(id){if(GAL[id])return GAL[id];try{const d=await db.doc("photos/"+id).get();const v=d&&(typeof d.data==="function"?d.data():d);if(v&&v.data){const r={id,...v};GAL[id]=r;return r}}catch(e){if(['permission-denied','unauthenticated'].includes(String(e.code||'').replace(/^firestore\//,'')))return null}if(globalThis.DGFieldKit){const cached=await DGFieldKit.getPhoto(id);if(cached)return cached}return null}
/* ---------- 대표 사진: up to three reference photos per light (전경·표찰·주변). Each is a "photos" doc; the light record keeps
   only {reps:{slot:{id,at,by}}} plus a ~3 KB thumb (photoT) of the primary one, so lists, patrol cards and map pop-ups
   show it without another read. l.photo = plate crop saved by older scan registrations, treated as the 표찰 slot. ---------- */
const REP_SLOTS=["전경","표찰","주변"],REP_FIELDS={"전경":"repWide","표찰":"repPlate","주변":"repAround"};
const repThumb=l=>{if(!l)return null;const first=REP_SLOTS.map(k=>repSlots(l)[k]).find(Boolean);return first?(DGSecurity.safeImageSrc(first.thumb||first.legacy||(first.id===l.photoId?l.photoT:null))||null):null};
function repSlots(l){
  const r={};if(!l)return r;
  if(l.reps&&typeof l.reps==="object"){for(const k of REP_SLOTS)if(l.reps[k]&&l.reps[k].id)r[k]={...l.reps[k]}}
  else if(l.photoId)r["전경"]={id:l.photoId,at:l.photoAt||null,by:l.photoBy||null,thumb:l.photoT||null};
  if(!r["표찰"]&&l.photo&&!Object.keys(r).length)r["표찰"]={id:null,at:l.foundAt||null,by:l.foundBy||null,legacy:l.photo};
  for(const slot of REP_SLOTS){const key=REP_FIELDS[slot];if(Object.prototype.hasOwnProperty.call(l,key)){if(l[key]&&l[key].id)r[slot]={...l[key]};else delete r[slot]}}
  return r;
}

const repCount=l=>Object.values(repSlots(l)).filter(x=>x.id||x.legacy).length;
function thumbOf(src,max,q){const w=src.width||src.naturalWidth,h=src.height||src.naturalHeight;const r=Math.min(1,max/Math.max(w,h));const c=document.createElement("canvas");c.width=Math.max(1,Math.round(w*r));c.height=Math.max(1,Math.round(h*r));c.getContext("2d").drawImage(src,0,0,c.width,c.height);return c.toDataURL("image/jpeg",q)}
function loadImg(url){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error("img"));i.src=url})}
async function makeRep(file){const img=await decodeFile(file);const w=img.width||img.naturalWidth,h=img.height||img.naturalHeight;const data=thumbOf(img,1000,.7);if(img.close)img.close();const r=Math.min(1,1000/Math.max(w,h));return{data,w:Math.round(w*r),h:Math.round(h*r)}}
// the light-record patch for a new slot map: primary = first filled slot in 전경·표찰·주변 order, its thumb regenerated
async function repPatchFor(reps,pending={},slots=REP_SLOTS){
  const patch={updatedAt:Date.now()};
  for(const slot of slots){const e=reps[slot],key=REP_FIELDS[slot];if(!e||!e.id){patch[key]=null;continue}
    const r=pending[e.id]||await getPhoto(e.id);let thumb=e.thumb||null;if(!thumb&&r)try{thumb=thumbOf(await loadImg(r.data),112,.55)}catch(e){}
    patch[key]={id:e.id,at:e.at||Date.now(),by:e.by||S.me||null,thumb};
  }return patch;
}
const REP_UPLOAD_JOBS=new Map();
async function setRepPhoto(id,file,slot){
  const l=byId(id);if(!l)return false;slot=REP_SLOTS.includes(slot)?slot:REP_SLOTS[0];
  const key=[id,slot,file.name,file.size,file.lastModified].join("|");let job=REP_UPLOAD_JOBS.get(key);
  if(!job){let r;try{r=await makeRep(file)}catch(e){toast("사진을 읽지 못했어요.");return false}
    const now=Date.now(),photoId=DGData.newId("rep");const doc={lightId:l.id,code:l.code,dong:l.dong,label:slot,note:"대표 사진",data:r.data,w:r.w,h:r.h,at:now,by:S.me||null,kind:"rep"};
    const patch=await repPatchFor({[slot]:{id:photoId,at:now,by:S.me||null}},{[photoId]:doc},[slot]);job={id:photoId,doc,patch};REP_UPLOAD_JOBS.set(key,job);
  }
  const ok=await write(async()=>{
    const ops=[{path:"photos/"+job.id,data:job.doc,merge:true},{path:"lights/"+id,data:job.patch,merge:true}];
    if(FB){const batch=FB.fs.batch();for(const op of ops)batch.set(FB.fs.doc(op.path),op.data,{mergeFields:Object.keys(op.data)});await batch.commit()}
    else if(typeof db.commitMany==="function")await db.commitMany(ops);
    else{const ref=db.doc("photos/"+job.id),snap=await ref.get();if(snap&&snap.exists!==false&&typeof snap.data==="function"&&snap.data())await ref.update(job.doc);else await ref.set(job.doc);await patchLight(id,job.patch,job.id+"-slot")}
    GAL[job.id]={id:job.id,...job.doc};
  },`'${slot}' 대표 사진을 넣었어요.`);
  if(ok)REP_UPLOAD_JOBS.delete(key);return ok;
}
async function setRepFromPhoto(id,photoId,slot){
  const l=byId(id),r=await getPhoto(photoId);if(!l||!r||r.lightId!==id){toast("이 등의 사진을 불러오지 못했어요.");return false}
  slot=REP_SLOTS.includes(slot)?slot:(REP_SLOTS.includes(r.label)?r.label:"주변");
  const reps={[slot]:{id:photoId,at:Date.now(),by:S.me||null}};
  return write(async()=>patchLight(id,await repPatchFor(reps,{},[slot])),`이 사진을 '${slot}' 대표 사진으로 정했어요.`);
}
async function clearRepPhoto(id,slot){
  if(!byId(id)||!REP_SLOTS.includes(slot))return false;if(!await dgConfirm(`'${slot}' 대표 사진을 빼요. 사진 이력에는 그대로 남아요.`,{title:"대표 사진을 뺄까요?",ok:"빼기"}))return false;
  return write(()=>patchLight(id,{[REP_FIELDS[slot]]:null,updatedAt:Date.now()}),"대표 사진을 뺐어요.");
}

async function ensureRepPhotos(l){const ids=Object.values(repSlots(l)).map(x=>x.id).filter(Boolean);await Promise.all(ids.filter(i=>!GAL[i]).map(i=>getPhoto(i)))}
async function openRepPhoto(id,slot){
  const l=byId(id);if(!l)return;const e=repSlots(l)[slot];if(!e)return;const g=navGen();
  if(e.id){const r=await getPhoto(e.id);if(!navAlive(g))return;if(r){openPhotoViewer(e.id);return}}
  const src=DGSecurity.safeImageSrc(e.legacy||repThumb(l));if(!src)return;const ov=$("#ovl");ov.hidden=false;
  ov.innerHTML=`<div class="bar"><b>${esc(l.code)}</b><span style="color:#A9B6CC">대표 사진 · ${esc(slot)}</span><button class="x" id="pvX" aria-label="닫기">×</button></div><div class="stage"><img class="full" src="${esc(safeImageSrc(src))}" alt="대표 사진"></div>`;
  ov.querySelector("#pvX").onclick=()=>{ov.hidden=true;ov.innerHTML=""};
}
/* ---------- 위치 확인: while a light is open, compare the phone's GPS with the registered coordinate. The distance is
   saved with the inspection; a big gap can be corrected (admin, with edit history) or left as a suggestion (inspector). ---------- */
const POS_OK=25,POS_FAR=60; // m
const POSITION_CHECK_MAX_AGE_MS=30000;
const posFresh=pos=>!!pos&&Number.isFinite(pos.at)&&Date.now()>=pos.at&&Date.now()-pos.at<=POSITION_CHECK_MAX_AGE_MS;
let PK={id:null,watch:null,pos:null,map:null,t:0};
function posBox(l){
  const w=S.canWrite&&can("inspect"),has=typeof l.lat==="number";
  return `<div class="posbox" id="posBox" data-id="${esc(l.id)}"><div class="hd"><b>위치 확인</b><span class="muted" id="posTxt">${has?"GPS 잡는 중…":"등록 좌표가 없는 등이에요"}</span><span class="d" id="posD" style="margin-left:auto"></span></div>
    ${l.posSuggest?`<div class="notice slim" style="margin:8px 0 0"><b>좌표 제안</b> ${fmtD(l.posSuggest.at)} ${esc(S.names[l.posSuggest.by]||"점검자")} · 등록 좌표에서 ${Math.round(l.posSuggest.dist||0)}m${can("admin")?`<button class="btn sm" data-posapply="${esc(l.id)}" style="margin-left:auto">적용</button><button class="btn ghost sm" data-posdrop="${esc(l.id)}">지우기</button>`:""}</div>`:""}
    <div class="pmap" id="posMap" hidden></div>
    <div class="ops"><button type="button" class="btn ghost sm" id="posAgain">위치 다시 잡기</button>${w?`<button type="button" class="btn ghost sm" id="posFix" hidden></button>`:""}<button type="button" class="btn ghost sm" id="posMapBtn" ${has?"":"hidden"}>지도 보기</button></div></div>`;
}
function posCheckMessage(message){
  const t=$("#posTxt"),d=$("#posD"),fx=$("#posFix");
  if(t)t.textContent=message;
  if(d){d.textContent="";d.className="d"}
  if(fx)fx.hidden=true;
}
function posCheckStart(id){
  posCheckStop();
  const check=PK={id,watch:null,pos:null,map:null,t:Date.now(),active:true,watchTimer:null,positionTimer:null};
  if(!navigator.geolocation){posCheckMessage("이 기기에서는 위치를 쓸 수 없어요");return}
  posCheckMessage("GPS 잡는 중…");
  const active=()=>PK===check&&check.active;
  const onErr=e=>{
    if(!active())return;
    check.pos=null;clearTimeout(check.positionTimer);
    posCheckMessage(e&&e.code===1?"위치 권한이 없어요":"위치를 못 잡았어요. 위치 다시 잡기를 눌러 주세요.");
    if(check.map)posMapDraw();
  };
  const onPos=p=>{
    if(!active())return;
    const pos=DongguField.gpsFix(p,Infinity,POSITION_CHECK_MAX_AGE_MS,Date.now());
    if(!pos){onErr();return}
    if(check.pos?.at>pos.at)return;
    if(pos.acc<=POSITION_INPUT_MAX_M&&posFresh(check.pos)&&pos.acc>check.pos.acc&&Date.now()-check.t<8000)return;
    check.pos=pos;
    if(pos.acc<=POSITION_INPUT_MAX_M&&!(S.pos?.at>pos.at))S.pos=pos;
    clearTimeout(check.positionTimer);
    check.positionTimer=setTimeout(()=>{if(PK===check&&check.pos===pos)posDraw()},Math.max(1,pos.at+POSITION_CHECK_MAX_AGE_MS-Date.now()+1));
    posDraw();
    if(pos.acc<=15&&Date.now()-check.t>6000)posCheckStop(true);
  };
  try{check.watch=navigator.geolocation.watchPosition(onPos,onErr,{enableHighAccuracy:true,maximumAge:0,timeout:20000})}catch(e){onErr(e)}
  check.watchTimer=setTimeout(()=>{if(active())posCheckStop(true)},POSITION_CHECK_MAX_AGE_MS);
}
function posCheckStop(keep){
  PK.active=false;clearTimeout(PK.watchTimer);
  if(PK.watch!=null){try{navigator.geolocation.clearWatch(PK.watch)}catch(e){}PK.watch=null}
  if(!keep){clearTimeout(PK.positionTimer);if(PK.map){try{PK.map.remove()}catch(e){}PK.map=null}PK.id=null}
}
function posDraw(){
  const l=byId(PK.id),pos=PK.pos;if(!l||!pos)return;const t=$("#posTxt"),d=$("#posD"),fx=$("#posFix");if(!t)return;
  if(!posFresh(pos)){posCheckMessage("현재 위치를 다시 확인해 주세요.");if(PK.map)posMapDraw();return}
  const has=typeof l.lat==="number";const dist=has?distM(pos,l):null;
  // a position coarser than ±50m (PC Wi-Fi/IP estimate) cannot judge or correct a light's coordinate, nor be stored on the inspection
  if(!Number.isFinite(pos.acc)||pos.acc>POSITION_INPUT_MAX_M){
    if(draft&&draft.lightId===l.id&&!(draft.pos&&draft.pos.acc<=POSITION_INPUT_MAX_M)){draft.pos=null;draft.posDist=null} // keep an earlier good fix
    t.textContent=`현재 위치가 추정치예요 (±${Number.isFinite(pos.acc)?Math.round(pos.acc):"?"}m) — ${DEV.gps?"GPS가 잡힐 때까지 기다리거나 실외에서 다시 시도하세요":"이 기기에서는 위치로 등을 확인할 수 없어요. 지도에서 확인하세요"}.`;
    d.textContent="";d.className="d";if(fx)fx.hidden=true;if(PK.map)posMapDraw();return}
  if(draft&&draft.lightId===l.id){draft.pos=pos;draft.posDist=dist==null?null:Math.round(dist)}
  if(!has){t.textContent=`등록 좌표가 없어요 · 현재 위치 ±${pos.acc}m`;d.textContent="";if(fx){fx.hidden=false;fx.textContent=can("admin")?"현재 위치로 좌표 등록":"현재 위치를 좌표로 제안"}return}
  if(l.posApprox){d.textContent=`${Math.round(dist)}m`;d.className="d far";t.textContent=`등록 좌표는 분전함 위치(추정)예요 · 지금 ${Math.round(dist)}m 떨어져 있어요 (GPS ±${pos.acc}m). 이 등 바로 옆이면 현재 위치로 좌표를 바로잡아 주세요.`;if(fx){fx.hidden=false;fx.textContent=can("admin")?"현재 위치로 좌표 보정":"현재 위치를 좌표로 제안"}if(PK.map)posMapDraw();return}
  const cls=dist<=POS_OK+pos.acc*.5?"ok":dist<=POS_FAR+pos.acc?"far":"bad";
  d.textContent=`${Math.round(dist)}m`;d.className="d "+cls;
  t.textContent=cls==="ok"?`등록 좌표와 맞아요 (GPS ±${pos.acc}m)`:cls==="far"?`등록 좌표에서 조금 떨어져 있어요 (GPS ±${pos.acc}m) — 등 바로 옆이면 좌표를 바로잡으세요`:`등록 좌표에서 많이 떨어져 있어요 (GPS ±${pos.acc}m) — 다른 등이거나 좌표 오류일 수 있어요`;
  if(fx){fx.hidden=cls==="ok";fx.textContent=can("admin")?"현재 위치로 좌표 보정":"현재 위치를 좌표로 제안"}
  if(PK.map)posMapDraw();
}
function posMapShow(){
  const l=byId(PK.id),box=$("#posMap");if(!l||!box||!window.L)return;box.hidden=false;
  if(!PK.map){const c=typeof l.lat==="number"?[l.lat,l.lng]:(posFresh(PK.pos)?[PK.pos.lat,PK.pos.lng]:[35.146,126.923]);
    PK.map=L.map(box,{zoomControl:false,attributionControl:true,tap:true}).setView(c,18);DongguPWA.tileLayer(L).addTo(PK.map);PK.layer=L.layerGroup().addTo(PK.map)}
  posMapDraw();setTimeout(()=>{try{PK.map.invalidateSize()}catch(e){}},50);
}
function posMapDraw(){
  const l=byId(PK.id);if(!l||!PK.map)return;PK.layer.clearLayers();const pts=[];
  if(typeof l.lat==="number"){L.marker([l.lat,l.lng],{icon:L.divIcon({className:"lepin",html:'<div class="lepin-dot" style="cursor:default"></div>',iconSize:[30,30],iconAnchor:[15,15]}),interactive:false}).addTo(PK.layer);pts.push([l.lat,l.lng])}
  if(posFresh(PK.pos)){L.circle([PK.pos.lat,PK.pos.lng],{radius:PK.pos.acc||0,color:"#2F5DA8",weight:1,fillOpacity:.1,interactive:false}).addTo(PK.layer);L.marker([PK.pos.lat,PK.pos.lng],{icon:L.divIcon({className:"posme",html:"<i></i>",iconSize:[14,14],iconAnchor:[7,7]}),interactive:false}).addTo(PK.layer);pts.push([PK.pos.lat,PK.pos.lng])}
  if(pts.length===2){L.polyline(pts,{color:"#E89A0C",weight:2,dashArray:"4 4",interactive:false}).addTo(PK.layer);PK.map.fitBounds(pts,{padding:[24,24],maxZoom:19})}else if(pts.length)PK.map.setView(pts[0],18);
}
async function posFix(){
  const check=PK,l=byId(check.id),pos=check.pos;if(!l||!pos||!S.canWrite||!can("inspect"))return;
  if(!posFresh(pos)){posDraw();toast("위치 다시 잡기로 현재 위치를 확인해 주세요.");return}
  if(!Number.isFinite(pos.acc)||pos.acc>POSITION_INPUT_MAX_M){toast(`위치 정확도(±${Math.round(pos.acc)}m)가 낮아 좌표로 쓸 수 없어요. 정보 수정의 지도에서 지정하세요.`);return}
  const admin=can("admin"),actor=S.me,store=db,gen=navGen(),acc=Math.round(pos.acc);
  const ready=()=>PK===check&&check.pos===pos&&posFresh(pos)&&S.me===actor&&db===store&&navAlive(gen)&&S.canWrite&&can("inspect")&&can("admin")===admin;
  const has=typeof l.lat==="number",dist=has?Math.round(distM(pos,l)):null;
  if(admin){
    if(!await dgConfirm(`${l.code}의 좌표를 현재 위치(±${acc}m)로 ${has?"바로잡아요. "+dist+"m 옮겨요.":"등록해요."} 변경 이력에 남아요.`,{title:has?"좌표를 바로잡을까요?":"좌표를 등록할까요?",ok:has?"바로잡기":"등록"}))return;
    if(!ready()){toast("위치나 화면이 바뀌었어요. 현재 위치를 확인한 뒤 다시 진행해 주세요.");return}
    const changes=[{f:"lat",from:has?l.lat:null,to:+pos.lat.toFixed(6)},{f:"lng",from:has?l.lng:null,to:+pos.lng.toFixed(6)}];
    const entry={at:Date.now(),by:S.me||null,changes,note:`점검 중 위치 확인(GPS ±${acc}m)`};
    const ok=await write(()=>patchLight(l.id,{lat:changes[0].to,lng:changes[1].to,acc,posSuggest:null,posApprox:null,edits:withEdit(l,{...entry,prior:{posApprox:l.posApprox||null}}),updatedAt:entry.at}),`${l.code} 좌표를 현재 위치로 ${has?"바로잡았어요":"등록했어요"}.`);
    if(ok)setTimeout(()=>posDraw(),80);
  }else{
    if(!await dgConfirm(`현재 위치(±${acc}m)를 ${l.code}의 좌표로 제안해요. 관리자가 확인한 뒤 적용해요.`,{title:"좌표를 제안할까요?",ok:"제안"}))return;
    if(!ready()){toast("위치나 화면이 바뀌었어요. 현재 위치를 확인한 뒤 다시 진행해 주세요.");return}
    const ok=await write(()=>patchLight(l.id,{posSuggest:{lat:+pos.lat.toFixed(6),lng:+pos.lng.toFixed(6),acc,dist:dist||0,at:Date.now(),by:S.me||null},updatedAt:Date.now()}),"좌표 제안을 남겼어요. 관리자가 적용할 수 있어요.");
    if(ok){const fx=$("#posFix");if(fx)fx.hidden=true}
  }
}
async function posApplySuggest(id){
  const l=byId(id),sg=l&&l.posSuggest;if(!sg)return;const has=typeof l.lat==="number";
  if(!await dgConfirm(`${l.code}의 좌표를 제안 좌표(${fmtD(sg.at)} ${S.names[sg.by]||"점검자"}, ±${sg.acc}m)로 바꿔요.`,{title:"제안 좌표를 적용할까요?",ok:"적용"}))return;
  const changes=[{f:"lat",from:has?l.lat:null,to:sg.lat},{f:"lng",from:has?l.lng:null,to:sg.lng}];const entry={at:Date.now(),by:S.me||null,changes,note:"점검자 좌표 제안 적용"};
  const ok=await write(()=>patchLight(l.id,{lat:sg.lat,lng:sg.lng,acc:sg.acc,posSuggest:null,posApprox:null,edits:withEdit(l,{...entry,prior:{posApprox:l.posApprox||null}}),updatedAt:entry.at}),`${l.code} 좌표를 제안대로 바꿨어요.`);
  if(ok){if($("#leSave"))openLightEdit(id);else openLight(id)}
}
const posChip=i=>typeof i.posDist==="number"?`<span class="pos ${i.posDist>POS_FAR?"far":""}">📍 ${i.posDist>POS_FAR?"등록 좌표에서 "+i.posDist+"m 떨어진 곳에서 점검":"위치 확인 "+i.posDist+"m"}</span>`:"";
/* ---------- "이 등이 맞나요?": the candidate's 대표 사진 in a bottom panel, so the inspector can compare them with the pole in
   front (the camera view stays visible above it in AR / 순찰). cands = the other nearby candidates to flip through. ---------- */
let CMP={id:null,ctx:null,cands:[]};
async function repConfirm(id,ctx,cands){
  const l=byId(id);if(!l)return;const sh=$("#cmpSheet");if(!sh)return;
  CMP={id,ctx:ctx||"list",cands:(cands&&cands.length?cands:CMP.ctx===ctx?CMP.cands:[]).filter(x=>x!==id)};
  const rs=repSlots(l);const order=REP_SLOTS.filter(k=>rs[k]);
  const d=S.pos&&typeof l.lat==="number"?Math.round(distM(S.pos,l)):(ar.pos&&typeof l.lat==="number"?Math.round(distM(ar.pos,l)):null);
  const act=ctx==="patrol"?"이 등이 맞아요":ctx==="scan"?"맞아요 · 이 등으로":S.canWrite&&ctx!=="admin"?"맞아요 · 점검하기":"맞아요 · 열기";
  const fig=k=>{const e=rs[k];const src=e.legacy||(e.id&&GAL[e.id]&&GAL[e.id].data)||(l.photoId===e.id?l.photoT:null);return `<figure data-slot="${k}"><img src="${src?esc(safeImageSrc(src)):""}" alt="${k}"><figcaption>${k}${e.at?" · "+fmtD(e.at):""}</figcaption></figure>`};
  sh.innerHTML=`<div class="hd">${kindBadge(l.kind)}<b>${esc(l.code)}</b><span class="muted">${d!=null?d+"m · ":""}${esc(l.address||l.dong||"")}</span><button class="x" id="cmpX" aria-label="닫기">×</button></div>
    ${order.length?`<div class="strip">${order.map(fig).join("")}</div><div class="hint">앞에 보이는 등주·배경과 사진을 견주어 보세요. 사진을 누르면 크게 봐요.</div>`:`<div class="empty">이 등은 아직 대표 사진이 없어요. 점검 결과에 '전경' 사진을 붙이면 다음부터 여기 떠요.</div>`}
    <div class="btns"><button class="btn sodium" id="cmpYes">${act}</button>${CMP.cands.length?`<button class="btn ghost" id="cmpNo" style="color:#fff;border-color:#4A5A78">아니에요 · 다음 후보 (${CMP.cands.length})</button>`:""}</div>`;
  sh.hidden=false;
  if(order.length){await ensureRepPhotos(l);if(CMP.id!==id)return;order.forEach(k=>{const e=rs[k];const src=e.legacy||(e.id&&GAL[e.id]&&GAL[e.id].data);const img=sh.querySelector(`figure[data-slot="${k}"] img`);if(img&&src)img.src=src})}
}
function repConfirmClose(){const sh=$("#cmpSheet");if(sh){sh.hidden=true;sh.innerHTML=""}CMP={id:null,ctx:null,cands:[]}}
function repConfirmYes(){
  const {id,ctx}=CMP;repConfirmClose();if(!id)return;
  if(ctx==="ar"){arStop();openLight(id);return}
  if(ctx==="patrol"){pt.sel=id;ptDraw(true);toast("이 등을 골랐어요. 아래 버튼으로 표시하세요.");return}
  if(ctx==="scan"){onLiveCand(id);return}
  openLight(id);
}
function repConfirmNext(){const {ctx,cands}=CMP;if(!cands.length){repConfirmClose();return}const next=cands[0];repConfirm(next,ctx,cands.slice(1))}
let repTarget=null; // {id,slot} while a file picker is open
function repBox(l){
  const reps=repSlots(l),w=S.canWrite&&can("inspect"),n=repCount(l);
  const slotImg=(k,e)=>{if(!e)return null;if(e.legacy)return e.legacy;if(e.id&&GAL[e.id])return GAL[e.id].data;if(l.photoId===e.id&&l.photoT)return l.photoT;return "loading"};
  return `<div class="repbox" id="repBox" data-id="${esc(l.id)}"><div class="hd"><b>대표 사진 <span class="muted">${n}/3</span></b><span class="muted">${n?"탭하면 크게 봐요":"등주 전체 · 표찰 · 주변 길이 보이게 한 장씩 찍어 두면 현장에서 등을 찾기 쉬워요"}</span></div>
    <div class="slots">${REP_SLOTS.map(k=>{const e=reps[k],src=slotImg(k,e);
      return `<div class="slot">${src==="loading"?`<div class="ph" aria-hidden="true"><span class="spin"></span></div>`:src?`<button type="button" class="img" style="background-image:url('${src.replace(/'/g,"%27")}');background-size:cover;background-position:center" data-repview="${esc(l.id)}" data-slot="${k}" aria-label="${k} 크게 보기"></button>`:`<button type="button" class="ph" data-repshoot="${k}" aria-label="${k} 사진 찍기" ${w?"":"disabled"}>＋</button>`}
        <div class="lab"><span>${k}</span>${e&&e.at?`<small>${fmtD(e.at)}</small>`:""}</div>
        ${w?`<div class="ops"><button type="button" class="btn ghost sm" data-repshoot="${k}" aria-label="${k} 촬영" title="찍기">📷</button><button type="button" class="btn ghost sm" data-repshoot="${k}" data-lib="1" aria-label="${k} 앨범에서 선택" title="앨범">🖼</button>${e?`<button type="button" class="btn ghost sm" data-repclear="${k}" aria-label="${k} 대표 사진 빼기" title="빼기">×</button>`:""}</div>`:""}</div>`}).join("")}</div>
    ${w?`<input type="file" id="repPhoto" accept="image/*" capture="environment" hidden><input type="file" id="repPhotoLib" accept="image/*" hidden>`:""}</div>`;
}
function refreshRepBox(id){const b=$("#repBox"),l=byId(id);if(!b||!l||b.dataset.id!==id)return;b.outerHTML=repBox(l)}
async function openPhotoViewer(id){
  const g=navGen();const r=await getPhoto(id);if(!navAlive(g))return;if(!r){toast("사진을 불러오지 못했어요.");return}
  const sib=Object.values(GAL).filter(x=>x.lightId===r.lightId).sort((a,b)=>b.at-a.at);let i=Math.max(0,sib.findIndex(x=>x.id===id));
  const ov=$("#ovl");ov.hidden=false;const viewGen=++NAV.gen;
  const show=()=>{if(!navAlive(viewGen)||ov.hidden)return;const x=sib[i]||r;ov.innerHTML=`<div class="bar"><b>${esc(x.code||"")}</b><span style="color:#A9B6CC">${esc(x.label||"")} · ${fmtDT(x.at)} · ${esc(S.names[x.by]||"점검자")}</span><button class="x" id="pvX" aria-label="닫기">×</button></div>
    <div class="stage"><img class="full" src="${esc(safeImageSrc(x.data))}" alt="${esc(x.label||"")}"></div>
    ${x.note?`<div class="cap">${esc(x.note)}</div>`:""}
    <div class="tools"><button type="button" id="pvPrev" ${i<=0?"disabled":""}>‹ 이전</button><span style="color:#A9B6CC">${i+1} / ${sib.length||1}</span><button type="button" id="pvNext" ${i>=sib.length-1?"disabled":""}>다음 ›</button>${S.canWrite&&can("inspect")&&x.lightId&&byId(x.lightId)?(()=>{const rs=repSlots(byId(x.lightId));const cur=REP_SLOTS.find(k=>rs[k]&&rs[k].id===x.id);return cur?`<span style="color:#FFB347">대표 · ${esc(cur)}</span>`:`<button type="button" id="pvRep">대표 사진으로</button><span id="pvSlots" hidden>${REP_SLOTS.map(k=>`<button type="button" data-pvslot="${k}">${k}${rs[k]?" 바꾸기":""}</button>`).join("")}</span>`})():""}${dl?`<button type="button" id="pvDl" style="margin-left:auto">내려받기</button>`:""}</div>`;
    ov.querySelector("#pvX").onclick=()=>{ov.hidden=true;ov.innerHTML=""};
    const rp=ov.querySelector("#pvRep");if(rp)rp.onclick=()=>{rp.hidden=true;ov.querySelector("#pvSlots").hidden=false};
    ov.querySelectorAll("[data-pvslot]").forEach(b=>b.onclick=async()=>{b.disabled=true;const ok=await setRepFromPhoto(x.lightId,x.id,b.dataset.pvslot);if(ok){setTimeout(()=>{refreshRepBox(x.lightId);show()},60)}else b.disabled=false});
    ov.querySelector("#pvPrev").onclick=()=>{if(i>0){i--;show()}};ov.querySelector("#pvNext").onclick=()=>{if(i<sib.length-1){i++;show()}};
    const d=ov.querySelector("#pvDl");if(d)d.onclick=async()=>{try{const b=await (await fetch(x.data)).blob();if(!navAlive(viewGen)||ov.hidden)return;await dl.save({filename:`${(x.code||"사진").replace(/\s+/g,"_")}_${fmtD(x.at).replace(/\./g,"")}_${x.label||""}.jpg`,data:b})}catch(e){}}};
  show();
}
function openPhotoCompare(lightId){
  const rows=Object.values(GAL).filter(x=>x.lightId===lightId);const b=rows.filter(x=>x.label==="조치 전").sort((a,b)=>b.at-a.at)[0],a=rows.filter(x=>x.label==="조치 후").sort((a,b)=>b.at-a.at)[0];if(!b||!a)return;
  const ov=$("#ovl");ov.hidden=false;ov.innerHTML=`<div class="bar"><b>${esc(b.code||"")}</b><span style="color:#A9B6CC">조치 전·후</span><button class="x" id="pcX" aria-label="닫기">×</button></div>
    <div class="stage"><div class="cmp"><div><img src="${esc(safeImageSrc(b.data))}" alt="조치 전">조치 전 · ${fmtD(b.at)}</div><div><img src="${esc(safeImageSrc(a.data))}" alt="조치 후">조치 후 · ${fmtD(a.at)}</div></div></div>`;
  ov.querySelector("#pcX").onclick=()=>{ov.hidden=true;ov.innerHTML=""};
}
async function openPhotoSheet(lightId){
  const l=byId(lightId);const rows=Object.values(GAL).filter(x=>x.lightId===lightId).sort((a,b)=>a.at-b.at);if(!l||!rows.length)return;
  navRoute("psheet:"+lightId,()=>openPhotoSheet(lightId));
  openSheet(`<div class="sheet-head noprint"><div><h3 style="font-size:19px">사진 대지</h3><div class="muted">인쇄하거나 PDF로 저장해 점검 보고서에 붙이세요.</div></div><button class="x" aria-label="닫기" data-close>×</button></div>
    <div class="split noprint" style="margin:0 0 10px"><button class="btn sm" id="psPrint">인쇄 / PDF 저장</button></div>
    <h2 style="margin-top:0">${kindBadge(l.kind)}${esc(l.code)} 현장 사진 대지</h2><div class="muted">${esc(l.dong)} · ${esc(l.address||"")} · 사진 ${rows.length}장 · 출력 ${fmtDT(Date.now())}</div>
    <div class="psheet" style="margin-top:10px">${rows.map((r,i)=>`<figure><img src="${esc(safeImageSrc(r.data))}" alt=""><figcaption>${i+1}. ${esc(r.label||"")} · ${fmtDT(r.at)} · ${esc(S.names[r.by]||"점검자")}${r.note?` · ${esc(r.note)}`:""}</figcaption></figure>`).join("")}</div>`);
}
/* ---------- light attribute editing: registry stays read-only, changes go to lights/{id} with a per-change history ---------- */
const EDIT_FIELDS={lampType:"광원",pole:"등주",sw:"점멸기",poleNo:"전주번호",replacedYear:"교체연도",lat:"위도",lng:"경도",removed:"철거",note:"비고"};
const LAMP_OPTS=["LED일반형","LED소켓형","CDM","메탈","나트륨","삼파장"],POLE_OPTS=["한전주","전용주(강관)","전용주(스텐)","전용주(테파)","전용주(주물)","전용주(기타)","벽부주","통신주"],SW_OPTS=["전자식","GPS","광전식","자동식","수동식","무선식"];
const fmtVal=(f,v)=>f==="removed"?(v?"철거":"사용 중"):(v==null||v==="")?"(없음)":typeof v==="number"&&(f==="lat"||f==="lng")?v.toFixed(6):String(v);
function editedList(){return (S.allLights||S.lights).filter(l=>l.edits&&l.edits.length).sort((a,b)=>(b.edits[b.edits.length-1].at||0)-(a.edits[a.edits.length-1].at||0))}
function editHistory(l){return l.edits.slice().reverse().map(e=>`<div class="hist"><span class="muted">${fmtDT(e.at)} · ${esc(S.names[e.by]||"담당자")}</span>${e.undone?` <span class="chip">되돌림</span>`:""}<div>${e.changes.map(c=>`${esc(EDIT_FIELDS[c.f]||c.f)}: <s class="muted">${esc(fmtVal(c.f,c.from))}</s> → <b>${esc(fmtVal(c.f,c.to))}</b>`).join(" · ")}</div></div>`).join("")}
function removedList(){return (S.allLights||S.lights).filter(l=>l.removed).sort((a,b)=>(b.removedAt||0)-(a.removedAt||0)||String(a.code).localeCompare(String(b.code),"ko",{numeric:true}))}
function removedSection(){
  const ls=removedList(),q=(S.rmq||"").replace(/\s+/g,"").toLowerCase();
  const shown=q?ls.filter(l=>(l.code+" "+(l.label||"")+" "+l.dong+" "+(l.address||"")+" "+(l.mgmt||"")).toLowerCase().replace(/\s+/g,"").includes(q)):ls;
  if(!ls.length)return `<div class="empty">철거로 표시된 등이 없어요.</div>`;
  return `<details class="help"><summary>이 목록은</summary><p>철거됐거나 공공데이터 대장에서 빠진 등이에요. 점검 목록·검색·지도·통계·순찰에서는 보이지 않고, 예전 점검·사진·신고 이력은 그대로 남아 있어요.</p><p>잘못 표시된 등은 열어서 <b>정보 수정</b>에서 '철거된 등'을 해제하면 다시 목록에 나와요.</p></details>
  <input class="f-in" id="rmQ" type="search" placeholder="표찰·주소로 찾기" value="${esc(S.rmq||"")}" aria-label="철거된 등 찾기" style="margin:0 0 8px">
  <p class="muted" id="rmCount" style="margin:0 0 8px">${q?`${shown.length}개 찾음 · `:""}전체 ${ls.length}개 · 가로등 ${ls.filter(l=>l.kind==="가로등").length} · 보안등 등 ${ls.filter(l=>l.kind!=="가로등").length}</p>
  <div class="list" id="rmList">${shown.slice(0,S.rmlimit||60).map(lightRow).join("")}${shown.length>(S.rmlimit||60)?`<button class="btn ghost block" id="rmMore">더 보기 · ${shown.length-(S.rmlimit||60)}개 남음</button>`:""}</div>`;
}
function editedSection(){
  const ls=editedList();
  if(!ls.length)return `<div class="empty">아직 정보를 고친 등이 없어요. 등 상세 화면의 "등 정보 수정"에서 광원·등주·점멸기·좌표·철거 여부를 바꿀 수 있어요.</div>`;
  return `<div class="list">${ls.slice(0,30).map(l=>{const e=l.edits[l.edits.length-1];return `<div class="panel">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${kindBadge(l.kind)}<b>${esc(l.code)}</b><span class="muted">${esc(l.dong)}</span>${l.removed?`<span class="reg np">철거</span>`:""}<span class="muted" style="margin-left:auto">${fmtDT(e.at)}</span></div>
    <div class="muted">${e.changes.map(c=>`${esc(EDIT_FIELDS[c.f]||c.f)} → ${esc(fmtVal(c.f,c.to))}`).join(" · ")} · ${esc(S.names[e.by]||"담당자")}${l.edits.length>1?` · 총 ${l.edits.length}회`:""}</div>
    <div class="split"><button class="btn ghost sm" data-light="${esc(l.id)}">열기</button>${can("admin")?`<button class="btn ghost sm" data-ledit="${esc(l.id)}">수정</button>`:""}${typeof l.lat==="number"?`<button class="btn ghost sm" data-mapone="${esc(l.id)}">지도</button>`:""}</div></div>`}).join("")}${ls.length>30?`<div class="muted">외 ${ls.length-30}개</div>`:""}</div>
  <p class="muted" style="margin:8px 0 0">여기 바뀐 값은 이 앱에만 저장돼요. CSV로 내려받아 도로조명 관리시스템 대장에도 반영해 주세요.</p>
  ${dl?`<div class="split"><button class="btn ghost sm" id="csv5">수정 내역 CSV 내려받기</button></div>`:""}`;
}
/* A desktop may have no GNSS: never copy coarse IP/Wi-Fi location into the lighting registry. */
const POSITION_INPUT_MAX_M=50,POSITION_MAP_FOLLOW_MAX_M=150;
function positionQuality(p,limit=POSITION_INPUT_MAX_M){
  const c=p&&p.coords||{},acc=c.accuracy;
  const valid=Number.isFinite(c.latitude)&&Math.abs(c.latitude)<=90&&Number.isFinite(c.longitude)&&Math.abs(c.longitude)<=180;
  return {ok:valid&&Number.isFinite(acc)&&acc>=0&&acc<=limit,acc:Number.isFinite(acc)&&acc>=0?Math.round(acc):null,label:Number.isFinite(acc)&&acc>=0?"±"+Math.round(acc)+"m":"확인 불가"};
}
function positionErrorText(err){
  return err&&err.code===1?"위치 권한이 차단됐어요. Windows 위치 서비스와 브라우저 사이트 권한을 확인하거나 지도를 사용하세요.":err&&err.code===3?"위치 확인 시간이 초과됐어요. 지도에서 설치 지점을 선택해 주세요.":"현재 위치를 확인하지 못했어요. 좌표 또는 지도에서 선택해 주세요.";
}
let regPickMap=null,regPickMarker=null;
function regPickStop(){
  if(regPickMap){try{regPickMap.remove()}catch(e){}regPickMap=null;regPickMarker=null}
  const btn=$("#regMapPickBtn");if(btn){btn.setAttribute("aria-expanded","false");btn.textContent="지도에서 위치 선택"}
}
function regPickMark(lat,lng){
  if(!regPickMap)return;
  if(!regPickMarker){
    regPickMarker=L.marker([lat,lng],{draggable:true,icon:L.divIcon({className:"lepin",html:'<div class="lepin-dot"></div>',iconSize:[30,30],iconAnchor:[15,15]})}).addTo(regPickMap);
    regPickMarker.on("dragend",()=>{const pos=regPickMarker.getLatLng();regPickApply(pos.lat,pos.lng)});
  }else regPickMarker.setLatLng([lat,lng]);
}
function regPickApply(lat,lng){
  if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lng)||Math.abs(lng)>180)return;
  const a=$("#nLat"),b=$("#nLng");if(!a||!b)return;
  a.value=lat.toFixed(6);b.value=lng.toFixed(6);window.__nAcc=null;
  for(const el of [a,b])el.dispatchEvent(new Event("input",{bubbles:true}));
  regPickMark(lat,lng);
  const hint=$("#regLocHelp");if(hint)hint.textContent=`지도에서 ${lat.toFixed(6)}, ${lng.toFixed(6)} 선택했어요. 실제 설치 위치를 확인한 뒤 저장하세요.`;
}
function regPickToggle(){
  const box=$("#regMapPick"),btn=$("#regMapPickBtn");if(!box)return;
  if(regPickMap&&regPickMap.getContainer()!==box)regPickStop();
  if(regPickMap){regPickStop();box.hidden=true;return}
  if(!window.L){toast("지도 기능을 불러오지 못했어요. 위도·경도를 직접 입력해 주세요.");return}
  box.hidden=false;
  const la=parseFloat($("#nLat").value),ln=parseFloat($("#nLng").value),valid=Number.isFinite(la)&&Math.abs(la)<=90&&Number.isFinite(ln)&&Math.abs(ln)<=180;
  const origin=valid?[la,ln]:[35.146,126.923];
  regPickMap=L.map(box,{zoomControl:true,attributionControl:true,tap:true}).setView(origin,valid?18:15);
  DongguPWA.tileLayer(L).addTo(regPickMap);
  if(valid)regPickMark(la,ln);
  regPickMap.on("click",e=>regPickApply(e.latlng.lat,e.latlng.lng));
  if(btn){btn.setAttribute("aria-expanded","true");btn.textContent="지도 닫기"}
  const hint=$("#regLocHelp");if(hint)hint.textContent="지도에서 설치 위치를 클릭하세요. 표시된 핀을 끌어 세밀하게 조정할 수 있어요.";
  setTimeout(()=>{if(regPickMap&&regPickMap.getContainer()===box)regPickMap.invalidateSize()},100);
}
let leMap=null,leMarker=null;
function leMoveMarker(){const la=+$("#leLat").value,ln=+$("#leLng").value;if(!leMap||!leMarker||!la||!ln)return;leMarker.setLatLng([la,ln]);leMap.panTo([la,ln])}
function openLightEdit(id){
  const l=byId(id);if(!l)return;
  if(typeof navRoute==="function")navRoute("ledit:"+id,()=>openLightEdit(id),{guard:()=>fdGuard("ledit:"+id)});
  const sel=(id,opts,cur)=>`<select class="f-in" id="${id}">${[...opts,...(cur&&!opts.includes(cur)?[cur]:[]),""].map(o=>`<option value="${esc(o)}" ${o===(cur||"")?"selected":""}>${esc(o||"(없음)")}</option>`).join("")}</select>`;
  openSheet(`<div class="sheet-head"><div><h3 style="font-size:19px">등 정보 수정 <span class="muted">${esc(l.code)}</span></h3><div class="muted">대장 원본은 그대로 두고 바뀐 값만 기록해요. 누가 언제 무엇을 바꿨는지 이력이 남아요.</div></div><button class="x" aria-label="닫기" data-close>×</button></div>
    <div class="grid2"><div><label class="f" for="leLamp">광원</label>${sel("leLamp",LAMP_OPTS,l.lampType)}</div><div><label class="f" for="lePole">등주</label>${sel("lePole",POLE_OPTS,l.pole)}</div></div>
    <div class="grid2"><div><label class="f" for="leSw">점멸기</label>${sel("leSw",SW_OPTS,l.sw)}</div><div><label class="f" for="lePoleNo">전주번호</label><input class="f-in" id="lePoleNo" value="${esc(l.poleNo||"")}" placeholder="예: 9792C742"></div></div>
    <div class="grid2"><div><label class="f" for="leYear">교체 연도</label><input class="f-in" id="leYear" type="number" inputmode="numeric" min="1990" max="2100" value="${esc(l.replacedYear||"")}" placeholder="예: 2025"></div><div><label class="f">철거</label><label style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" id="leRemoved" ${l.removed?"checked":""}> 철거된 등</label></div></div>
    <label class="f">위치</label>
    ${l.posSuggest?`<div class="notice slim" style="margin:0 0 8px"><b>점검자 좌표 제안</b> ${fmtD(l.posSuggest.at)} ${esc(S.names[l.posSuggest.by]||"점검자")} · 등록 좌표에서 ${Math.round(l.posSuggest.dist||0)}m (±${l.posSuggest.acc}m)<button class="btn sm" data-posapply="${esc(l.id)}" style="margin-left:auto">적용</button><button class="btn ghost sm" data-posdrop="${esc(l.id)}">지우기</button></div>`:""}
    <div class="grid2"><input class="f-in" id="leLat" inputmode="decimal" value="${typeof l.lat==="number"?l.lat.toFixed(6):""}" placeholder="위도"><input class="f-in" id="leLng" inputmode="decimal" value="${typeof l.lng==="number"?l.lng.toFixed(6):""}" placeholder="경도"></div>
    <div class="split" style="margin-top:6px"><button type="button" class="btn ghost sm" id="leGps">현재 위치로</button><button type="button" class="btn ghost sm" id="leReset" data-id="${esc(l.id)}">원래 좌표로</button><span class="muted" id="leAcc" style="align-self:center">지도의 핀을 끌어서 옮길 수도 있어요.</span></div>
    <div class="gmap" id="leMapBox" style="height:220px;margin-top:8px"></div>
    <label class="f">대표 사진</label>${repBox(l)}
    <label class="f" for="leNote">비고</label><textarea class="f-in" id="leNote" placeholder="예: 2025.9 LED 교체, 전주 이설로 위치 변경">${esc(l.note||"")}</textarea>
    <div class="sheet-foot"><button class="btn sodium block" id="leSave" data-id="${esc(l.id)}">변경 내용 저장</button></div>
    ${l.edits&&l.edits.length?`<div class="split" style="margin-top:8px"><button class="btn ghost sm" id="leUndo" data-id="${esc(l.id)}">마지막 변경 되돌리기</button></div><h2>정보 변경 이력</h2><div class="panel">${editHistory(l)}</div>`:""}`);
  ensureRepPhotos(l).then(()=>refreshRepBox(id));if(typeof fdArm==="function")fdArm("ledit:"+id);
  if(leMap){try{leMap.remove()}catch(e){}leMap=null;leMarker=null}
  if(!window.L){$("#leMapBox").innerHTML=`<div class="empty">지도 라이브러리를 불러오지 못했어요. 좌표를 직접 입력하세요.</div>`;return}
  const ll=typeof l.lat==="number"?[l.lat,l.lng]:(S.pos?[S.pos.lat,S.pos.lng]:[35.146,126.923]);
  leMap=L.map("leMapBox",{zoomControl:false,attributionControl:true,tap:true}).setView(ll,18);
  DongguPWA.tileLayer(L).addTo(leMap);
  for(const o of S.lights)if(o!==l&&typeof o.lat==="number"&&distM(l.lat?l:{lat:ll[0],lng:ll[1]},o)<120)L.circleMarker([o.lat,o.lng],{radius:5,color:"#fff",weight:1.5,fillColor:KIND_COL[o.kind]||"#888",fillOpacity:.9}).bindTooltip(esc(o.code)).addTo(leMap);
  leMarker=L.marker(ll,{draggable:true,autoPan:true,icon:L.divIcon({className:"lepin",html:'<div class="lepin-dot"></div>',iconSize:[30,30],iconAnchor:[15,15]})}).addTo(leMap);
  leMarker.on("dragend",()=>{const q=leMarker.getLatLng();$("#leLat").value=q.lat.toFixed(6);$("#leLng").value=q.lng.toFixed(6);$("#leAcc").textContent="지도에서 옮김"});
  setTimeout(()=>leMap&&leMap.invalidateSize(),250);
}
async function saveLightEdit(id,btn){
  const l=byId(id);if(!l)return;
  const v={lampType:$("#leLamp").value,pole:$("#lePole").value,sw:$("#leSw").value,poleNo:$("#lePoleNo").value.trim(),replacedYear:$("#leYear").value?+$("#leYear").value:"",removed:$("#leRemoved").checked,note:$("#leNote").value.trim()};
  const la=parseFloat($("#leLat").value),ln=parseFloat($("#leLng").value);
  if($("#leLat").value||$("#leLng").value){if(!(la>33&&la<39&&ln>124&&ln<132)){toast("좌표가 한국 범위를 벗어났어요. 위도·경도를 확인하세요.");return}v.lat=+la.toFixed(6);v.lng=+ln.toFixed(6)}
  const changes=[];const patch={};
  for(const f of Object.keys(v)){
    const cur=f==="removed"?!!l.removed:(l[f]??"");const nv=v[f];
    const same=f==="lat"||f==="lng"?(typeof cur==="number"&&Math.abs(cur-nv)<0.0000015):String(cur)===String(nv);
    if(same)continue;changes.push({f,from:f==="removed"?cur:(cur===""?null:cur),to:f==="removed"?nv:(nv===""?null:nv)});patch[f]=f==="removed"?nv:(nv===""?null:nv);
  }
  if(!changes.length){toast("바뀐 내용이 없어요.");return}
  if(patch.removed===true)patch.removedAt=Date.now();
  if(("lat" in patch||"lng" in patch)&&l.posApprox)patch.posApprox=null; // a coordinate set by hand replaces the distribution-box estimate
  // fields changed alongside (not shown as edit rows) are kept so 되돌리기 can put them back
  const prior={};if("posApprox" in patch)prior.posApprox=l.posApprox||null;if("removedAt" in patch||patch.removed===false)prior.removedAt=l.removedAt||null;
  const entry={at:Date.now(),by:S.me||null,changes,...(Object.keys(prior).length?{prior}:{})};
  patch.edits=withEdit(l,entry);patch.updatedAt=entry.at;
  btn.disabled=true;btn.textContent="저장 중…";
  const ok=await write(()=>patchLight(id,patch),`${l.code} 정보를 고쳤어요 (${changes.map(c=>EDIT_FIELDS[c.f]).join(", ")}).`);
  if(ok){if(typeof fdClear==="function")fdClear("ledit:"+id);openLight(id)}else{btn.disabled=false;btn.textContent="변경 내용 저장"}
}
async function undoLightEdit(id){
  const l=byId(id);if(!l||!l.edits||!l.edits.length)return;
  const e=l.edits[l.edits.length-1];if(e.undone){toast("이미 되돌린 변경이에요.");return}
  if(!await dgConfirm(`${fmtDT(e.at)}의 변경(${e.changes.map(c=>EDIT_FIELDS[c.f]).join(", ")})을 되돌려요.`,{title:"되돌릴까요?",ok:"되돌리기"}))return;
  const patch={};for(const c of e.changes)patch[c.f]=c.from;if(e.prior)Object.assign(patch,e.prior);
  const back={at:Date.now(),by:S.me||null,changes:e.changes.map(c=>({f:c.f,from:c.to,to:c.from})),undone:true};
  patch.edits=withEdit(l,back);patch.updatedAt=back.at;
  if(await write(()=>patchLight(id,patch),"되돌렸어요."))openLight(id)
}
async function exportEditsCSV(){
  const q=csvCell;
  const rows=[["표찰번호","관리ID","종류","동","항목","이전값","변경값","수정자","시각","구분"]];
  for(const l of editedList())for(const e of l.edits)for(const c of e.changes)rows.push([l.code,l.lampId,l.kind,l.dong,EDIT_FIELDS[c.f]||c.f,fmtVal(c.f,c.from),fmtVal(c.f,c.to),S.names[e.by]||"",fmtDT(e.at),e.undone?"되돌림":"변경"]);
  const csv="\ufeff"+rows.map(r=>r.map(q).join(",")).join("\r\n");
  try{await dl.save({filename:`동구가로등_정보수정_${fmtD(Date.now()).replace(/\./g,"")}.csv`,data:csv})}catch(e){if(e&&e.code!=="cancelled"&&e.code!=="declined")toast("파일을 내려받지 못했어요.")}
}
async function plateFix(id){
  const l=byId(id);if(!l)return;
  const txt=await dgPrompt(`${l.code} 에 새로 단 표찰 번호를 적어 주세요.`,{title:"표찰 번호 변경",placeholder:"예: 산수동 915",ok:"변경",required:true});if(!txt)return;
  const p=parseCode(txt);if(!p){toast("번호 형식을 못 읽었어요. 예: 산수동 915, 지호로 65-5");return}
  const dup=lookup(p);if(dup&&dup.id!==id){toast(`${labelText(p)}은(는) 이미 ${dup.code}로 등록돼 있어요.`);return}
  const patch={code:labelText(p),plateFixed:true,plateFixedAt:Date.now(),updatedAt:Date.now()};
  if(p.kind==="가로등"){patch.kind="가로등";patch.road=p.road||null;patch.main=p.main;patch.sub=p.sub;patch.num=null}else{patch.dong=p.dong;patch.num=p.num;patch.road=null;patch.main=null;patch.sub=null}
  await write(()=>patchLight(id,patch),`${patch.code}로 기록했어요. 관리시스템 대장에도 반영해 주세요.`);
}
async function exportPendingCSV(){
  const q=csvCell;
  const rows=[["상태","표찰번호","종류","동","도로명","번호","위도","경도","GPS오차m","전주번호","광원","위치설명","메모","발견일시","연결대장번호"],...pendingList().map(l=>[l.reg,l.code,l.kind,l.dong,l.road,l.kind==="가로등"?`${l.main||""}${l.sub?"-"+l.sub:""}`:l.num,l.lat,l.lng,l.acc,l.poleNo,l.lampType,l.address,l.note,fmtDT(l.foundAt),l.linkedId?(byId(l.linkedId)||{}).code:""])];
  const csv="\ufeff"+rows.map(r=>r.map(q).join(",")).join("\r\n");
  try{await dl.save({filename:`동구가로등_미등록_${fmtD(Date.now()).replace(/\./g,"")}.csv`,data:csv})}catch(e){if(e&&e.code!=="cancelled"&&e.code!=="declined")toast("파일을 내려받지 못했어요.")}
}
async function exportCSV(insp){
  const q=csvCell;
  let rows;
  if(insp){
    let data;try{data=await listAllRecords("inspections",{orderBy:[["date","desc"]]})}catch(e){toast("전체 점검 이력을 불러오지 못했어요. 불완전한 CSV는 만들지 않았어요.");return}
    rows=[["점검일시","관리번호","행정동","결과","불량항목","메모"],...data.map(i=>[fmtDT(i.date),i.code,i.dong,i.result,(i.faults||[]).join("/"),i.memo])];
  }else rows=[["표찰번호","동","종류","도로명","전주번호","위치","광원","상태","마지막점검","위도","경도"],...S.lights.map(l=>[l.code,l.dong,l.kind,l.road,l.poleNo,l.address,l.lampType,l.status,fmtD(l.lastInspected),l.lat,l.lng])];
  const csv="\ufeff"+rows.map(r=>r.map(q).join(",")).join("\r\n");
  try{await dl.save({filename:`동구가로등_${insp?"점검이력":"대장"}_${fmtD(Date.now()).replace(/\./g,"")}.csv`,data:csv})}
  catch(e){if(e&&e.code!=="cancelled"&&e.code!=="declined")toast("파일을 내려받지 못했어요.")}
}

/* ---------- pole tilt (phone against the pole) ---------- */
const TILT_WARN=2;
let tilt={on:false,val:null,buf:[],run:0};
async function startTilt(){
  const box=$("#tiltBox");if(!box)return;
  stopTilt();const run=tilt.run,owner=draft,current=()=>tilt.run===run&&draft===owner&&$("#tiltBox")===box;
  if(!window.DeviceOrientationEvent){box.hidden=false;box.innerHTML=`<p class="muted">이 기기에서는 기울기 센서를 쓸 수 없어요.</p>`;return}
  if(typeof DeviceOrientationEvent.requestPermission==="function"){
    try{const r=await DeviceOrientationEvent.requestPermission();if(!current())return;if(r!=="granted"){box.hidden=false;box.innerHTML=`<p class="muted">동작 센서 권한이 없어 측정할 수 없어요.</p>`;return}}
    catch(e){if(current()){box.hidden=false;box.innerHTML=`<p class="muted">동작 센서 권한이 없어 측정할 수 없어요.</p>`}return}
  }
  if(!current())return;
  const so=screen.orientation?.angle||0;
  tilt={on:true,val:null,buf:[],run,owner,zero:null,stable:false,axis:DongguField.longAxis(screen.width,screen.height,so)};
  box.hidden=false;
  box.innerHTML=`<div class="tiltbox"><p class="muted" style="margin:4px 0">먼저 수직이 확인된 기준면에 휴대폰 긴 모서리를 세워 영점을 맞추세요. 같은 모서리를 등주에 붙이고 흔들림이 멈추면 기록하세요. 화면 회전과 관계없이 기기의 긴 축을 측정해요.</p>
    <div class="tilt-n" id="tiltN">–</div><div id="tiltQuality" role="status" aria-live="polite">센서를 기다리는 중…</div><p class="muted">휴대폰 참고값이에요. ${TILT_WARN}° 이상이면 수직 검측기로 재확인하고 등주 상태를 직접 선택하세요.</p>
    <div class="bubble"><i id="tiltDot"></i></div>
    <div class="split" style="justify-content:center"><button class="btn ghost sm" id="tiltZero" disabled>수직 기준으로 영점</button><button class="btn sm" id="tiltKeep" disabled>참고값 기록</button><button class="btn ghost sm" id="tiltStop">닫기</button></div></div>`;
  window.addEventListener("deviceorientation",onTilt);
  // PC browsers expose the API but never send angles: after 3s without a reading, say so instead of waiting forever
  setTimeout(()=>{if(!current()||!tilt.on||tilt.buf.length)return;const q=$("#tiltQuality");if(q)q.innerHTML=`이 기기에서는 기울기 값이 들어오지 않아요. 기울기 센서가 있는 휴대폰에서 측정하세요.`;const n=$("#tiltN");if(n)n.textContent="—"},3000);
}
function onTilt(e){
  if(!tilt.on)return;const v=DongguField.gravityVector(e.beta,e.gamma);if(!v)return;
  const now=performance.now();tilt.buf.push({v,at:now});tilt.buf=tilt.buf.filter(s=>now-s.at<=1500).slice(-120);
  const q=DongguField.tiltWindow(tilt.buf,tilt.zero,tilt.axis);tilt.val=q.value;tilt.stable=q.stable;tilt.vector=q.vector;tilt.spread=q.spread;
  tilt.raw=DongguField.longAxisTilt(e.beta,e.gamma,tilt.axis);
  const n=$("#tiltN"),d=$("#tiltDot");if(!n)return;
  n.textContent=q.value.toFixed(1)+"°";n.style.color=q.value>=TILT_WARN?"var(--warn)":"var(--ink)";
  const status=$("#tiltQuality");const txt=!tilt.zero?(q.stable?"안정됨 · 수직 기준면에서 영점을 맞추세요":"영점 준비 · 움직임을 멈춰 주세요"):(q.stable?`안정됨 · 흔들림 범위 ${q.spread.toFixed(1)}°` : "측정 중 · 1초 이상 움직임을 멈춰 주세요");if(status&&status.textContent!==txt)status.textContent=txt;
  $("#tiltZero").disabled=!q.stable||tilt.raw>10;$("#tiltKeep").disabled=!q.stable||!tilt.zero;
  if(d)d.style.left=`calc(50% - 5px + ${Math.min(60,q.value*4)}px)`;
}
function zeroTilt(){
  if(!tilt.stable||!tilt.vector||tilt.raw>10){toast("수직이 확인된 기준면에 세우고 잠시 기다리세요.");return}
  tilt.zero=tilt.vector.slice();tilt.buf=[];tilt.stable=false;tilt.val=null;$("#tiltKeep").disabled=true;
  toast("영점을 맞췄어요. 같은 모서리를 등주에 붙여 측정하세요.");
}
function keepTilt(){
  if(tilt.val==null||!draft||draft!==tilt.owner||!tilt.zero||!tilt.stable){toast("영점을 맞춘 뒤 흔들림이 멈출 때까지 기다리세요.");return}
  draft.tilt=Math.round(tilt.val*10)/10;
  const m=$("#iMemo");if(m)m.value=(m.value?m.value+"\n":"")+`등주 기울기 참고값 ${draft.tilt.toFixed(1)}° (휴대폰 영점 보정·안정 확인, 흔들림 ${tilt.spread.toFixed(1)}°)`;
  toast(`${draft.tilt.toFixed(1)}° 참고값을 기록했어요.${draft.tilt>=TILT_WARN?" 수직 검측기로 재확인하고 등주 상태를 선택하세요.":""}`);
  stopTilt();
}
function stopTilt(){tilt.on=false;tilt.run=(tilt.run||0)+1;window.removeEventListener("deviceorientation",onTilt);const b=$("#tiltBox");if(b){b.hidden=true;b.innerHTML=""}}

/* ---------- brightness estimate & gap review ----------
   A model, not a measurement: each light gets an effective radius from its kind and lamp type (a 9m 가로등 pole
   lights farther than a 5m 보안등 on a KEPCO pole), broken lights count as dark, and the midpoint between every pair
   of neighbouring lights is checked for weak combined light. Without road geometry, a candidate only says
   "two lights are farther apart than their reach — walk this stretch". Thresholds live in LIGHT_MODEL. */
const LIGHT_MODEL={
  radius:{"가로등":18,"보안등":11,"공원등":9,"특이등":11},
  lamp:{"LED일반형":1,"LED소켓형":.8,"CDM":.95,"메탈":1,"나트륨":.85,"삼파장":.6},
  status:{"정상":1,"점검필요":.75,"고장":0,"수리중":0},
  pairMax:{"가로등":95,"보안등":62,"공원등":50,"특이등":62},
  gapFactor:1.15,   // pair spacing beyond (r1+r2)×factor is a gap candidate
  weak:.3           // combined light at the midpoint below this is "weak"
};
let CALIB=null; // per-kind spacing the district actually uses (90th percentile of nearest-neighbour distance)
const reachOf=l=>{const base=CALIB&&CALIB[l.kind]?CALIB[l.kind].r:(LIGHT_MODEL.radius[l.kind]||11);return Math.round(base*(LIGHT_MODEL.lamp[l.lampType]||.9)*10)/10};
const onOf=l=>l.removed?0:(LIGHT_MODEL.status[l.status]??1);
let LG=null; // metric grid of lights for neighbour queries
function lightGrid(){
  if(LG&&LG.n===S.lights.length)return LG;
  // lights placed at their distribution box (posApprox) would stack dozens of lights on one point: kept out of
  // brightness prediction, patrol passing, nearest-light lookups and 주변 찾기 until their position is corrected
  const pts=S.lights.filter(l=>typeof l.lat==="number"&&typeof l.lng==="number"&&!l.posApprox);
  const lat0=35.14,lng0=126.93,kx=111320*Math.cos(lat0*Math.PI/180),ky=110540,cell=30,cells=new Map();
  const items=pts.map(l=>{const x=(l.lng-lng0)*kx,y=(l.lat-lat0)*ky;const it={l,x,y,r:0,on:onOf(l)};const k=`${Math.floor(x/cell)},${Math.floor(y/cell)}`;(cells.get(k)||cells.set(k,[]).get(k)).push(it);return it});
  const near=(x,y,R)=>{const out=[];const c0=Math.floor((x-R)/cell),c1=Math.floor((x+R)/cell),r0=Math.floor((y-R)/cell),r1=Math.floor((y+R)/cell);
    for(let cx=c0;cx<=c1;cx++)for(let cy=r0;cy<=r1;cy++){const b=cells.get(`${cx},${cy}`);if(b)for(const it of b){const d=Math.hypot(it.x-x,it.y-y);if(d<=R)out.push({it,d})}}return out};
  // calibrate: what spacing is normal here? the widest 10% of neighbour gaps per kind become the review threshold
  CALIB={};for(const k of KINDS){const ds=items.filter(it=>it.l.kind===k&&!it.l.removed).map(me=>{let best=999;for(const {it,d} of near(me.x,me.y,120))if(it!==me&&!it.l.removed&&d<best)best=d;return best}).filter(d=>d<999).sort((a,b)=>a-b);
    if(ds.length>=30){const p90=ds[Math.floor(ds.length*.9)];CALIB[k]={p50:Math.round(ds[Math.floor(ds.length*.5)]),p90:Math.round(p90),r:Math.max(8,Math.round(p90/(2*LIGHT_MODEL.gapFactor)*10)/10)}}}
  items.forEach(it=>{it.r=reachOf(it.l)});
  const lightAt=(x,y)=>near(x,y,60).reduce((s,{it,d})=>s+it.on/(1+(d/(.6*it.r))**2),0);
  return LG={n:S.lights.length,items,near,lightAt,toLL:(x,y)=>({lat:lat0+y/ky,lng:lng0+x/kx}),toXY:l=>({x:(l.lng-lng0)*kx,y:(l.lat-lat0)*ky})};
}
function lightInfo(l){
  if(typeof l.lat!=="number")return null;
  const G=lightGrid();const me=G.items.find(it=>it.l===l);if(!me)return null;
  const nb=G.near(me.x,me.y,120).filter(o=>o.it!==me&&!o.it.l.removed).sort((p,q)=>p.d-q.d);
  const n1=nb[0];const worst=nb.filter(o=>o.d<=(LIGHT_MODEL.pairMax[l.kind]||62)).some(o=>o.d>(me.r+o.it.r)*LIGHT_MODEL.gapFactor);
  // how dark would the midpoints get if this light went out
  const risk=nb.slice(0,4).filter(o=>o.d<=(LIGHT_MODEL.pairMax[l.kind]||62)).map(o=>{const mx=(me.x+o.it.x)/2,my=(me.y+o.it.y)/2;const E=G.lightAt(mx,my)-me.on/(1+((o.d/2)/(.6*me.r))**2);return E}).filter(E=>E<LIGHT_MODEL.weak).length;
  return{reach:me.r,on:me.on,n1:n1?{code:n1.it.l.code,d:Math.round(n1.d)}:null,gapNow:worst,riskIfOut:risk};
}
/* ---------- road network: OpenStreetMap ways, fetched once by a viewer's browser and shared ----------
   With road centerlines the review walks every street in 8 m steps and reports the stretches that stay dark,
   instead of guessing from light-to-light pairs that may have a building between them. */
const ROAD_BBOX=[35.095,126.895,35.175,126.975];
const ROAD_TYPES="primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|residential|unclassified|living_street|service|pedestrian";
const ROAD_LABEL={primary:"주간선도로",secondary:"보조간선도로",tertiary:"집산도로",residential:"주택가 도로",unclassified:"소로",living_street:"생활도로",service:"진입로·골목",pedestrian:"보행자 도로",primary_link:"연결로",secondary_link:"연결로",tertiary_link:"연결로"};
const ROADS_VER=4; // v4 joins relation members into polygons and preserves inner holes.
const ROAD_SKIP_SERVICE=/^(parking_aisle|driveway|emergency_access|drive-through)$/;
const AREA_LABEL={apt:"아파트·학교 단지",forest:"숲·산"};
let ROADS=null;
function idbOpen(){return new Promise((res,rej)=>{try{const r=indexedDB.open("dg-cache",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}})}
async function idbGet(k){try{const d=await idbOpen();return await new Promise(res=>{const g=d.transaction("kv","readonly").objectStore("kv").get(k);g.onsuccess=()=>res(g.result);g.onerror=()=>res(null)})}catch(e){return null}}
async function idbSet(k,v){try{const d=await idbOpen();await new Promise(res=>{const t=d.transaction("kv","readwrite");t.objectStore("kv").put(v,k);t.oncomplete=res;t.onerror=res})}catch(e){}}
let roadLoadSequence=0;
function roadCacheUsable(pack){
  return pack?.ver===ROADS_VER&&Array.isArray(pack.ways)&&pack.ways.length>0&&
    (pack.src==="osm"||pack.src==="db"&&pack.verified===true);
}
function sharedRoadPackage(snap){
  const documents=new Map(snap.docs.map(d=>[d.id,d]));
  const meta=documents.get("meta")?.data();
  if(meta?.ver!==ROADS_VER||!Number.isInteger(meta.parts)||meta.parts<1||meta.parts>=documents.size)return null;
  const parts=[];
  for(let i=0;i<meta.parts;i++){
    const part=documents.get("part-"+i)?.data();
    if(!part||part.generation!==meta.generation)return null;
    parts.push(part);
  }
  let pack;
  if(meta.encoding==="json"){
    if(!parts.every(part=>typeof part.payload==="string"))return null;
    try{pack=JSON.parse(parts.map(part=>part.payload).join(""))}catch(e){return null}
  }else if(meta.encoding==null){
    const ways=[],areas=[],pois=[];let bounds=[],gu=null;
    for(const part of parts){
      if(!Array.isArray(part.ways)||!Array.isArray(part.areas)||
        (part.pois!=null&&!Array.isArray(part.pois))||(meta.pois!=null&&part.pois==null))return null;
      for(const way of part.ways)ways.push(way);
      for(const area of part.areas)areas.push(area);
      for(const poi of part.pois||[])pois.push(poi);
      if(part.bounds)bounds=part.bounds;
      if(part.gu)gu=part.gu;
    }
    pack={ways,areas,pois:meta.pois!=null?pois:undefined,bounds,gu};
  }
  if(!pack||!Array.isArray(pack.ways)||!pack.ways.length||pack.ways.length!==meta.count||
    !Array.isArray(pack.areas)||pack.areas.length!==meta.areas||!Array.isArray(pack.bounds)||
    (meta.pois!=null&&(!Array.isArray(pack.pois)||pack.pois.length!==meta.pois)))return null;
  return {...pack,ver:ROADS_VER,at:meta.at||0,src:"db",verified:true};
}

async function publishRoadPackage(store,pack){
  const {ways,areas,pois,bounds,gu,geometryWarnings,at}=pack;
  const payload=JSON.stringify({ways,areas,pois,bounds,gu,geometryWarnings});
  const generation=DGData.newId("roads"),batch=store.batch();
  let offset=0,parts=0;
  while(offset<payload.length){
    let end=Math.min(offset+190000,payload.length);
    // Avoid cutting a Unicode surrogate pair between Firestore strings.
    if(end<payload.length&&/[\uD800-\uDBFF]/.test(payload[end-1]))end--;
    batch.set(store.doc("roads/part-"+parts++),{generation,payload:payload.slice(offset,end)});
    offset=end;
  }
  // Coordinates contain nested arrays, so encode the chunks as strings and replace the whole snapshot atomically.
  batch.set(store.doc("roads/meta"),{ver:ROADS_VER,at,generation,encoding:"json",parts,
    count:ways.length,areas:areas.length,pois:pois.length,attribution:"© OpenStreetMap contributors (ODbL)"});
  await batch.commit();

}
async function roadsLoad(onStatus,{refresh=false}={}){
  if(!refresh&&roadCacheUsable(ROADS))return ROADS;
  const seq=++roadLoadSequence,store=db,actor=S.me;
  const current=()=>seq===roadLoadSequence&&db===store&&S.me===actor&&!S.fbError;
  const requireCurrent=()=>{if(!current())throw new Error("road-load-superseded")};
  const say=t=>{if(current())onStatus?.(t)};
  const install=pack=>{requireCurrent();ROADS=pack;adongIndex();return pack};
  if(!refresh){
    const cached=await idbGet("roads");
    requireCurrent();
    if(roadCacheUsable(cached))return install(cached);
    if(store&&actor!=="local"){
      say("공유 저장소에서 도로망을 읽는 중…");
      let shared;
      try{shared=sharedRoadPackage(await store.collection("roads").get())}catch(e){}
      requireCurrent();
      if(shared){install(shared);idbSet("roads",shared);return shared}
    }
  }
  say("OpenStreetMap에서 동구 도로망을 받는 중… (휴대폰 데이터 약 4MB, 수 초에서 1분)");
  const bb=ROAD_BBOX.join(",");
  const q=`[out:json][timeout:120];(way["highway"~"^(${ROAD_TYPES})$"](${bb});
    way["landuse"="residential"]["residential"="apartments"](${bb});way["landuse"="residential"]["name"~"아파트"](${bb});relation["landuse"="residential"]["residential"="apartments"](${bb});
    way["amenity"~"^(school|university|college|hospital)$"](${bb});relation["amenity"~"^(school|university|college|hospital)$"](${bb});
    way["natural"~"^(wood|scrub)$"](${bb});way["landuse"~"^(forest|cemetery)$"](${bb});relation["natural"="wood"](${bb});relation["landuse"="forest"](${bb});relation["boundary"="national_park"](${bb});
    relation["boundary"="administrative"]["admin_level"~"^(6|7|8|9|10)$"](${bb});
    node["highway"~"^(crossing|bus_stop)$"](${bb});node["amenity"~"^(school|kindergarten|childcare)$"](${bb});way["amenity"~"^(kindergarten|childcare)$"](${bb});relation["amenity"~"^(kindergarten|childcare)$"](${bb});node["public_transport"="platform"]["bus"="yes"](${bb}););out geom;`;
  let data=null,err=null;
  for(const ep of ["https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter"]){
    requireCurrent();
    try{
      const r=await fetch(ep,{method:"POST",body:"data="+encodeURIComponent(q),headers:{"Content-Type":"application/x-www-form-urlencoded"}});
      if(!r.ok)throw new Error("HTTP "+r.status);
      const result=await r.json();
      if(result.remark||!Array.isArray(result.elements))throw new Error("Incomplete Overpass response");
      data=result;break;
    }catch(e){err=e}
  }
  requireCurrent();
  if(!data)throw err||new Error("overpass");
  const ways=[],areas=[],bounds=[],pois=[];let gu=null,geometryWarnings=0;
  // 횡단보도·버스정류장·학교·어린이 시설: candidates near them are checked first (the brightness index is unchanged)
  const poiKind=t=>t.highway==="crossing"?"crossing":t.highway==="bus_stop"||t.public_transport==="platform"&&t.bus==="yes"?"bus":/^(school|kindergarten|childcare)$/.test(t.amenity||"")?"school":"";
  const poiArea=(t,polys)=>{const k=poiKind(t);if(k!=="school")return;for(const p of polys){const o=p.outer||[];if(o.length<3)continue;let la=0,lo=0;for(const [a,b] of o){la+=a;lo+=b}la/=o.length;lo/=o.length;let r=0;for(const [a,b] of o)r=Math.max(r,distM({lat:la,lng:lo},{lat:a,lng:b}));pois.push({t:k,name:t["name:ko"]||t.name||"",lat:+la.toFixed(6),lng:+lo.toFixed(6),r:Math.round(r)})}};
  const childcare=t=>/^(kindergarten|childcare)$/.test(t.amenity||""); // only a point of interest, never a review exclusion area
  const areaKind=t=>!t||childcare(t)?"":(t.natural||t.landuse==="forest"||t.landuse==="cemetery"||t.boundary==="national_park")?"forest":(t.landuse==="residential"||t.amenity)?"apt":"";
  for(const el of (data.elements||[])){const t=el.tags||{};
    if(el.type==="node"){const k=poiKind(t);if(k&&Number.isFinite(el.lat)&&Number.isFinite(el.lon))pois.push({t:k,name:t["name:ko"]||t.name||"",lat:+el.lat.toFixed(6),lng:+el.lon.toFixed(6)});continue}
    if(el.type==="way"&&el.geometry&&el.geometry.length>1){
      if(t.highway){const w={id:el.id,name:t["name:ko"]||t.name||"",type:t.highway,pts:el.geometry.map(g=>[+g.lat.toFixed(6),+g.lon.toFixed(6)])};if(t.service)w.sv=t.service;if(t.access==="private")w.priv=1;ways.push(w)}
      else{const k=areaKind(t);if(k||childcare(t)){const g=DongguField.relationPolygons([{type:"way",role:"outer",geometry:el.geometry}]);if(g.incomplete){geometryWarnings++;continue}if(k)for(const p of g.polygons)areas.push({t:k,name:t.name||"",pts:p.outer,holes:p.holes});poiArea(t,g.polygons)}}
    }else if(el.type==="relation"&&el.members){
      const g=DongguField.relationPolygons(el.members);if(g.incomplete){geometryWarnings++;continue}if(!g.polygons.length)continue;
      if(t.boundary==="administrative"){const nm=(t["name:ko"]||t.name||"").trim();if(ADONGS.includes(nm))bounds.push({name:nm,polygons:g.polygons});else if(/^동구$/.test(nm)&&!gu)gu={name:nm,polygons:g.polygons}}
      else{const k=areaKind(t);if(k)for(const p of g.polygons)areas.push({t:k,name:t.name||"",pts:p.outer,holes:p.holes});poiArea(t,g.polygons)}
    }
  }
  if(!ways.length)throw new Error("empty");
  const fresh=install({ver:ROADS_VER,ways,areas,bounds,gu,pois,geometryWarnings,at:Date.now(),src:"osm"});
  idbSet("roads",fresh);
  if(store&&actor!=="local"&&S.canWrite&&can("admin")&&typeof store.batch==="function"){
    say("다른 휴대폰도 쓸 수 있게 공유 저장소에 올리는 중…");
    requireCurrent();
    try{await publishRoadPackage(store,fresh)}catch(e){fresh.shareFailed=true}
  }
  requireCurrent();
  return fresh;
}
/* assign every light its 행정동 from the boundary polygons that came with the road network */
function adongIndex(){
  if(!ROADS||!ROADS.bounds||!ROADS.bounds.length){ADONG_IDX={};LG=null;invalidateLightingReview("행정동 경계가 바뀌었어요.");return}const G=lightGrid();const idx={};
  const project=r=>r.map(([lat,lng])=>{const p=G.toXY({lat,lng});return[p.x,p.y]});
  const polys=ROADS.bounds.map(b=>({name:b.name,polygons:(b.polygons||[]).map(p=>({outer:project(p.outer),holes:(p.holes||[]).map(project)}))}));
  for(const it of G.items){for(const b of polys){if(b.polygons.some(p=>DongguField.inPolygon(it.x,it.y,p))){idx[it.l.id]=b.name;break}}}
  ADONG_IDX=idx;LG=null;invalidateLightingReview("행정동 경계가 바뀌었어요.");
}
/* walk every road in 8 m steps; consecutive weak samples form a dark stretch */
function pointInPoly(x,y,poly){return DongguField.pointInRing(x,y,poly)}
/* apartment complexes, school grounds and woodland are lit (or not) by someone else: samples inside them are skipped */
function roadAreas(G){
  const project=r=>r.map(([lat,lng])=>{const p=G.toXY({lat,lng});return[p.x,p.y]});
  return (ROADS.areas||[]).map(a=>{const outer=project(a.pts),holes=(a.holes||[]).map(project);let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const [x,y] of outer){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}return{t:a.t,name:a.name,outer,holes,x0,y0,x1,y1}});
}
/* ---------- street map (Leaflet + OpenStreetMap) ---------- */
let gmap=null,gmapLayer=null,gmapMe=null,gmapPts=[],gmapKind="전체";
/* map view state: status chip, statuses hidden through the legend, search text, selected light, the "내 주변" list */
const GM={status:"전체",hidden:new Set(),q:"",sel:null,group:null,groups:new Map(),targets:[],focusSeq:0,focusTimer:null,near:false,bound:false,route:null,cluster:true,labelMax:300,cellPx:72,clusterBelow:16,labelFrom:18};
const MAP_STATUS=["전체","고장","점검필요","수리중","정상","주기 경과"];
// marker fill = status, marker ring = kind (plate colour); the kind chips above the map filter it
/* Leaflet's canvas renderer schedules its redraw on the next frame; when a map is removed in that same frame (closing a
   screen right after a pan or a layer change) the callback ran against a deleted drawing context ("clearRect" of
   undefined). A renderer that no longer has a context has nothing to draw. */
if(window.L&&L.Canvas&&!L.Canvas.prototype._dgSafe){const redraw=L.Canvas.prototype._redraw;L.Canvas.prototype._redraw=function(){if(!this._ctx||!this._map)return;return redraw.apply(this,arguments)};L.Canvas.prototype._dgSafe=true}
function drawGu(map){if(ROADS&&ROADS.gu&&window.L)try{L.polygon((ROADS.gu.polygons||[]).map(p=>[p.outer,...(p.holes||[])]),{color:"#16233D",weight:2,dashArray:"6 4",fill:false,opacity:.6,interactive:false}).addTo(map)}catch(e){}}
function mapStatusOf(l){return GM.status==="전체"||(GM.status==="주기 경과"?isDue(l):l.status===GM.status)}
function mapVisiblePts(){return gmapPts.filter(l=>(gmapKind==="전체"||(l.kind||"가로등")===gmapKind)&&mapStatusOf(l)&&!GM.hidden.has(l.status))}
function mapStatusCounts(arr){const c={"전체":arr.length};arr.forEach(l=>{c[l.status]=(c[l.status]||0)+1;if(isDue(l))c["주기 경과"]=(c["주기 경과"]||0)+1});return c}
function statusChips(cur,id,counts){return `<div class="seg kindseg mapstat" id="${id}">${MAP_STATUS.filter(s=>s==="전체"||counts[s]).map(s=>`<button type="button" data-mstat="${s}" aria-pressed="${s===cur}">${s==="전체"?"":`<i style="background:${s==="주기 경과"?"#B86E00":STAT_COL[s]};border-radius:50%"></i>`}${s}${s!=="전체"?` <span class="muted" style="font-size:11px">${counts[s]}</span>`:""}</button>`).join("")}</div>`}
function mapLegend(){return LSTAT.map(s=>`<button type="button" class="st-${s}" data-legend="${s}" aria-pressed="${!GM.hidden.has(s)}" title="${GM.hidden.has(s)?"다시 보이기":"잠시 숨기기"}"><i></i>${s}</button>`).join("")}
function mapMarkerHint(){return "마커 속은 상태, 테두리는 종류예요. "+(GM.cluster||GM.route?"확대 후 겹친 숫자를 누르면 시설 목록이 열려요.":"대장 좌표에 표시해요. 추정 위치 포함 · 겹친 점은 눌러서 선택하세요.")}
function mapFilterState(){return {kind:gmapKind,status:GM.status,hidden:[...GM.hidden],q:GM.q,sel:GM.sel,group:GM.group?GM.group.slice():null}}
/* A count marker stays at an actual member coordinate. Circular 44 px targets have separated anchors. */
function mapMarkerGroups(lights,z,exact=false){
  if(exact){const groups=new Map();for(const l of lights){const key=l.lat+","+l.lng;if(!groups.has(key))groups.set(key,{pts:[],lat:l.lat,lng:l.lng});groups.get(key).pts.push(l)}return [...groups.values()]}
  const size=44,cells=new Map(),groups=[];
  for(const l of [...lights].sort((a,b)=>String(a.id).localeCompare(String(b.id)))){
    if(!byId(l.id)){groups.push({pts:[l],lat:l.lat,lng:l.lng});continue}
    const p=gmap.project([l.lat,l.lng],z),x=Math.floor(p.x/size),y=Math.floor(p.y/size);let best=null,distance=size;
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const group of cells.get((x+dx)+":"+(y+dy))||[]){const d=Math.hypot(group.x-p.x,group.y-p.y);if(d<distance){best=group;distance=d}}
    if(best)best.pts.push(l);else{const group={pts:[l],x:p.x,y:p.y,lat:l.lat,lng:l.lng};groups.push(group);const key=x+":"+y;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(group)}
  }
  return groups;
}
/* Markers are drawn for the current view only. Zoomed out, lights are grouped into screen-space cells with a count
   (and the number needing attention); a tap on a group zooms into it. From zoom 18 each marker carries its plate code. */
function drawMapMarkers(){
  if(!gmap||!gmapLayer||gmap._dgClosing||!document.getElementById("mapKind"))return;gmapLayer.clearLayers();
  const pts=mapVisiblePts();const c=$("#mapCount");if(c)c.textContent=`${pts.length.toLocaleString()}개`;
  const z=gmap.getZoom(),bounds=gmap.getBounds().pad(.25);
  const inView=pts.filter(l=>bounds.contains([l.lat,l.lng]));GM.singles=[];GM.targets=[];GM.groups=new Map();let selectedLayer=null;
  const stack=group=>{
    const ids=group.pts.map(l=>l.id),n=ids.length,selected=ids.includes(GM.sel),issues=group.pts.filter(l=>l.status!=="정상").length;
    ids.forEach(id=>GM.groups.set(id,ids));GM.targets.push(group);
    const label=`가까운 시설 ${n}개${issues?`, 조치 필요 ${issues}개`:""}. 시설 목록 열기`;
    const marker=L.marker([group.lat,group.lng],{icon:L.divIcon({className:"mapstack"+(selected?" sel":"")+(issues?" issue":""),html:`<button type="button" aria-label="${esc(label)}"><span aria-hidden="true">${n}</span></button>`,iconSize:[44,44],iconAnchor:[22,22]}),keyboard:false,zIndexOffset:selected?900:500});
    marker.on("click",()=>showMapGroup(ids));marker.addTo(gmapLayer);
  };
  const single=(l,label=l.code)=>{GM.singles.push(l);
    GM.targets.push({pts:[l],lat:l.lat,lng:l.lng});
    const sel=GM.sel===l.id,many=inView.length>800;
    const m=L.circleMarker([l.lat,l.lng],{radius:sel?11:l.reg?9:l.status==="정상"?(many?4:6):8,color:sel?"#FFCE67":l.reg?"#E89A0C":KIND_COL[l.kind]||"#fff",weight:sel?4:l.reg?3:many&&l.status==="정상"?1.5:2.5,dashArray:l.reg||l.posApprox?"3 3":null,fillColor:STAT_COL[l.status]||"#888",fillOpacity:.95,bubblingMouseEvents:false});
    m.on("click",e=>{
      if(GM.cluster){showMapCard(l.id);return}
      // Leaflet snaps the event point of small markers to their centers. Use the actual tap for the radius check.
      const point=e.originalEvent?gmap.mouseEventToContainerPoint(e.originalEvent):e.containerPoint||gmap.latLngToContainerPoint(m.getLatLng());
      mapPickTarget(point);
    });m.addTo(gmapLayer);
    if(sel)selectedLayer=m;
    if(label&&(sel||z>=GM.labelFrom&&(inView.length<=80||z>=GM.labelFrom+1)&&inView.length<=GM.labelMax)){
      let direction="right",offset=[8,0];
      if(sel){
        // Keep the chosen plate clear of zoom and base-layer controls on narrow maps.
        const p=gmap.latLngToContainerPoint([l.lat,l.lng]),size=gmap.getSize();
        if(p.x>size.x-74){direction="left";offset=[-10,0]}
        else if(p.x>=74){direction=p.y<48?"bottom":"top";offset=[0,p.y<48?10:-10]}
      }
      m.bindTooltip(esc(label),{permanent:true,direction,offset,className:sel?"maplbl selected":"maplbl",interactive:false});
    }
  };
  if(GM.route){ // a visit plan: the stops in order, numbered, joined by a dashed line; done stops are greyed
    const visible=new Map(pts.map(l=>[l.id,l])),stops=GM.route.ids.map(id=>visible.get(id)).filter(l=>l&&typeof l.lat==="number");
    // one dashed line in plan order; the number is the stop's place in the plan, so hidden stops do not shift it
    if(stops.length>1)L.polyline(stops.map(l=>[l.lat,l.lng]),{color:"#2F5DA8",weight:3,dashArray:"6 6",opacity:.7,interactive:false}).addTo(gmapLayer);
    for(const group of mapMarkerGroups(stops,z,true)){if(group.pts.length>1){stack(group);continue}const l=group.pts[0];GM.targets.push(group);const n=GM.route.order.indexOf(l.id)+1,done=GM.route.done.has(l.id),sel=GM.sel===l.id,next=GM.route.next===l.id;const m=L.marker([l.lat,l.lng],{icon:L.divIcon({className:"maprt"+(done?" done":"")+(sel?" sel":"")+(next?" next":""),html:`<div style="background:${done?"#8A98B3":STAT_COL[l.status]||"#2F3B52"}">${n}</div>`,iconSize:[28,28],iconAnchor:[14,14]}),zIndexOffset:sel?900:next?800:500,keyboard:false});m.bindTooltip(`${n}. ${esc(l.code)}${done?" · 완료":next?" · 다음 방문지":""}`,{direction:"top",offset:[0,-14]});m.on("click",()=>showMapCard(l.id));m.addTo(gmapLayer)}
    return;
  }
  if(!GM.cluster){
    // Keep the individual hit targets. Only the label is shared at identical coordinates.
    const locations=new Map();
    for(const l of inView){
      const key=l.lat+","+l.lng;
      if(!locations.has(key))locations.set(key,[]);
      locations.get(key).push(l);
    }
    for(const rows of locations.values()){
      if(rows.length===1){single(rows[0]);continue}
      const ids=rows.map(l=>l.id),chosen=rows.find(l=>l.id===GM.sel);
      const label=chosen?chosen.code+" · 외 "+(rows.length-1)+"개":rows.length+"개 시설";
      for(const l of rows){
        GM.groups.set(l.id,ids);
        single(l,l===(chosen||rows[0])?label:null);
      }
    }
  }
  else if(z<GM.clusterBelow&&inView.length>60){
    const cells=new Map();
    for(const l of inView){const p=gmap.project([l.lat,l.lng],z);const k=Math.floor(p.x/GM.cellPx)+":"+Math.floor(p.y/GM.cellPx);let cell=cells.get(k);if(!cell){cell={pts:[],issues:0,lat:0,lng:0};cells.set(k,cell)}cell.pts.push(l);if(l.status!=="정상")cell.issues++;cell.lat+=l.lat;cell.lng+=l.lng}
    for(const cell of cells.values()){
      if(cell.pts.length===1){single(cell.pts[0]);continue}
      const n=cell.pts.length,size=n>=200?56:n>=50?48:n>=10?42:36;
      const m=L.marker([cell.lat/n,cell.lng/n],{icon:L.divIcon({className:"mapcl"+(cell.issues>=10||cell.issues/n>=.2?" issue":""),html:`<div style="width:${size}px;height:${size}px"><b>${n.toLocaleString()}</b>${cell.issues?`<small>${cell.issues}</small>`:""}</div>`,iconSize:[size,size],iconAnchor:[size/2,size/2]}),keyboard:false});
      m.bindTooltip(`${n.toLocaleString()}개${cell.issues?` · 조치 필요 ${cell.issues}`:""}`,{direction:"top",offset:[0,-size/2]});
      m.on("click",()=>{const b=L.latLngBounds(cell.pts.map(l=>[l.lat,l.lng]));if(b.isValid()&&b.getNorthEast().distanceTo(b.getSouthWest())>30)gmap.fitBounds(b.pad(.2),{maxZoom:GM.labelFrom,animate:true});else gmap.setView(b.getCenter(),GM.labelFrom,{animate:true})});
      m.addTo(gmapLayer);
    }
  }else for(const group of mapMarkerGroups(inView,z)){if(group.pts.length>1)stack(group);else single(group.pts[0])}
  selectedLayer?.bringToFront();
}
function mapGroupRows(ids){const visible=new Map(mapVisiblePts().map(l=>[l.id,l]));return [...new Set(ids)].map(id=>visible.get(id)).filter(l=>l&&byId(l.id)).sort((a,b)=>GM.route?GM.route.order.indexOf(a.id)-GM.route.order.indexOf(b.id):String(a.code).localeCompare(String(b.code),"ko",{numeric:true}))}
function revealMapCard(card){
  const sheet=$("#sheet");
  if(!sheet||!DEV.field)return;
  const bottom=card.getBoundingClientRect().bottom-sheet.getBoundingClientRect().bottom;
  if(bottom>0)sheet.scrollTop+=Math.ceil(bottom)+10;
}
function showMapGroup(ids){
  if(!gmap||gmap._dgClosing||!gmap.getContainer().isConnected)return;const card=$("#mapCard"),rows=mapGroupRows(ids);if(!card||!rows.length)return;
  if(rows.length===1){showMapCard(rows[0].id,true);return}
  mapCancelFocus();GM.sel=null;GM.group=rows.map(l=>l.id);
  const approx=rows.filter(l=>l.posApprox).length;
  card.innerHTML=`<button type="button" class="x" data-map-cardclose aria-label="목록 닫기">×</button><h4 class="mapgroup-title">가까운 시설 ${rows.length}개</h4><p class="muted small">표찰 번호를 확인하고 시설을 선택하세요.</p>${approx?`<p class="mapcard-approx">${approx}개는 분전함 기준 추정 위치예요. 현장에서 표찰과 실제 위치를 확인하세요.</p>`:""}<div class="mapgroup-list">${rows.map(l=>`<button type="button" data-map-choice="${esc(l.id)}">${kindBadge(l.kind)}<b>${GM.route?`${GM.route.order.indexOf(l.id)+1}. `:""}${esc(l.code)}</b><span class="stc st-${esc(l.status)}">${esc(l.status)}</span>${GM.route?.done.has(l.id)?'<small>완료</small>':GM.route?.next===l.id?'<small>다음 방문지</small>':""}</button>`).join("")}</div>`;
  card.hidden=false;drawMapMarkers();revealMapCard(card);card.querySelector("[data-map-choice]")?.focus({preventScroll:true});
}
/* A visit plan opened with a reorder callback lets an unfinished stop move among the stops still to visit. */
function mapOrderControls(l){
  const r=GM.route;if(!r?.reorder||!r.order.includes(l.id)||r.done.has(l.id))return"";
  const open=r.order.filter(id=>!r.done.has(id)),at=open.indexOf(l.id),first=at===0,last=at===open.length-1,id=esc(l.id);
  return `<div class="mapcard-order"><span class="muted small" role="status">방문 순서 ${r.order.indexOf(l.id)+1}번 · 남은 ${open.length}곳 중 ${at+1}번째</span><div class="mapcard-btns"><button type="button" class="btn sm ghost" data-map-move="next" data-id="${id}"${first?" disabled":""}>다음 방문지로</button><button type="button" class="btn sm ghost" data-map-move="earlier" data-id="${id}"${first?" disabled":""}>한 칸 앞</button><button type="button" class="btn sm ghost" data-map-move="later" data-id="${id}"${last?" disabled":""}>한 칸 뒤</button></div></div>`;
}
async function mapMoveStop(id,where){
  const r=GM.route;if(!r?.reorder)return;
  document.querySelectorAll("#mapCard [data-map-move]").forEach(b=>b.disabled=true);
  let view=null;try{view=await r.reorder(id,where)}catch(e){toast(e.message||"방문 순서를 바꾸지 못했어요.")}
  if(GM.route!==r)return; // the map was closed or replaced meanwhile
  if(view){const shown=new Set(r.ids);Object.assign(r,{order:view.order,done:new Set(view.done),next:view.next,ids:view.order.filter(x=>shown.has(x))});Object.assign(r.source,{order:view.order,done:view.done,next:view.next})}
  showMapCard(id);
}
function mapCardHtml(l){
  const due=isDue(l);
  return `<button type="button" class="x" data-map-cardclose aria-label="카드 닫기">×</button>
    <div class="mapcard-row">${repThumb(l)?`<img class="rthumb" src="${esc(repThumb(l))}" alt="">`:""}<div class="mapcard-main">
      <div>${kindBadge(l.kind)}${l.reg?`<span class="reg">${esc(l.reg)}</span>`:""}<b>${esc(l.code)}</b> <span class="mapcard-st stc st-${esc(l.status)}">${esc(l.status)}</span></div>
      <div class="muted">${esc(l.dong)}${l.lampType?` · ${esc(l.lampType)}`:""}${l.address?`<br>${esc(l.address)}`:""}</div>
      <div class="muted small">마지막 점검 ${fmtD(l.lastInspected)}${due?' · <span style="color:var(--warn)">주기 경과</span>':""}</div></div></div>
    ${l.posApprox?'<p class="mapcard-approx">분전함 기준 추정 위치예요. 현장에서 표찰과 실제 위치를 확인하세요.</p>':""}
    ${GM.group&&mapGroupRows(GM.group).length>1?`<button type="button" class="mapgroup-back" data-map-group>가까운 시설 ${mapGroupRows(GM.group).length}개 목록</button>`:""}
    ${mapOrderControls(l)}
    <div class="mapcard-btns"><button class="btn sm" data-map-open="${esc(l.id)}">${S.canWrite?"점검하기":"자세히"}</button><button class="btn sm ghost" data-map-route="${esc(l.id)}">${DEV.field?"길찾기":"지도 앱·좌표"}</button></div>`;
}
function showMapCard(id,focus=false){
  const l=mapVisiblePts().find(l=>l.id===id),card=$("#mapCard");if(!l||!byId(id)||!card||!gmap||gmap._dgClosing||!gmap.getContainer().isConnected)return;
  mapCancelFocus();if(!GM.group?.includes(id))GM.group=GM.groups.get(id)||null;
  GM.sel=id;card.innerHTML=mapCardHtml(l);card.hidden=false;drawMapMarkers();revealMapCard(card);
  if(focus)card.querySelector("[data-map-open]")?.focus({preventScroll:true});
  const pt=gmap.latLngToContainerPoint([l.lat,l.lng]),h=gmap.getSize().y;if(pt.y>h-card.offsetHeight-24)gmap.panBy([0,pt.y-(h-card.offsetHeight)/2],{animate:true}); // keep the marker above the card
}
/* A tap near a small marker resolves to the current anchor, including its facility chooser. */
const MAP_TAP_PX=24;
function mapNearbyIds(point){
  const nearby=[];
  for(const l of GM.singles){
    const distance=gmap.latLngToContainerPoint([l.lat,l.lng]).distanceTo(point);
    if(distance<=MAP_TAP_PX)nearby.push({id:l.id,distance});
  }
  return nearby.sort((a,b)=>a.distance-b.distance).map(l=>l.id);
}
function mapPickTarget(point){
  if(!gmap||!point)return;
  if(!GM.cluster&&!GM.route){
    const ids=mapNearbyIds(point);
    if(ids.length>1)showMapGroup(ids);else if(ids.length)showMapCard(ids[0]);
    return;
  }
  let best=null,distance=MAP_TAP_PX;
  for(const target of GM.targets||[]){const p=gmap.latLngToContainerPoint([target.lat,target.lng]),d=p.distanceTo(point);if(d<distance){best=target;distance=d}}
  if(best?.pts.length>1)showMapGroup(best.pts.map(l=>l.id));else if(best)showMapCard(best.pts[0].id);
}
function mapCancelFocus(){GM.focusSeq++;if(GM.focusTimer!=null)clearTimeout(GM.focusTimer);GM.focusTimer=null}
function hideMapCard(focus=false){mapCancelFocus();const card=$("#mapCard");if(card){card.hidden=true;card.innerHTML=""}const drawn=GM.sel||GM.group;GM.sel=null;GM.group=null;if(drawn)drawMapMarkers();if(focus)gmap?.getContainer().focus({preventScroll:true})}
function mapRefreshHits(){
  if(GM.near){const items=meFine()?mapVisiblePts().map(l=>({l,d:distM(ME.pos,l)})).filter(x=>x.d<=300).sort((a,b)=>a.d-b.d).slice(0,8):[];mapHitsRender(items,"near");return}
  if(GM.q.trim()){mapHitsRender(mapSearch(GM.q).map(l=>({l,d:meFine()?distM(ME.pos,l):null})),"search");return}
  const box=$("#mapHits");if(box){box.hidden=true;box.innerHTML=""}
}
function mapApplyFilters(){clearTimeout(window.mapQTimer);if(!GM.near)GM.q=$("#mapQ")?.value??GM.q;hideMapCard();drawMapMarkers();mapRefreshHits()}
/* 길찾기: hand the light's position to the map app the person prefers */
async function mapRoute(id){
  const l=byId(id);if(!l||typeof l.lat!=="number")return;const name=encodeURIComponent(`${l.kind||"가로등"} ${l.code}`);
  if(l.posApprox&&!await dgConfirm("등록된 좌표는 분전함 기준 추정 위치예요. 시설의 정확한 위치와 다를 수 있으니 현장에서 표찰과 위치를 확인해 주세요.",{title:"추정 위치를 지도로 열까요?",ok:"추정 위치 열기"}))return;
  const coords=`${l.lat.toFixed(6)}, ${l.lng.toFixed(6)}`;
  // phone: navigation apps; PC: web maps (an nmap:// app link does nothing on a PC) and copying the position to send on
  const apps=DEV.field?[{value:`https://map.kakao.com/link/to/${name},${l.lat},${l.lng}`,label:"카카오맵"},{value:`nmap://route/car?dlat=${l.lat}&dlng=${l.lng}&dname=${name}&appname=lanian.github.io`,label:"네이버 지도",hint:"앱이 설치된 경우"},{value:`https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}`,label:"구글 지도"}]
    :[{value:`https://map.kakao.com/link/map/${name},${l.lat},${l.lng}`,label:"카카오맵 (웹)",hint:"새 탭에서 위치 보기·길찾기"},{value:`https://map.naver.com/p/search/${encodeURIComponent(coords)}`,label:"네이버 지도 (웹)",hint:"새 탭에서 좌표 검색"},{value:`https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`,label:"구글 지도 (웹)"},{value:"copy",label:"좌표·주소 복사",hint:`${coords}${l.address?" · "+l.address:""}`}];
  const url=await DGDialog.choose(`${l.code} ${DEV.field?"까지 길찾기":"위치 보내기·열기"}`,{title:DEV.field?"어느 지도 앱으로 열까요?":"어디서 열까요?",options:apps});
  if(url==="copy"){const text=`${l.kind||"가로등"} ${l.code} · ${coords}${l.address?" · "+l.address:""}`;try{await navigator.clipboard.writeText(text);toast("좌표와 주소를 복사했어요.")}catch(e){await dgAlert(text,{title:"복사해서 쓰세요"})}return}
  if(url)window.open(url,"_blank","noopener");
}
function mapNorm(s){return String(s||"").toLowerCase().normalize("NFC").replace(/\s+/g,"")}
function mapSearch(q){
  q=mapNorm(q);if(!q)return [];
  return mapVisiblePts().filter(l=>mapNorm(l.code+" "+(l.label||"")+" "+l.dong+" "+l.address+" "+(l.poleNo||"")+" "+(l.lampId||"")+" "+(l.aliases||[]).join(" ")).includes(q)).slice(0,8);
}
function mapHitsRender(items,mode){
  const box=$("#mapHits");if(!box)return;
  if(!items.length){box.innerHTML=`<div class="muted" style="padding:8px 4px">${mode==="near"?"주변 300m 안에 표시 중인 등이 없어요.":"일치하는 등이 없어요."}</div>`;box.hidden=false;return}
  box.innerHTML=items.map(({l,d})=>`<button type="button" data-maphit="${esc(l.id)}">${kindBadge(l.kind)}<b>${esc(l.code)}</b> <span class="stc st-${esc(l.status)}">${esc(l.status)}</span><span class="muted">${esc(l.address||l.dong)}</span>${d!=null?`<span class="d">${d<1000?Math.round(d)+"m":(d/1000).toFixed(1)+"km"}</span>`:""}</button>`).join("");box.hidden=false;
}
function mapSearchInput(v){mapCancelFocus();GM.q=v;GM.near=false;$("#mapNear")?.setAttribute("aria-pressed","false");const hits=mapSearch(v);if(!v.trim()){const box=$("#mapHits");if(box){box.hidden=true;box.innerHTML=""}return}mapHitsRender(hits.map(l=>({l,d:meFine()?distM(ME.pos,l):null})),"search")}
function meFine(){return !!(ME.pos&&Number.isFinite(ME.pos.acc)&&ME.pos.acc<=POSITION_MAP_FOLLOW_MAX_M)}
function mapFocus(id){const l=mapVisiblePts().find(l=>l.id===id),owner=gmap;if(!l||!byId(id)||!owner)return;mapCancelFocus();clearTimeout(window.mapQTimer);const sequence=GM.focusSeq;owner.setView([l.lat,l.lng],Math.max(owner.getZoom(),GM.labelFrom),{animate:true});GM.focusTimer=setTimeout(()=>{if(gmap!==owner||owner._dgClosing||!owner.getContainer().isConnected||GM.focusSeq!==sequence||!mapVisiblePts().some(l=>l.id===id))return;GM.focusTimer=null;showMapCard(id)},250);const box=$("#mapHits");if(box&&!GM.near){box.hidden=true;box.innerHTML=""}}
function mapNear(){
  hideMapCard();clearTimeout(window.mapQTimer);
  const btn=$("#mapNear");
  if(GM.near){GM.near=false;btn?.setAttribute("aria-pressed","false");const box=$("#mapHits");if(box){box.hidden=true;box.innerHTML=""}return}
  if(!ME.pos){toast("내 위치를 먼저 켜 주세요.");mapLocate();return}
  // a PC Wi-Fi/IP estimate (±hundreds of metres or more) cannot say which lights are "around me"
  if(!meFine()){toast(`현재 위치가 추정치(±${Number.isFinite(ME.pos.acc)?ME.pos.acc:"?"}m)라 내 주변을 고를 수 없어요. 검색이나 지도를 이용하세요.`);return}
  GM.near=true;btn?.setAttribute("aria-pressed","true");const q=$("#mapQ");if(q)q.value="";GM.q="";
  const items=mapVisiblePts().map(l=>({l,d:distM(ME.pos,l)})).filter(x=>x.d<=300).sort((a,b)=>a.d-b.d).slice(0,8);
  mapHitsRender(items,"near");if(gmap)gmap.setView([ME.pos.lat,ME.pos.lng],Math.max(gmap.getZoom(),17),{animate:true});
}
const STAT_COL={"정상":"#2C7A57","점검필요":"#B86E00","고장":"#C2372B","수리중":"#2F5DA8"};
function openMap(scope,one){
  mapCancelFocus();
  clearTimeout(window.mapQTimer);
  const pts=(scope==="one"?S.lights.filter(l=>l===one||(typeof l.lat==="number"&&distM(one,l)<=150)):scope==="filtered"?filtered():scope==="open"?S.lights.filter(l=>l.status!=="정상"):scope==="custom"?one.pts:S.lights).filter(l=>typeof l.lat==="number"&&typeof l.lng==="number");
  const title=esc(scope==="one"?`지도 · ${one.code}`:scope==="filtered"?"지도 · 현재 목록":scope==="open"?"지도 · 조치 필요":scope==="custom"?one.title:"지도 · 전체");
  // the saved view of this level (coming back) is only handed over inside openSheet, so peek at it first for the chips
  const pre=(NAV.restoring&&NAV.restoring.gen===NAV.gen&&NAV.restoring.e&&NAV.restoring.e.map)||NAV.mapView||null;const f=pre&&pre.filters;
  gmapKind=f?f.kind:"전체";GM.status=f?f.status:"전체";GM.hidden=new Set(f?f.hidden:[]);GM.q=f?f.q||"":"";GM.sel=f?f.sel:null;GM.group=Array.isArray(f?.group)?f.group.slice():null;GM.near=false;
  try{GM.cluster=localStorage.getItem("dg_mapCluster")!=="0"}catch(e){GM.cluster=true}
  GM.route=scope==="custom"&&one&&one.ordered?{ids:pts.map(l=>l.id),order:one.order||pts.map(l=>l.id),done:new Set(one.done||[]),next:one.next||null,reorder:typeof one.reorder==="function"?one.reorder:null,source:one}:null;
  navRoute("map:"+scope+(scope==="one"&&one?":"+one.id:scope==="custom"&&one?":"+(one.title||""):""),()=>openMap(scope,one));
  openSheet(`<div class="sheet-head"><div><h3 style="font-size:19px">${title} <span class="muted" id="mapCount">${pts.length.toLocaleString()}개</span></h3><div class="muted" id="mapMarkerHint">${mapMarkerHint()}</div></div><button class="x" aria-label="닫기" data-close>×</button></div>
    <div class="mapfilters">${kindChips(gmapKind,"mapKind",kindCounts(pts))}${statusChips(GM.status,"mapStat",mapStatusCounts(pts))}</div>
    <div class="mapsearch"><input id="mapQ" type="search" placeholder="표찰·주소" enterkeyhint="search" autocomplete="off" value="${esc(GM.q)}" aria-label="지도에서 등 찾기"><button type="button" class="btn sm ghost" id="mapNear" aria-pressed="false">내 주변</button>${GM.route?"":`<button type="button" id="mapCluster" aria-pressed="${GM.cluster}">묶어 보기</button>`}</div>
    <div class="maphits" id="mapHits" hidden></div>
    <div class="gmap" id="gmap"><button class="btn sm locbtn" id="mapLoc" aria-pressed="false">내 위치</button><div class="mapcard" id="mapCard" hidden></div></div>
    <div class="maplegend" id="mapLegend">${mapLegend()}<span style="margin-left:6px;border-left:1px solid var(--line);padding-left:8px">${KINDS.slice(0,2).map(k=>`<i style="background:transparent;border-color:${KIND_COL[k]}"></i>${k}`).join(" ")}</span><span id="mapNote" style="margin-left:auto"></span></div>
    ${pts.length?"":`<div class="empty" style="margin-top:10px">위치 정보가 있는 등이 없어요.</div>`}`);
  if(!window.L){$("#mapNote").textContent="지도 라이브러리를 불러오지 못했어요.";return}
  if(gmap){gmap.remove();gmap=null}
  gmap=L.map("gmap",{zoomControl:true,attributionControl:true,tap:true,preferCanvas:true});
  // The facility card and the 내 위치 button live inside the map container: keep their touches, double taps and wheel
  // from dragging or zooming the map, so the nearby-facility list scrolls and a quick second tap on 내 위치 does
  // not zoom in. Clicks still bubble to the document handlers.
  {const card=$("#mapCard"),loc=$("#mapLoc");if(card){L.DomEvent.disableClickPropagation(card);L.DomEvent.disableScrollPropagation(card)}if(loc)L.DomEvent.disableClickPropagation(loc)}
  const tiles=DongguPWA.tileLayer(L).addTo(gmap);
  const mapOwner=gmap,mapActive=()=>gmap===mapOwner&&!mapOwner._dgClosing&&$("#gmap")===mapOwner.getContainer();
  let errs=0;tiles.on("tileerror",event=>{const note=$("#mapNote");if(!mapActive()||!note||(event.mode&&event.mode!=="street"))return;if(++errs===4)note.textContent="지도 배경을 불러올 수 없어요. 마커 위치만 표시돼요."});
  tiles.on("mapmodechange",()=>{if(!mapActive())return;errs=0;const note=$("#mapNote");if(note)note.textContent=""});
  gmapLayer=L.layerGroup().addTo(gmap);gmapPts=pts;
  const visibleIds=new Set(mapVisiblePts().map(l=>l.id));if(!visibleIds.has(GM.sel))GM.sel=null;if(GM.group){GM.group=GM.group.filter(id=>visibleIds.has(id));if(GM.group.length<2)GM.group=null}
  const back=NAV.mapView||pre;NAV.mapView=null;
  if(back&&back.center)gmap.setView(back.center,back.zoom); // coming back from a screen opened on this map: same view as before
  else if(scope==="one"&&one)gmap.setView([one.lat,one.lng],18);
  else if(pts.length)gmap.fitBounds(L.latLngBounds(pts.map(l=>[l.lat,l.lng])).pad(.15),{maxZoom:17});
  else gmap.setView([35.146,126.923],13);
  drawMapMarkers();drawGu(gmap);
  // a tap that just misses a small marker; taps on the card, buttons and controls inside the map box are not map taps
  gmap.on("click",e=>{const t=e.originalEvent&&e.originalEvent.target;if(t&&t.closest&&t.closest(".mapcard,.locbtn,.leaflet-control,button,a,input"))return;mapPickTarget(e.containerPoint)});
  gmap.on("moveend zoomend",()=>{if(gmap&&!gmap._dgClosing&&$("#gmap"))drawMapMarkers()});
  if(GM.sel&&mapVisiblePts().some(l=>l.id===GM.sel))showMapCard(GM.sel);else if(GM.group?.length)showMapGroup(GM.group);
  // field devices show their position at once; a PC asks for location only when 내 위치 is pressed (no surprise prompt, no ±km ring)
  meStop();if(DEV.field)setTimeout(()=>{if(gmap)meStart(false)},300);
  setTimeout(()=>gmap&&gmap.invalidateSize(),250);
}
/* live position on any map: pulsing dot, accuracy ring, heading cone (compass, or GPS course when moving), follow toggle */
const ME={watch:null,marker:null,ring:null,follow:false,heading:null,pos:null,hOn:false,last:null};
function meIcon(){return L.divIcon({className:"meicon",html:'<div class="cone"></div><div class="pulse"></div><div class="dot"></div>',iconSize:[60,60],iconAnchor:[30,30]})}
function meHeading(e){
  let h=null;if(typeof e.webkitCompassHeading==="number")h=e.webkitCompassHeading;else if(typeof e.alpha==="number"&&(e.type==="deviceorientationabsolute"||e.absolute))h=(360-e.alpha)%360;
  if(h==null)return;const so=(screen.orientation&&typeof screen.orientation.angle==="number")?screen.orientation.angle:(window.orientation||0);h=(h+so+360)%360;
  if(ME.heading==null||Math.abs(angDiff(ME.heading,h))>4){ME.heading=h;meDraw()}
}
function meDraw(){
  if(!gmap||!ME.pos)return;const ll=[ME.pos.lat,ME.pos.lng];
  if(!ME.marker){ME.marker=L.marker(ll,{icon:meIcon(),interactive:false,zIndexOffset:900}).addTo(gmap);ME.ring=L.circle(ll,{radius:ME.pos.acc||20,color:"#2F5DA8",weight:1,fillColor:"#2F5DA8",fillOpacity:.08,interactive:false}).addTo(gmap)}
  else{ME.marker.setLatLng(ll);ME.ring.setLatLng(ll);ME.ring.setRadius(ME.pos.acc||20)}
  const el=ME.marker.getElement();if(el){const cone=el.querySelector(".cone");if(cone){cone.hidden=ME.heading==null;cone.style.transform=`rotate(${Math.round(ME.heading||0)}deg)`}el.classList.toggle("stale",ME.last&&Date.now()-ME.last>20000)}
  if(ME.follow)gmap.panTo(ll,{animate:true,duration:.5});
}
function meStart(center){
  if(!gmap||!navigator.geolocation){toast("위치를 가져올 수 없어요.");return}
  ME.follow=center!==false;const b=$("#mapLoc");if(b){b.setAttribute("aria-pressed",String(ME.follow));b.textContent=ME.follow?"따라가는 중":"내 위치"}
  if(ME.follow&&ME.pos){
    if(Number.isFinite(ME.pos.acc)&&ME.pos.acc<=POSITION_MAP_FOLLOW_MAX_M){gmap.setView([ME.pos.lat,ME.pos.lng],Math.max(gmap.getZoom(),17));meDraw()}
    else{ME.follow=false;const btn=$("#mapLoc");if(btn){btn.setAttribute("aria-pressed","false");btn.textContent="내 위치"}toast("위치 추정 오차가 커서 지도를 이동하지 않았어요.")}
  }
  if(ME.watch==null){ME.watch=navigator.geolocation.watchPosition(p=>{const quality=positionQuality(p,POSITION_MAP_FOLLOW_MAX_M);const np={lat:p.coords.latitude,lng:p.coords.longitude,acc:quality.acc};const first=!ME.pos;
      if(typeof p.coords.heading==="number"&&!isNaN(p.coords.heading)&&p.coords.speed>1.2&&!ME.hOn)ME.heading=p.coords.heading;
      ME.pos=np;ME.last=Date.now();
      const coarse=!Number.isFinite(np.acc)||np.acc>POSITION_MAP_FOLLOW_MAX_M;
      if(coarse&&ME.follow){ME.follow=false;const btn=$("#mapLoc");if(btn){btn.setAttribute("aria-pressed","false");btn.textContent="내 위치"}}
      if(first&&ME.follow)gmap.setView([np.lat,np.lng],Math.max(gmap.getZoom(),17));
      meDraw();const hint=$("#mapNote");if(hint){if(coarse)hint.textContent=`현재 위치는 추정치(${quality.label})여서 지도 이동을 중단했어요. 시설 마커나 지도를 직접 확인해 주세요.`;else if(np.acc>30)hint.textContent=`위치 추정 오차 ±${np.acc}m · 실제 시설 위치와 비교하세요.`}
    },
    err=>{if(!ME.pos){toast(err&&err.code===1?"위치 권한이 없어요.":"위치를 아직 못 잡았어요.");if(err&&err.code===1)meStop()}else{ME.last=0;meDraw()}},{enableHighAccuracy:true,maximumAge:2000,timeout:15000})}
  if(!ME.hOn&&window.DeviceOrientationEvent){const on=()=>{ME.hOn=true;if("ondeviceorientationabsolute" in window)window.addEventListener("deviceorientationabsolute",meHeading);window.addEventListener("deviceorientation",meHeading)};
    if(typeof DeviceOrientationEvent.requestPermission==="function")DeviceOrientationEvent.requestPermission().then(r=>{if(r==="granted")on()}).catch(()=>{});else on()}
  if(gmap&&!gmap._meDrag){gmap._meDrag=true;gmap.on("dragstart",()=>{if(ME.follow){ME.follow=false;const b=$("#mapLoc");if(b){b.setAttribute("aria-pressed","false");b.textContent="내 위치"}}})}
}
function meStop(){if(ME.watch!=null)navigator.geolocation.clearWatch(ME.watch);ME.watch=null;if(ME.hOn){window.removeEventListener("deviceorientationabsolute",meHeading);window.removeEventListener("deviceorientation",meHeading);ME.hOn=false}ME.marker=null;ME.ring=null;ME.follow=false;ME.heading=null;ME.pos=null}
function mapLocate(){if(ME.follow&&ME.pos){ME.follow=false;const b=$("#mapLoc");if(b){b.setAttribute("aria-pressed","false");b.textContent="내 위치"}return}meStart(true)}

/* ---------- AR finder: lights around you, over the camera view ---------- */
const AR_FOV=62,AR_RANGES=[50,100,200,500];
let ar={on:false,stream:null,pos:null,acc:null,heading:null,raw:null,offset:0,pitch:90,watch:null,lastDraw:0,range:200,onlyOpen:false,kind:"전체",courseDiff:null,lastEvt:0,target:null,compassOk:null,gpsHeading:null,arrived:false};
function stopMediaStream(stream){if(stream)stream.getTracks().forEach(t=>t.stop())}
const toRad=d=>d*Math.PI/180;
function distM(a,b){const R=6371000,dLat=toRad(b.lat-a.lat),dLng=toRad(b.lng-a.lng),s=Math.sin(dLat/2)**2+Math.cos(toRad(a.lat))*Math.cos(toRad(b.lat))*Math.sin(dLng/2)**2;return 2*R*Math.asin(Math.sqrt(s))}
function bearing(a,b){const y=Math.sin(toRad(b.lng-a.lng))*Math.cos(toRad(b.lat)),x=Math.cos(toRad(a.lat))*Math.sin(toRad(b.lat))-Math.sin(toRad(a.lat))*Math.cos(toRad(b.lat))*Math.cos(toRad(b.lng-a.lng));return (Math.atan2(y,x)*180/Math.PI+360)%360}
const angDiff=(a,b)=>((b-a+540)%360)-180;
const DIR8=["북","북동","동","남동","남","남서","서","북서"];
const dirName=b=>DIR8[Math.round(b/45)%8];
/* ---------- vehicle patrol: GPS proximity is passage only. Only explicit marks are observations.
   The district selector scopes progress, while faults outside it remain visible. Passenger operation only. ---------- */
let PT_LAST={};const PT_COVER={data:null,loading:false,error:""};
function ptIndex(){PT_LAST={};for(const p of (PT_COVER.data||S.patrols)){const at=p.end||p.start;for(const id of p.passed||[])if(!PT_LAST[id]||PT_LAST[id].at<at)PT_LAST[id]={at};for(const m of p.marks||[])if(!PT_LAST[m.id]||PT_LAST[m.id].at<=at)PT_LAST[m.id]={at,mark:m.result}}}
async function loadPatrolCoverage(){
  if(!db||PT_COVER.loading)return;PT_COVER.loading=true;PT_COVER.pending=false;const revision=PT_COVER.revision||0;
  try{const rows=await listAllRecords("patrols",{where:[["start",">=",Date.now()-PT_DAYS*86400000]],orderBy:[["start","desc"]]});if(revision===(PT_COVER.revision||0)){PT_COVER.data=rows;PT_COVER.error="";ptIndex()}else PT_COVER.pending=true}catch(e){PT_COVER.error="기간 전체 순찰 기록을 불러오지 못했어요.";PT_COVER.data=null}
  PT_COVER.loading=false;render();if(PT_COVER.pending)setTimeout(loadPatrolCoverage,0);
}
const pt={on:false,watch:null,track:[],passed:new Map(),marks:[],spots:[],start:0,dist:0,pos:null,heading:null,speed:0,last:null,voice:false,wake:null,sel:null,ahead:[],paused:false,spoken:new Set(),key:"",dong:"전체",total:0,rec:null,listen:false,acc:null,showChecked:false,historyFilter:"all",historyLimit:10};
const PT_DAYS=30; // a light counts as "patrolled" if a car passed it within this many days
function ptHide(){const f=$("#ptFull");if(f&&!f.hidden){f.hidden=true;f.innerHTML="";if(!$("#sheet").classList.contains("open"))document.body.style.overflow=""}if(pt.hist){pt.hist=false;try{history.back()}catch(e){}}}
function ptReset(){ptHide();if(pt.watch!=null)navigator.geolocation.clearWatch(pt.watch);pt.watch=null;pt.on=false;ptListen(false);ptStopCam();pt.cam=null;pt.view="none";if(pt.map){try{pt.map.remove()}catch(e){}pt.map=null}pt.mapOn=false;ptWakeRelease();pt.track=[];pt.passed=new Map();pt.marks=[];pt.spots=[];pt.dist=0;pt.pos=null;pt.heading=null;pt.last=null;pt.sel=null;pt.ahead=[];pt.paused=false;pt.spoken=new Set();pt.key="";pt.total=0;pt.acc=null;pt.fixReady=false;pt.showChecked=false;pt.historyFilter="all";pt.historyLimit=10;pt.undo=[];pt.savedPart=null;pt.targets=[];pt.planId=""}
function ptWatch(){if(pt.watch!=null)navigator.geolocation.clearWatch(pt.watch);const run=pt.watchRun=(pt.watchRun||0)+1,current=()=>pt.on&&pt.watchRun===run;pt.watch=navigator.geolocation.watchPosition(p=>{if(current())ptPos(p)},()=>{if(!current())return;const a=$("#ptAhead");if(a)a.innerHTML=`<div class="empty" role="status">위치를 받지 못했어요. 위치 권한과 실외 수신 상태를 확인하세요.</div>`},{enableHighAccuracy:true,maximumAge:0,timeout:20000})}
async function ptWakeAcquire(){
  if(!pt.on||document.visibilityState!=="visible"||!navigator.wakeLock||pt.wakePending||(pt.wake&&!pt.wake.released))return;
  const run=pt.wakeRun||0;pt.wakePending=true;
  try{
    const wake=await navigator.wakeLock.request("screen");
    if(!pt.on||document.visibilityState!=="visible"||(pt.wakeRun||0)!==run){await wake.release();return}
    pt.wake=wake;wake.addEventListener("release",()=>{if(pt.wake===wake)pt.wake=null});
  }catch(e){}finally{if((pt.wakeRun||0)===run)pt.wakePending=false}
}
function ptWakeRelease(){pt.wakeRun=(pt.wakeRun||0)+1;pt.wakePending=false;const wake=pt.wake;pt.wake=null;if(wake)try{Promise.resolve(wake.release()).catch(()=>{})}catch(e){}}
document.addEventListener("visibilitychange",()=>{if(!pt.on)return;if(document.visibilityState==="visible"){ptWatch();ptWakeAcquire();if(pt.listen)ptListen(true)}else ptWakeRelease()});
/* voice commands (Chrome/Android; Safari partial): 꺼짐·고장 / 깜빡·어두 / 켜져·정상 / 취소 / 여기 */
function ptListen(on){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(pt.rec){try{pt.rec.onend=null;pt.rec.stop()}catch(e){}pt.rec=null}
  pt.listen=!!on&&!!SR;const b=$("#ptListen");if(b)b.setAttribute("aria-pressed",pt.listen);
  if(!on)return;if(!SR){toast("이 브라우저는 음성 명령을 지원하지 않아요. (안드로이드 Chrome에서 돼요)");return}
  const r=new SR();r.lang="ko-KR";r.continuous=true;r.interimResults=false;r.maxAlternatives=1;
  r.onresult=ev=>{if(pt.rec!==r||!pt.listen||!pt.on)return;const t=(ev.results[ev.results.length-1][0].transcript||"").trim();if(!t)return;const intent=DongguField.voiceIntent(t);
    const heard=$("#ptHeard");if(heard)heard.textContent=`“${t}” · ${intent==="spot"?"등 없는 어두운 지점":intent==="undo"?"취소":intent||"명령을 확인하지 못했어요"}`;
    if(intent==="undo")ptUndoLast()
    else if(intent==="spot")ptSpot();
    else if(intent)ptMark(intent)};
  r.onerror=e=>{if(pt.rec!==r||!pt.listen||!pt.on)return;const why={"not-allowed":"마이크 권한이 없어요.","service-not-allowed":"이 브라우저에서는 음성 명령을 쓸 수 없어요.","audio-capture":"이 기기에 마이크가 없어요.","network":"음성 인식에 인터넷 연결이 필요해요."}[e.error];if(why){toast(why);ptListen(false)}}; // stop instead of restarting silently forever
  r.onend=()=>{if(pt.rec===r&&pt.listen&&pt.on)try{r.start()}catch(e){}};
  try{r.start();pt.rec=r;toast("음성 명령: 꺼짐 · 깜빡임 · 켜져있음 · 취소 · 여기")}catch(e){pt.listen=false}
}
function ptCoverage(dong){
  const cut=Date.now()-PT_DAYS*86400000;const ls=S.lights.filter(l=>ptEligible(l)&&inDong(l,dong));
  const cov=ls.filter(l=>PT_LAST[l.id]&&PT_LAST[l.id].at>cut).length;return{n:ls.length,cov,pct:ls.length?Math.round(cov/ls.length*100):0};
}
function ptEligible(l){return !!l&&!l.removed&&!l.posApprox&&Number.isFinite(l.lat)&&Number.isFinite(l.lng)}
function ptPlanTargets(plan){
  return (plan?.stops||[]).filter(s=>{const l=byId(s.id);return !s.visited&&ptEligible(l)&&(Number(l.lastInspected)||0)<(Number(plan.createdAt)||1)}).map(s=>{const l=byId(s.id);return{id:l.id,code:l.code,dong:l.dong||"",lat:l.lat,lng:l.lng}});
}
function ptMissingTargets(source=pt){
  const confirmed=new Set((source.marks||[]).map(m=>m.id));return(source.targets||[]).filter(t=>!confirmed.has(t.id));
}
function ptCaptureOwner(){return{actor:S.me,database:db,firebase:FB,offline:DGOffline,namespace:DGOffline.namespace}}
function ptOwnsContext(owner){return !!owner&&S.me===owner.actor&&db===owner.database&&FB===owner.firebase&&DGOffline===owner.offline&&owner.offline.ready&&owner.offline.namespace===owner.namespace}
async function ptLaunchPlan(){
  if(!need("inspect"))return;
  const owner=ptCaptureOwner(),g=navGen(),sessionId=pt.sessionId,plan=window.DGOperations?.state.plan,targets=DGData.clone(ptPlanTargets(plan)),planId=String(plan?.createdAt||"");
  const current=()=>ptOwnsContext(owner)&&navAlive(g)&&pt.sessionId===sessionId&&window.DGOperations?.state.plan===plan;
  if(!current())return;
  if(!targets.length)return toast("방문 계획에 순찰할 시설이 없어요. 미점검·방문 계획에서 대상을 먼저 골라 주세요.");
  if(!await patrolHere()||!current())return;
  if(!await patrolStartOk(owner)||!current())return;closeSheet(true);if(!ptOwnsContext(owner))return;openPatrol("전체",{targets,planId});
  const launched=pt.sessionId,integration=DGIntegration;
  try{await integration.persistPatrol()}catch(e){if(ptOwnsContext(owner)&&pt.sessionId===launched&&DGIntegration===integration)toast(e.message)}
}
async function ptCarryTargets(){
  if(!DGOffline.ready)return toast("기기 저장소를 준비하는 중이에요.");
  const owner=ptCaptureOwner(),g=navGen(),sessionId=pt.sessionId,targets=DGData.clone(ptMissingTargets()),planId=pt.planId||"",current=()=>ptOwnsContext(owner)&&navAlive(g)&&pt.sessionId===sessionId;
  if(!current())return;if(!targets.length)return toast("이월할 미확인 대상이 없어요.");
  const existing=await owner.offline.get("patrolTargets","next");if(!current())return;
  const merged=[...new Map([...(existing?.targets||[]),...targets].map(t=>[t.id,t])).values()];
  await owner.offline.put("patrolTargets","next",{targets:merged,planId,at:Date.now()});if(!current())return;
  toast("미확인 "+targets.length+"곳을 다음 순찰 대상으로 보관했어요. 현장 점검의 ‘이월 순찰 대상 불러오기’에서 시작해요.");
}
async function ptLaunchCarryover(){
  if(!need("inspect"))return;
  const owner=ptCaptureOwner(),g=navGen(),sessionId=pt.sessionId,current=()=>ptOwnsContext(owner)&&navAlive(g)&&pt.sessionId===sessionId;
  if(!current()||!await patrolHere()||!current())return;
  const saved=await owner.offline.get("patrolTargets","next");if(!current())return;
  if(!saved?.targets?.length)return toast("보관된 이월 순찰 대상이 없어요.");
  const targets=DGData.clone(saved.targets),planId=saved.planId||"";
  if(!await patrolStartOk(owner)||!current())return;
  closeSheet(true);if(!ptOwnsContext(owner))return;openPatrol("전체",{targets,planId});
  const launched=pt.sessionId,nextGen=navGen(),integration=DGIntegration,active=()=>ptOwnsContext(owner)&&pt.sessionId===launched&&navAlive(nextGen)&&DGIntegration===integration;
  try{await integration.persistPatrol();if(!active())return;await owner.offline.remove("patrolTargets","next");if(!active())return}catch(e){if(active())toast("이월 대상을 지우지 않았어요. 순찰 초안 저장 상태를 확인해 주세요.")}
}
function ptSay(t){if(!pt.voice||!window.speechSynthesis)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang="ko-KR";u.rate=1.05;speechSynthesis.speak(u)}catch(e){}}
function openPatrol(dong,options={}){
  ptReset();pt.end=null;pt.sessionId=DGData.newId("patrol-session");pt.on=true;pt.start=Date.now();pt.dong=dong||(myDongs().length===1?"a:"+myDongs()[0]:S.dong)||"전체";pt.total=S.lights.filter(l=>ptEligible(l)&&inDong(l,pt.dong)).length;
  pt.targets=DGData.clone(options.targets||[]);pt.planId=options.planId||"";
  const full=$("#ptFull");full.hidden=false;document.body.style.overflow="hidden";
  full.innerHTML=`<div class="top"><b>야간 순찰</b><select id="ptDong" aria-label="진행률 기준 동" title="진행률 기준 동 · 밖의 관찰도 기록">${dongOptions(pt.dong)}</select><div class="bar"><i id="ptBar" style="width:0%"></i></div><span id="ptPct" class="muted" style="color:#A9B6CC;font-size:12px">0%</span><button type="button" class="tb" id="ptPause" aria-pressed="false">일시정지</button><button class="x" id="ptEnd" aria-label="순찰 끝내기" title="순찰 끝내기">끝</button></div>
    <div class="pthud"><span><b id="ptSpd">–</b> km/h</span><span id="ptRoad"></span><span id="ptAcc"></span><span>GPS 통과 <b id="ptN">0</b></span><span>직접 관찰 <b id="ptM">0</b></span></div>
    <p style="color:#A9B6CC;font-size:12px;margin:0;padding:2px 12px 6px">선택한 동은 정확 좌표 시설의 진행률 기준이에요. 추정 좌표는 별도 정비 대상이에요. 기준 동 밖의 고장도 표시돼요. GPS 통과는 점등 확인이 아니에요.</p>
    ${pt.targets.length?`<div class="pttargets" id="ptTargets" role="status" style="color:#FFCE67;padding:8px 12px">오늘 목표 ${pt.targets.length}곳 · 직접 관찰 0곳</div>`:""}
    <div class="body">
      <div class="view" id="ptView" hidden>
        <div class="arwrap ptcam" id="ptCamWrap" hidden><video id="ptCam" playsinline muted></video><div class="fallback">카메라를 쓸 수 없어요.</div><div id="ptLayer"></div><div class="arhud"><span id="ptCamHead">진행 방향 기준</span></div></div>
        <div class="gmap ptmap" id="ptMapBox" hidden><div class="ptrot" id="ptMapRot"></div><button class="btn sm locbtn" id="ptMapFollow" aria-pressed="true">따라가기</button><button class="btn sm ptnorth" id="ptMapHeadUp" aria-pressed="true" title="진행 방향을 위로 / 북쪽을 위로"><i>⬆</i> 진행 방향</button></div>
      </div>
      <div class="side">
        <div class="ptqueuebar"><b id="ptQueueLabel">앞쪽 미점검</b><button type="button" id="ptShowChecked" data-ptshowchecked="1" aria-pressed="false">표시한 등 보기</button></div>
        <div class="ptahead" id="ptAhead"><div class="muted" style="color:#A9B6CC;padding:8px 0">GPS를 기다리는 중… 차가 움직이면 진행 방향 앞의 등이 번호 순으로 떠요.</div></div>
        <div class="ptbtns"><button class="bad" data-ptmark="고장">꺼짐<small>고장</small></button><button class="warn" data-ptmark="점검필요">어둡거나 깜빡임<small>점검필요</small></button><button class="ok" data-ptmark="정상" id="ptOkBtn">켜져 있음<small>직접 점등 확인</small></button><button class="spot" data-ptspot="1">여기 어두움<small>등 없는 지점</small></button></div>
        <details class="pthistory" id="ptHistory"><summary><span id="ptHistoryTitle">기록 0건</span><small id="ptHistoryLatest">점검한 내용은 이곳에서 확인할 수 있어요</small><span class="ptchevron" aria-hidden="true">⌄</span></summary>
          <div class="ptlogfilters" role="group" aria-label="순찰 점검 기록 필터"><button type="button" data-ptlogfilter="all" aria-pressed="true">전체</button><button type="button" data-ptlogfilter="issues" aria-pressed="false">확인 필요</button><button type="button" data-ptlogfilter="normal" aria-pressed="false">정상</button></div>
          <div class="ptlog" id="ptLog"></div></details><div class="muted" id="ptHeard" role="status" aria-live="polite" style="color:#8A98B3;font-size:12px;min-height:14px;padding:0 12px"></div>
      </div>
    </div>
    <div class="bottom"><div class="seg ptview"><button type="button" data-ptview="none" aria-pressed="true">목록</button><button type="button" data-ptview="cam" aria-pressed="false">카메라</button><button type="button" data-ptview="map" aria-pressed="false">지도</button></div><button class="tb" id="ptUndo">취소</button><button class="tb" id="ptVoice" aria-pressed="false">안내</button><button class="tb" id="ptListen" aria-pressed="false">음성</button></div>`;
  try{if(PT_REUSE_ENTRY){PT_REUSE_ENTRY=false;history.replaceState({pt:1},"")}else history.pushState({pt:1},"");pt.hist=true}catch(e){}
  $("#ptHistory")?.addEventListener("toggle",()=>{if(pt.on)ptDraw(true)});
  if(!pt.resizeBound){pt.resizeBound=true;window.addEventListener("resize",()=>{if(pt.on&&$("#ptHistory")?.open)ptDraw(true)})}
  ptDraw(true);
  toast("운전자는 조작하지 마세요. 동승자가 보면서 꺼진 등을 누르세요.");
  if(!navigator.geolocation){$("#ptAhead").innerHTML=`<div class="empty">이 기기는 위치를 쓸 수 없어요.</div>`;return}
  ptWatch();
  ptWakeAcquire();
}
function ptPos(p){
  if(!pt.on)return;
  const received=Date.now(),np={lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy,at:Number.isFinite(p.timestamp)?p.timestamp:received};
  pt.acc=np.acc;const ac=$("#ptAcc");if(ac){ac.textContent=`GPS ±${Math.round(np.acc)}m${np.acc>25?" · 자동 통과 집계 보류":""}`;ac.style.color=np.acc>25?"#FFB347":"#A9B6CC"}
  pt.fixReady=Number.isFinite(np.lat)&&Math.abs(np.lat)<=90&&Number.isFinite(np.lng)&&Math.abs(np.lng)<=180&&Number.isFinite(np.acc)&&np.acc>=0&&np.acc<=60&&received-np.at<=20000&&np.at<=received+5000;
  if(!pt.fixReady){pt.last=null;return}
  pt.pos=np;
  if(pt.last){const d=distM(pt.last,np);const dt=(np.at-pt.last.at)/1000;
    if(d<4&&dt<3)return;
    const v=typeof p.coords.speed==="number"&&p.coords.speed>=0?p.coords.speed:(dt>0?d/dt:0);pt.speed=v;
    if(typeof p.coords.heading==="number"&&!isNaN(p.coords.heading)&&v>1.5)pt.heading=p.coords.heading;else if(d>=8)pt.heading=bearing(pt.last,np);
    if(!pt.paused){pt.dist+=d;pt.track.push([+np.lat.toFixed(6),+np.lng.toFixed(6)])}
  }else pt.track.push([+np.lat.toFixed(6),+np.lng.toFixed(6)]);
  pt.last=np;pt.pos=np;
  if(pt.paused){ptDraw();return}
  // passed = came within 25 m of the car
  const G=lightGrid();const me=G.toXY(np);
  if(np.acc<=25)for(const {it,d} of G.near(me.x,me.y,25)){if(it.l.removed)continue;const cur=pt.passed.get(it.l.id);if(!cur||d<cur.d)pt.passed.set(it.l.id,{d:Math.round(d),at:np.at,acc:Math.round(np.acc)})}
  // ahead = within 140 m and in front of the car
  const h=pt.heading;const hx=h==null?0:Math.sin(h*Math.PI/180),hy=h==null?0:Math.cos(h*Math.PI/180);
  const list=[],cam=[];for(const {it,d} of G.near(me.x,me.y,140)){if(it.l.removed)continue;const dx=it.x-me.x,dy=it.y-me.y;const fwd=h==null?d:dx*hx+dy*hy,lat=h==null?0:dx*hy-dy*hx;const b=(Math.atan2(dx,dy)*180/Math.PI+360)%360;
    if(h!=null&&fwd>-5&&Math.abs(angDiff(h,b))<=AR_FOV/2+8)cam.push({l:it.l,d:Math.round(d),b});
    if(fwd<-12||d>140||Math.abs(lat)>30)continue;list.push({l:it.l,d:Math.round(d),fwd:Math.round(fwd),b,side:h==null?"":lat<-3?"왼쪽":lat>3?"오른쪽":"정면"})}
  pt.cam=cam.sort((x,y)=>x.d-y.d).slice(0,9);
  list.sort((a,b)=>a.fwd-b.fwd);pt.ahead=list.slice(0,4);
  if(pt.sel&&!pt.ahead.some(a=>a.l.id===pt.sel))pt.sel=null;
  const f=pt.ahead[0];if(f&&f.l.status!=="정상"&&!pt.spoken.has(f.l.id)){pt.spoken.add(f.l.id);ptSay(`${f.l.code}, ${f.side} ${f.d}미터, ${f.l.status} 상태`)}
  ptDraw();
}
function ptDraw(force){
  if(!$("#ptAhead"))return;
  pt.total=S.lights.filter(l=>ptEligible(l)&&inDong(l,pt.dong)).length;
  const targets=$("#ptTargets");if(targets)targets.textContent=`오늘 목표 ${(pt.targets||[]).length}곳 · 직접 관찰 ${(pt.targets||[]).length-ptMissingTargets().length}곳 · 미확인 ${ptMissingTargets().length}곳`;
  $("#ptSpd").textContent=Math.round(pt.speed*3.6);$("#ptN").textContent=pt.passed.size;$("#ptM").textContent=pt.marks.length+pt.spots.length;
  const inD=[...pt.passed.keys()].filter(id=>{const l=byId(id);return ptEligible(l)&&inDong(l,pt.dong)}).length;const pct=pt.total?Math.min(100,Math.round(inD/pt.total*100)):0;$("#ptBar").style.width=pct+"%";$("#ptPct").textContent=`${pct}% (${inD}/${pt.total})`;
  if(pt.camOn)ptCamDraw();if(pt.mapOn)ptMapDraw();
  const okb=$("#ptOkBtn");if(okb){const f=pt.sel?byId(pt.sel):DGPatrolHistory.unmarkedTarget(pt.ahead,pt.marks);okb.disabled=!f}
  if(ROADS&&pt.pos&&(!pt.roadAt||Date.now()-pt.roadAt>4000)){pt.roadAt=Date.now();$("#ptRoad").textContent=nearestRoadName(pt.pos)||""}
  const key=pt.ahead.map(a=>a.l.id+":"+a.d+":"+a.side).join("|")+"#"+pt.sel+"#"+pt.marks.length+"#"+pt.spots.length+"#"+pt.showChecked+"#"+pt.historyFilter+"#"+pt.historyLimit;
  if(!force&&key===pt.key)return;pt.key=key;
  const marked=new Map(pt.marks.map(m=>[m.id,m.result]));
  const visibleAhead=DGPatrolHistory.candidates(pt.ahead,pt.marks,pt.showChecked);
  const pendingCount=DGPatrolHistory.candidates(pt.ahead,pt.marks,false).length;
  const queueLabel=$("#ptQueueLabel");if(queueLabel)queueLabel.textContent="앞쪽 미점검 "+pendingCount+"개";
  const showCheckedBtn=$("#ptShowChecked");if(showCheckedBtn){showCheckedBtn.textContent=pt.showChecked?"표시한 등 숨기기":"표시한 등 보기";showCheckedBtn.setAttribute("aria-pressed",String(pt.showChecked))}
  $("#ptAhead").innerHTML=visibleAhead.length?visibleAhead.map((a,i)=>`<button class="ptcard st-${esc(a.l.status)} ${(pt.sel?pt.sel===a.l.id:i===0)?"first":""}" data-ptsel="${esc(a.l.id)}"><span class="ptnum ${(pt.sel?pt.sel===a.l.id:i===0)?"sel":""}">${i+1}</span><span class="ptarrow" style="transform:rotate(${pt.heading==null?0:Math.round(angDiff(pt.heading,a.b))}deg)" aria-hidden="true">⬆</span>${repThumb(a.l)?`<img class="rthumb" src="${esc(repThumb(a.l))}" alt="대표 사진" data-repconf="${esc(a.l.id)}" data-ctx="patrol">`:""}${kindBadge(a.l.kind)}<span><b>${esc(a.l.code)}</b><br><span class="side">${a.side}${inDong(a.l,pt.dong)?"":" · 기준 동 밖"}${a.l.status!=="정상"?` · ${esc(a.l.status)}`:""}${marked.has(a.l.id)?` · <b style="color:#FFB347">${esc(marked.get(a.l.id))} 표시됨</b>`:""}</span></span><span class="d">${a.fwd<0?"지남":a.d+"m"}</span></button>`).join(""):`<div class="muted" style="color:#A9B6CC">${pt.pos?(pt.ahead.length&&!pt.showChecked?"앞쪽의 등은 모두 표시했어요. 필요하면 ‘표시한 등 보기’를 눌러 확인하세요.":"앞쪽 140m 안에 등록된 등이 없어요."):"GPS를 기다리는 중…"}</div>`;
  DGPatrolHistory.updatePanel(pt,esc,fmtT);
}
function nearestRoadName(pos){
  const G=lightGrid();const me=G.toXY(pos);let best=35,name="";
  for(const w of ROADS.ways){if(!w.name)continue;const p0=w.pts[0],p1=w.pts[w.pts.length-1];if(Math.abs(p0[0]-pos.lat)>0.004&&Math.abs(p1[0]-pos.lat)>0.004)continue;
    let prev=null;for(const [lat,lng] of w.pts){const q=G.toXY({lat,lng});if(prev){const vx=q.x-prev.x,vy=q.y-prev.y,L2=vx*vx+vy*vy||1;let t=((me.x-prev.x)*vx+(me.y-prev.y)*vy)/L2;t=Math.max(0,Math.min(1,t));const d=Math.hypot(prev.x+vx*t-me.x,prev.y+vy*t-me.y);if(d<best){best=d;name=w.name}}prev=q}}
  return name;
}
function ptMark(result){
  if(!pt.on)return;
  let tgt=pt.sel?byId(pt.sel):(pt.ahead.find(a=>!pt.marks.some(m=>m.id===a.l.id))?.l||null);
  if(!tgt){let b=null,bd=60;for(const [id,v] of pt.passed)if(Date.now()-v.at<8000&&v.d<bd&&!pt.marks.some(m=>m.id===id)){bd=v.d;b=id}tgt=b&&byId(b)}
  if(!tgt){toast("표시할 등이 없어요. 등이 앞에 뜰 때 눌러 주세요.");return}
  const prevMark=pt.marks.find(m=>m.id===tgt.id)||null,mark={id:tgt.id,code:tgt.code,result,at:Date.now(),pos:pt.pos?[pt.pos.lat,pt.pos.lng]:null};pt.marks=pt.marks.filter(m=>m.id!==tgt.id);pt.marks.push(mark);(pt.undo||(pt.undo=[])).push({type:"mark",item:mark,prev:prevMark});
  pt.sel=null;if(navigator.vibrate)navigator.vibrate(result==="고장"?[60,40,60]:60);const scope=inDong(tgt,pt.dong)?"":" · 기준 동 밖";ptSay(`${tgt.code} ${result}${scope}`);toast(`${tgt.code} → 직접 확인 ${result}${scope}`);ptDraw(true);
}
function ptView(v){
  pt.view=v;document.querySelectorAll("[data-ptview]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.ptview===v));
  const vw=$("#ptView");if(vw)vw.hidden=v==="none";
  ptCam(v==="cam");ptMap(v==="map");
}
function ptMap(on){
  const box=$("#ptMapBox"),b=$("#ptMapBtn");if(!box)return;
  if(pt.map){try{pt.map.remove()}catch(e){}pt.map=null}
  pt.mapOn=!!on;if(b)b.setAttribute("aria-pressed",pt.mapOn);box.hidden=!pt.mapOn;
  if(!pt.mapOn)return;
  if(!window.L){box.insertAdjacentHTML("beforeend",`<div class="empty">지도 라이브러리를 불러오지 못했어요.</div>`);return}
  const ll=pt.pos?[pt.pos.lat,pt.pos.lng]:(S.pos?[S.pos.lat,S.pos.lng]:[35.146,126.923]);
  let rot=$("#ptMapRot");if(!rot){rot=document.createElement("div");rot.className="ptrot";rot.id="ptMapRot";box.prepend(rot)}rot.innerHTML="";rot.style.transform="";pt.mapRotAcc=0;delete rot.dataset.side;
  pt.map=L.map(rot,{zoomControl:false,attributionControl:true,tap:true,preferCanvas:true}).setView(ll,17);
  DongguPWA.tileLayer(L).addTo(pt.map);
  pt.mapFollow=true;$("#ptMapFollow").setAttribute("aria-pressed","true");
  pt.map.on("dragstart",()=>{pt.mapFollow=false;$("#ptMapFollow").setAttribute("aria-pressed","false");ptMapRotate(0)});
  if(pt.headUp==null){try{pt.headUp=localStorage.getItem("dg_ptHeadUp")!=="0"}catch(e){pt.headUp=true}}ptMapHeadLabel();
  pt.mapTrack=L.polyline(pt.track.slice(-600),{color:"#2F5DA8",weight:4,opacity:.7}).addTo(pt.map);drawGu(pt.map);
  pt.mapLights=L.layerGroup().addTo(pt.map);pt.mapMarks=L.layerGroup().addTo(pt.map);
  pt.mapMe=L.marker(ll,{icon:L.divIcon({className:"ptme",html:'<div class="car"></div>',iconSize:[22,26],iconAnchor:[11,17]}),interactive:false,zIndexOffset:1000}).addTo(pt.map);
  pt.mapCenter=null;pt.mapKey="";
  setTimeout(()=>pt.map&&pt.map.invalidateSize(),250);ptMapDraw(true);
}
function ptMapRotate(deg){
  const rot=$("#ptMapRot");pt.mapRot=deg||0;if(!rot)return;
  /* Turn the short way: heading 359° → 1° is a 2° turn, not a 358° spin. The angle accumulates past ±360 so the CSS
     transition never takes the long way round. */
  const want=((Math.round(deg||0)%360)+360)%360,prev=pt.mapRotAcc||0,cur=((prev%360)+360)%360;let d=want-cur;if(d>180)d-=360;if(d<-180)d+=360;
  const acc=prev+d;pt.mapRotAcc=acc;
  // The turning plate is a square as wide as the box's diagonal, so any angle still covers a landscape box.
  const box=rot.parentElement,w=box.clientWidth,h=box.clientHeight,side=Math.ceil(Math.hypot(w,h));
  if(w&&h&&rot.dataset.side!==side+"x"+w+"x"+h){rot.dataset.side=side+"x"+w+"x"+h;Object.assign(rot.style,{width:side+"px",height:side+"px",left:Math.round((w-side)/2)+"px",top:Math.round((h-side)/2)+"px"});if(pt.map)setTimeout(()=>pt.map&&pt.map.invalidateSize({pan:false}),0)}
  rot.style.transform=acc?`rotate(${acc}deg)`:"";box.style.setProperty("--ptrot",acc+"deg"); // number badges counter-rotate through this variable, no redraw needed
  const n=$("#ptMapHeadUp i");if(n)n.style.transform=`rotate(${acc}deg)`; // the little arrow always shows where north went
}
function ptMapHeadLabel(){const b=$("#ptMapHeadUp");if(!b)return;b.setAttribute("aria-pressed",String(!!pt.headUp));b.lastChild.textContent=pt.headUp?" 진행 방향":" 북쪽 위"}
function ptMapDraw(force){
  if(!pt.mapOn||!pt.map||!pt.pos)return;
  const ll=[pt.pos.lat,pt.pos.lng];
  pt.mapMe.setLatLng(ll);
  // heading-up while following: the map turns so the road ahead points up and the car points up; otherwise north-up with a turning car
  const rotDeg=pt.mapFollow&&pt.headUp&&pt.heading!=null?-pt.heading:0;ptMapRotate(rotDeg);
  const car=pt.mapMe.getElement()&&pt.mapMe.getElement().querySelector(".car");if(car)car.style.transform=`rotate(${pt.heading==null?0:Math.round(pt.mapFollow&&pt.headUp?-pt.mapRotAcc:pt.heading)}deg)`;
  if(pt.mapFollow){ // keep the car about 70% down the visible box so the road ahead gets most of the space, whatever the box height
    const h=pt.heading;const box=$("#ptMapBox");const off=h==null?0:Math.max(30,Math.min(160,(box?box.clientHeight:300)*0.2));
    const z=pt.map.getZoom();const px=pt.map.project(ll,z);const ahead=h==null?ll:pt.map.unproject(px.add([off*Math.sin(h*Math.PI/180),-off*Math.cos(h*Math.PI/180)]),z);
    pt.map.panTo(ahead,{animate:true,duration:.4})}
  if(pt.track.length>1)pt.mapTrack.setLatLngs(pt.track.slice(-600));
  // nearby lights: refreshed when the car has moved 80 m from the last refresh
  if(force||!pt.mapCenter||distM(pt.mapCenter,pt.pos)>80){pt.mapCenter={lat:pt.pos.lat,lng:pt.pos.lng};pt.mapLights.clearLayers();const G=lightGrid();const me=G.toXY(pt.pos);
    for(const {it} of G.near(me.x,me.y,320)){const l=it.l;if(l.removed)continue;const m=L.circleMarker([l.lat,l.lng],{radius:l.status==="정상"?5:7,color:KIND_COL[l.kind]||"#fff",weight:2,fillColor:STAT_COL[l.status]||"#888",fillOpacity:.95});m.bindTooltip(esc(l.code));m.addTo(pt.mapLights)}}
  const key=[...pt.passed.keys()].length+"|"+pt.marks.map(m=>m.id+m.result).join(",")+"|"+pt.spots.length+"|"+(pt.sel||"")+"|"+pt.ahead.map(a=>a.l.id).join(",")+"|"+pt.showChecked;
  if(force||key!==pt.mapKey){pt.mapKey=key;pt.mapMarks.clearLayers();
    const marked=new Map(pt.marks.map(m=>[m.id,m.result]));
    for(const id of pt.passed.keys()){if(marked.has(id))continue;const l=byId(id);if(l&&typeof l.lat==="number")L.circleMarker([l.lat,l.lng],{radius:3,color:"#2E8B57",weight:2,fillColor:"#2E8B57",fillOpacity:1,interactive:false}).addTo(pt.mapMarks)}
    for(const m of pt.marks){const l=byId(m.id);if(l&&typeof l.lat==="number")L.circleMarker([l.lat,l.lng],{radius:9,color:"#fff",weight:2,fillColor:m.result==="고장"?"#C2372B":m.result==="정상"?"#2E8B57":"#E89A0C",fillOpacity:1,interactive:false}).addTo(pt.mapMarks)}
    for(const sp of pt.spots)L.circleMarker([sp.lat,sp.lng],{radius:8,color:"#fff",weight:2,fillColor:"#5B4B9E",fillOpacity:1,interactive:false}).addTo(pt.mapMarks);
    // the same numbers as the card list: checked lamps leave the queue (unless "표시한 등 보기") and keep only their result circle
    const queue=DGPatrolHistory.candidates(pt.ahead,pt.marks,pt.showChecked);const fid=pt.sel||(queue[0]&&queue[0].l.id);
    queue.forEach((a,i)=>{const l=a.l;if(typeof l.lat!=="number")return;const m=L.marker([l.lat,l.lng],{icon:L.divIcon({className:"ptmapnum "+(fid===l.id?"sel":""),html:`<div>${i+1}</div>`,iconSize:[26,26],iconAnchor:[13,13]}),zIndexOffset:fid===l.id?900:500}); /* the selected number stays on top of neighbours */ m.on("click",()=>{pt.sel=pt.sel===l.id?null:l.id;ptDraw(true)});m.addTo(pt.mapMarks)});
  }
}
function ptStopCam(){pt.camRun=(pt.camRun||0)+1;stopMediaStream(pt.stream);pt.stream=null;pt.camOn=false;const v=$("#ptCam");if(v)v.srcObject=null}
async function ptCam(on){
  ptStopCam();
  const wrap=$("#ptCamWrap"),v=$("#ptCam"),b=$("#ptCamBtn");if(!wrap)return;
  pt.camOn=!!on&&pt.on&&!!v;if(b)b.setAttribute("aria-pressed",pt.camOn);wrap.hidden=!pt.camOn;pt.camKeys=null;
  if(!pt.camOn)return;
  const run=pt.camRun,current=()=>pt.on&&pt.camOn&&pt.camRun===run&&$("#ptCam")===v;
  let stream;
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
    if(!current()){stopMediaStream(stream);return}pt.stream=stream;v.srcObject=stream;await v.play();
    if(!current()){stopMediaStream(stream);return}wrap.classList.remove("nocam");
  }catch(e){stopMediaStream(stream);if(!current())return;if(pt.stream===stream)pt.stream=null;v.srcObject=null;wrap.classList.add("nocam")}
  ptCamDraw();
}
function ptCamDraw(){
  const layer=$("#ptLayer");if(!layer||!pt.camOn)return;
  const H=pt.heading;
  if(H==null||!pt.cam){layer.innerHTML=`<div class="aredge" style="left:50%;transform:translateX(-50%)">${pt.pos?"차가 움직이면 진행 방향을 잡아요":"위치를 기다리는 중"}</div>`;pt.camKeys=null;return}
  const want=new Map();const placed=[];let left=[],right=[];
  pt.ahead.forEach((a,i)=>{const {l,d,b}=a;const diff=angDiff(H,b);if(Math.abs(diff)>AR_FOV/2+8||a.fwd<-3){(diff<0?left:right).push(i+1);return}const x=Math.min(88,Math.max(12,50+diff/(AR_FOV/2)*50));let y=Math.min(80,(0.42+(1-Math.min(d,140)/140)*.38)*100);let bumps=0;while(placed.some(p=>Math.abs(p.x-x)<22&&Math.abs(p.y-y)<12)&&bumps<4){y-=12;bumps++}y=Math.max(18,y);placed.push({x,y});want.set(l.id,{l,d,x,y,n:i+1})});
  if(!pt.camKeys){layer.innerHTML="";pt.camKeys=new Set()}
  for(const id of [...pt.camKeys]){if(!want.has(id)){const n=layer.querySelector(`[data-mk="${CSS.escape(id)}"]`);n&&n.remove();pt.camKeys.delete(id)}}
  const first=pt.sel||(pt.ahead[0]&&pt.ahead[0].l.id);
  want.forEach(({l,d,x,y,n:num},id)=>{
    let n=layer.querySelector(`[data-mk="${CSS.escape(id)}"]`);const cls=`arm st-${esc(l.status)} ${d>80?"far":""} ${first===id?"tgt":""}`;const txt=`${d}m${l.status!=="정상"?" · "+esc(l.status):""}`;
    if(!n){n=document.createElement("button");n.dataset.mk=id;n.dataset.ptsel=id;n.innerHTML=`<span class="tag" style="box-shadow:inset 0 3px 0 ${KIND_COL[l.kind]||"#fff"}"><b><span class="ptnum" style="width:20px;height:20px;font-size:12px;margin-right:4px;vertical-align:-4px">${num}</span>${esc(l.code)}</b><span class="dtxt">${txt}</span></span><span class="pin"></span>`;n.style.left=x.toFixed(1)+"%";n.style.top=y.toFixed(1)+"%";n.className=cls;layer.appendChild(n);pt.camKeys.add(id)}
    else{if(n.className!==cls)n.className=cls;const t=n.querySelector(".dtxt");if(t&&t.textContent!==txt)t.textContent=txt;const nb=n.querySelector(".ptnum");if(nb&&nb.textContent!==String(num))nb.textContent=num;const cx=parseFloat(n.style.left),cy=parseFloat(n.style.top);if(Math.abs(cx-x)>.6)n.style.left=x.toFixed(1)+"%";if(Math.abs(cy-y)>.6)n.style.top=y.toFixed(1)+"%"}
  });
  let el=layer.querySelector(".aredge.l");if(left.length){if(!el){el=document.createElement("div");el.className="aredge l";layer.appendChild(el)}const t=`◀ ${left.join(",")}`;if(el.textContent!==t)el.textContent=t}else if(el)el.remove();
  let er=layer.querySelector(".aredge.r");if(right.length){if(!er){er=document.createElement("div");er.className="aredge r";layer.appendChild(er)}const t=`${right.join(",")} ▶`;if(er.textContent!==t)er.textContent=t}else if(er)er.remove();
  const hd=$("#ptCamHead");if(hd)hd.textContent=`진행 방향 ${Math.round(H)}° · 번호는 아래 목록과 같아요`;
}
function ptSpot(){
  if(!pt.on||!pt.pos){toast("아직 위치를 못 잡았어요.");return}
  if(pt.fixReady===false||!Number.isFinite(pt.pos.at)||Date.now()-pt.pos.at>20000||!Number.isFinite(pt.pos.acc)||pt.pos.acc>60){toast("위치가 오래됐거나 부정확해요. 정확한 GPS를 다시 받은 뒤 기록해 주세요.");return}
  const G=lightGrid();const me=G.toXY(pt.pos);const nb=G.near(me.x,me.y,80).filter(o=>!o.it.l.removed).sort((a,b)=>a.d-b.d)[0];
  const spot={id:DGData.newId("spot"),lat:+pt.pos.lat.toFixed(6),lng:+pt.pos.lng.toFixed(6),acc:Math.round(pt.pos.acc),fixAt:pt.pos.at,at:Date.now(),near:nb?nb.it.l.code:"",nearD:nb?Math.round(nb.d):null};pt.spots.push(spot);(pt.undo||(pt.undo=[])).push({type:"spot",item:spot});
  if(navigator.vibrate)navigator.vibrate(40);ptSay("어두운 지점 기록");toast(`어두운 지점을 찍었어요${nb?` (${nb.it.l.code}에서 ${Math.round(nb.d)}m)`:" (근처 80m에 등록된 등 없음)"}.`);ptDraw(true);
}
const fmtT=t=>{const d=new Date(t);return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`};
/* Undo takes back the last thing done — a light marked or a dark spot — in the order they were done. A re-marked light
   gets its earlier mark back. */
function ptUndoLast(){
  const legacy=[...pt.marks.map(item=>({type:"mark",item,prev:null})),...pt.spots.map(item=>({type:"spot",item}))].sort((a,b)=>(a.item.at||0)-(b.item.at||0));
  const u=(pt.undo||[]).pop()||legacy.pop();
  if(!u){toast("되돌릴 표시가 없어요.");return}
  if(u.type==="spot"){pt.spots=pt.spots.filter(sp=>u.item.id?sp.id!==u.item.id:!(sp.at===u.item.at&&sp.lat===u.item.lat&&sp.lng===u.item.lng));toast("어두운 지점 표시를 취소했어요.")}
  else{pt.marks=pt.marks.filter(m=>!(m.id===u.item.id&&m.at===u.item.at));if(u.prev&&!pt.marks.some(m=>m.id===u.prev.id))pt.marks.push(u.prev);toast(`${u.item.code} ${u.item.result} 표시를 취소했어요.`)}
  ptSay("취소");ptDraw(true);
}
const ptHasData=()=>!!(pt.sessionId&&(pt.marks.length||pt.spots.length||pt.passed.size||pt.track.length>1||(pt.targets||[]).length));
async function ptEndOk(){
  if(!ptHasData())return true;
  return dgConfirm(`표시 ${pt.marks.length}건 · 어두운 지점 ${pt.spots.length}곳 · ${(pt.dist/1000).toFixed(1)}km를 기록했어요. 끝내면 결과를 확인하고 저장해요. 결과 화면에서 "순찰 계속"으로 돌아올 수 있어요.`,{title:"순찰을 끝낼까요?",ok:"끝내고 결과 보기",cancel:"계속 순찰"});
}
/* Before a new patrol replaces an ended one that was never saved — or a patrol kept on the device from before the app
   restarted — ask what to do with it. Nothing is dropped without a "버리기". */
async function patrolStartOk(owner=ptCaptureOwner()){
  const g=navGen(),sessionId=pt.sessionId,current=()=>ptOwnsContext(owner)&&navAlive(g)&&pt.sessionId===sessionId;
  if(!current())return false;
  let kept=null;try{kept=await owner.offline.get("patrol","current");if(!current())return false}catch(e){if(!current())return false}
  const endedHere=!pt.on&&ptHasData(),keptElsewhere=kept&&kept.sessionId!==pt.sessionId&&((kept.marks||[]).length||(kept.spots||[]).length||(kept.passed||[]).length||(kept.targets||[]).length||(kept.track||[]).length>1);
  if(!endedHere&&!keptElsewhere)return true;
  const src=endedHere?pt:kept,n=(src.marks||[]).length,sp=(src.spots||[]).length;
  const v=await DGDialog.choose(`${endedHere?"끝낸 뒤 저장하지 않은":"기기에 보관된"} 순찰이 있어요 · 표시 ${n}건 · 어두운 지점 ${sp}곳 (${fmtDT(src.start)} 시작). 새 순찰을 시작하면 이 기록은 지워져요.`,{title:"이전 순찰",options:[{value:"open",label:endedHere?"결과 보고 저장":"이어서 순찰"},{value:"new",label:"버리고 새로 시작",hint:"이전 기록은 되돌릴 수 없어요"}]});
  if(!current())return false;
  if(v==="open"){
    if(endedHere)ptSummaryOpen();
    else{
      // Resume the already-read, owner-bound snapshot synchronously; a second asynchronous read could target a new account.
      closeSheet(true);if(!ptOwnsContext(owner))return false;openPatrol(kept.dong);
      Object.assign(pt,kept,{on:true,paused:true,passed:new Map(kept.passed||[]),last:null,pos:kept.pos||null});
      const button=$("#ptPause");if(button){button.textContent="계속";button.setAttribute("aria-pressed","true")}
      ptDraw(true);toast("이전 순찰을 불러왔어요. 이동 기록은 정지 상태로 시작해요.");
    }
    return false;
  }
  if(v!=="new")return false;
  if(keptElsewhere){try{await owner.offline.remove("patrol","current");if(!current())return false}catch(e){if(current())toast("이전 순찰 초안을 정리하지 못했어요. 저장 대기함에서 확인해 주세요.");return false}}
  return current();
}
let PT_REUSE_ENTRY=false;
function ptContinue(){
  const saved={sessionId:pt.sessionId,start:pt.start,dong:pt.dong,total:pt.total,track:pt.track,passed:pt.passed,marks:pt.marks,spots:pt.spots,dist:pt.dist,undo:pt.undo,savedPart:pt.savedPart,heading:pt.heading,targets:pt.targets||[],planId:pt.planId||""};
  // the result screen's history entry becomes the patrol's again, so Back and the stack stay in step
  if(navTop()&&navTop().key==="ptsum"){NAV.stack.pop();NAV.gen++;sheetHide();PT_REUSE_ENTRY=true}else closeSheet(true);
  openPatrol(saved.dong);Object.assign(pt,saved,{on:true,end:null,paused:false,last:null});ptDraw(true);toast("순찰을 이어가요.");
}
function ptFinish(){
  pt.hist=false;ptHide();
  ptStopCam();if(pt.map){try{pt.map.remove()}catch(e){}pt.map=null}pt.mapOn=false;
  if(pt.watch!=null)navigator.geolocation.clearWatch(pt.watch);pt.watch=null;pt.on=false;pt.end=Date.now();ptListen(false);ptWakeRelease();
  ptSummaryOpen();
}
function ptSummaryOpen(){
  navRoute("ptsum",()=>ptSummaryOpen());
  openSheet(`<div class="sheet-head"><div><h3 style="font-size:19px">순찰 결과</h3><div class="muted">직접 관찰을 기록해요. 꺼짐·깜빡임은 시설 이상 상태에 반영하지만, 켜짐 확인은 기존 고장·재점검을 해제하지 않아요. 순찰은 정기 점검을 대신하지 않아요. GPS 통과는 점등 확인이 아니에요.</div></div><button class="x" aria-label="닫기" data-close>×</button></div><div id="ptSumm"></div>`);
  ptSummary();
}
function ptSummary(){
  const box=$("#ptSumm");if(!box)return;
  const missing=ptMissingTargets(),targetSummary=(pt.targets||[]).length?`<div class="panel"><h3>오늘 목표 ${pt.targets.length}곳 · 직접 관찰 ${pt.targets.length-missing.length}곳 · 미확인 ${missing.length}곳</h3><p class="muted">GPS 통과만으로는 목표를 확인한 것으로 세지 않아요. 방문 계획의 점검 완료 상태도 바꾸지 않아요.</p>${missing.length?`<div class="split">${missing.slice(0,30).map(t=>`<button class="btn ghost sm" data-light="${esc(t.id)}">${esc(t.code||t.id)}</button>`).join("")}</div>${missing.length>30?`<p class="muted">외 ${missing.length-30}곳 · 전체 미확인 대상은 함께 보관돼요.</p>`:""}<button class="btn ghost block" data-ptcarry>미확인 ${missing.length}곳을 다음 순찰 대상으로 이월</button>`:'<p>목표 시설을 모두 직접 관찰했어요.</p>'}</div>`:"";
  const passedOnly=[...pt.passed.keys()].filter(id=>!pt.marks.some(m=>m.id===id));
  const mins=Math.max(1,Math.round(((pt.end||Date.now())-pt.start)/60000));
  box.innerHTML=`<div class="tally"><button tabindex=-1 style="--c:var(--ink-2)"><b>${(pt.dist/1000).toFixed(1)}</b><span>km</span></button><button tabindex=-1 style="--c:var(--ink-2)"><b>${mins}</b><span>분</span></button><button tabindex=-1 style="--c:var(--ok)"><b>${pt.passed.size}</b><span>GPS 통과</span></button><button tabindex=-1 style="--c:var(--bad)"><b>${pt.marks.length}</b><span>표시</span></button></div>
    ${targetSummary}<h2>직접 관찰한 등 <span class="muted">${pt.marks.length}</span></h2><p class="muted">진행률 기준: ${esc(pt.dong)} · 기준 동 밖의 관찰 ${pt.marks.filter(m=>{const l=byId(m.id);return l&&!inDong(l,pt.dong)}).length}건도 함께 저장해요.</p>
    ${pt.marks.length?`<div class="list">${pt.marks.slice().reverse().map(m=>{const l=byId(m.id)||{};return `<div class="panel" style="border-left:5px solid ${m.result==="고장"?"var(--bad)":"var(--warn)"}"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${kindBadge(l.kind)}<b>${esc(m.code)}</b><span class="chip st-${esc(m.result)}">${esc(m.result)}</span><span class="muted" style="margin-left:auto">${fmtT(m.at)}</span></div><div class="muted">${esc(l.dong||"")}${l.id&&!inDong(l,pt.dong)?" · 기준 동 밖":""} · ${esc(l.address||"")}${l.status&&l.status!=="정상"?` · 현재 ${esc(l.status)}`:""}</div><div class="split"><button class="btn ghost sm" data-light="${esc(m.id)}">열기</button><button class="btn ghost sm" data-ptdrop="${esc(m.id)}" style="color:var(--bad)">빼기</button></div></div>`}).join("")}</div>`:`<div class="empty">꺼진 등으로 표시한 것이 없어요.</div>`}
    ${pt.spots.length?`<h2>어두운 지점 <span class="muted">${pt.spots.length}</span></h2><div class="list">${pt.spots.map((sp,i)=>`<div class="panel" style="border-left:5px solid #5B4B9E"><div><b>${sp.lat.toFixed(5)}, ${sp.lng.toFixed(5)}</b> <span class="muted">±${sp.acc}m · ${fmtT(sp.at)}</span></div><div class="muted">${sp.near?`가장 가까운 등 ${esc(sp.near)} ${sp.nearD}m`:"80m 안에 등록된 등 없음 — 미등록 등이거나 조명 공백"}</div><div class="split">${S.canWrite&&can("inspect")?`<button class="btn ghost sm" data-ptspotobserve="${i}">현장 밝기 기록으로</button><button class="btn ghost sm" data-ptspotform="${i}">미등록 양식에</button>`:""}<button class="btn ghost sm" data-ptspotdel="${i}" style="color:var(--bad)">빼기</button></div></div>`).join("")}</div>`:""}
    <h2>GPS 통과만 기록 <span class="muted">${passedOnly.length}</span></h2><p class="muted">25m 안으로 지나간 위치 기록이에요. 직접 점등 확인 ${pt.marks.filter(m=>m.result==="정상").length}건과 구분돼요.</p><div class="muted">${passedOnly.slice(0,40).map(id=>(byId(id)||{}).code).filter(Boolean).map(esc).join(", ")}${passedOnly.length>40?` 외 ${passedOnly.length-40}개`:""}${passedOnly.length?"":"지나간 등이 없어요."}</div>
    ${pt.track.length>1&&window.L?`<div class="split"><button class="btn ghost sm" data-ptmap="live">경로 지도</button></div>`:""}
    <div class="split"><button class="btn ghost sm" id="ptContinue">순찰 계속</button><button class="btn ghost sm" id="ptDiscard">저장하지 않고 닫기</button>${navigator.share?`<button class="btn ghost sm" id="ptShare">일지 공유</button>`:""}</div>
    <div class="sheet-foot"><button class="btn sodium block" id="ptSave" ${S.canWrite&&(pt.passed.size||pt.marks.length||pt.spots.length||(pt.targets||[]).length)?"":"disabled"}>순찰 결과 저장</button></div>`;
  DGPatrolHistory.compactSummary(box,pt);
}
function ptReportText(p){
  const marks=p.marks||[],spots=p.spots||[];const mins=Math.max(1,Math.round(((p.end||Date.now())-p.start)/60000));
  return `[야간 순찰 일지] ${fmtDT(p.start)}\n진행률 기준 동: ${p.dong||"동구 전체"} · ${((p.dist||0)/1000).toFixed(1)}km · ${mins}분\nGPS 통과 ${(p.passed||[]).length}개 (점등 여부 미확인)\n직접 관찰 ${marks.length}건 · 직접 점등 확인 ${marks.filter(m=>m.result==="정상").length}건${marks.length?"\n"+marks.map(m=>` - ${m.code}: ${m.result}`).join("\n"):""}${spots.length?`\n어두운 지점 ${spots.length}곳\n`+spots.map(sp=>` - ${sp.lat.toFixed(5)}, ${sp.lng.toFixed(5)}${sp.near?" ("+sp.near+" 근처)":""}`).join("\n"):""}`;
}
const PATROL_JOBS=new Map(),PATROL_BUSY=new Set();
function patrolDraftKey(source=pt){return JSON.stringify({start:source.start,end:source.end||null,dist:Math.round(source.dist),dong:source.dong,passed:[...source.passed.keys()],marks:source.marks,spots:source.spots,track:source.track,targets:source.targets||[],planId:source.planId||""})}
function preparePatrolJob(source=pt){
  if(!source.sessionId)source.sessionId=DGData.newId("patrol-session");
  const cached=PATROL_JOBS.get(source.sessionId),fullKey=patrolDraftKey(source);
  if(cached&&cached.key===fullKey)return cached;
  if(cached){
    /* The patrol changed after its earlier part went to the outbox (resumed and continued). That part keeps its own id and
       is sent as it was; this save carries only what came after, as a new session — nothing is resent or duplicated. */
    const was=JSON.parse(cached.key),prev=source.savedPart||{marks:[],spots:[],passed:[],dist:0,track:0,end:0};
    source.savedPart={marks:[...prev.marks,...cached.rec.marks.map(m=>m.id+"@"+m.at)],spots:[...prev.spots,...(cached.rec.spots||[]).map(sp=>sp.at)],passed:[...prev.passed,...cached.rec.passed],dist:Math.max(prev.dist,was.dist||0),track:Math.max(prev.track,(was.track||[]).length),end:Math.max(prev.end,cached.rec.end||0)};
    source.sessionId=DGData.newId("patrol-session");
  }
  const part=source.savedPart,seenMark=new Set(part?part.marks:[]),seenSpot=new Set(part?part.spots:[]),seenPass=new Set(part?part.passed:[]);
  const now=Date.now(),id=DGData.newId("patrol"),marks=source.marks.filter(m=>!seenMark.has(m.id+"@"+m.at)).map(m=>({id:m.id,code:m.code,result:m.result,at:m.at}));
  const own=part?source.track.slice(Math.max(0,part.track-1)):source.track;
  const keep=Math.max(1,Math.ceil(own.length/1500)),track=own.filter((p,i)=>i%keep===0||i===own.length-1);
  const rec={start:part&&part.end?part.end:source.start,end:source.end||now,dist:Math.round(Math.max(0,source.dist-(part?part.dist:0))),by:S.me||null,dong:source.dong,passed:[...source.passed.keys()].filter(k=>!seenPass.has(k)),marks,spots:DGData.clone(source.spots.filter(sp=>!seenSpot.has(sp.at))),track:DGData.clone(track),...(part?{continues:true}:{})};
  if((source.targets||[]).length){rec.targets=DGData.clone(source.targets);rec.unconfirmedTargets=DGData.clone(ptMissingTargets(source));rec.planId=source.planId||""}
  const inspections=[],patches=[];
  for(const[mindex,m]of marks.entries()){const l=byId(m.id);if(!l)continue;
    inspections.push({id:id+"-i"+mindex,data:{lightId:l.id,code:l.code,dong:l.dong,date:m.at,checks:{},faults:m.result==="정상"?[]:[m.result==="고장"?"점등 상태":"깜빡임·조도"],result:m.result,memo:m.result==="정상"?"야간 차량 순찰 중 직접 점등 확인":"야간 차량 순찰 중 확인",patrol:true,patrolId:id,inspector:S.me||null}});
    const patch=patrolLightPatch(l,m);if(Object.keys(patch).length)patches.push({id:l.id,data:patch});
  }
  const job={id,sessionId:source.sessionId,key:patrolDraftKey(source),rec,inspections,patches};PATROL_JOBS.set(source.sessionId,job);return job;
}
function patrolLightPatch(current,mark){
  // Confirming illumination does not inspect the pole/wiring or resolve an existing reinspection request.
  const severity={"정상":0,"수리중":1,"점검필요":2,"고장":3};
  if(!mark||!["고장","점검필요"].includes(mark.result)||(severity[current?.status]||0)>severity[mark.result])return{};
  const patch=DGData.latestPatch(current,{status:mark.result,statusAt:mark.at,updatedAt:mark.at});
  return Object.prototype.hasOwnProperty.call(patch,"status")?patch:{};
}
async function commitPatrolJob(job){
  const database=db,firebaseBackend=FB,actor=S.me;
  const ensure=()=>{
    if(!database||!actor||db!==database||FB!==firebaseBackend||S.me!==actor||S.canWrite===false||
      (firebaseBackend&&firebaseBackend.auth.currentUser?.uid!==actor)||
      (Object.hasOwn(job.rec,"by")&&job.rec.by!==actor))
      throw Object.assign(new Error("계정 또는 저장소가 바뀌어 이전 순찰을 저장하지 않았어요."),{code:"permission-denied"});
  };
  ensure();
  // Rebuild from observations at send time, including old jobs which carried unsafe normal-clearing patches.
  const candidates=[...(job.inspections||[]).map(i=>({path:"inspections/"+i.id,data:i.data})),...(job.rec.marks||[]).filter(m=>["고장","점검필요"].includes(m.result)).map(mark=>({path:"lights/"+mark.id,mark})),{path:"patrols/"+job.id,data:job.rec}];
  async function stage(rows,read){
    const ops=[],expected={};
    for(const row of rows){
      if(!row.mark){ops.push({...row,merge:true});continue}
      const current=await read(row.path);ensure();
      const patch=patrolLightPatch(current||{},row.mark);
      if(Object.keys(patch).length){ops.push({path:row.path,data:patch,merge:true});expected[row.path]=current?{document:current}:null}
    }
    return{ops,expected};
  }
  const value=snap=>snap&&snap.exists!==false&&typeof snap.data==="function"?snap.data()||null:null;
  if(firebaseBackend){
    // Reads and status decisions share a transaction, including administrators who can bypass staff rules.
    // Large sessions retain immutable IDs and write their patrol document last, so a partial retry is safe.
    for(let at=0;at<candidates.length;at+=400){const rows=candidates.slice(at,at+400);
      ensure();await firebaseBackend.fs.runTransaction(async transaction=>{
        ensure();
        const prepared=await stage(rows,async path=>value(await transaction.get(firebaseBackend.fs.doc(path))));
        ensure();
        for(const op of prepared.ops)transaction.set(firebaseBackend.fs.doc(op.path),op.data,{mergeFields:Object.keys(op.data)});
      });
    }
  }else if(typeof database.commitMany==="function"){
    for(let attempt=0;;attempt++){
      ensure();const prepared=await stage(candidates,async path=>value(await database.doc(path).get()));
      ensure();try{await database.commitMany(prepared.ops,{expected:prepared.expected});break}catch(error){if(error.code!=="conflict"||attempt>=3)throw error}
    }
  }else{
    // The artifact backend reduces immutable light-field operations by timestamp when reading them.
    const prepared=await stage(candidates,async path=>await lightState(path.slice(7)));
    for(const op of prepared.ops){ensure();if(op.path.startsWith("lights/"))await patchLight(op.path.slice(7),op.data,job.id+"-"+op.path.slice(7));else{const ref=database.doc(op.path),snap=await ref.get(),current=value(snap);ensure();if(current)await ref.update(op.data);else await ref.set(op.data)}}
  }
  return job.id;
}
function finishPatrolJob(job){
  PATROL_JOBS.delete(job.sessionId);
  if(pt.sessionId===job.sessionId&&patrolDraftKey(pt)===job.key){ptReset();closeSheet();return true}
  return false;
}
/* Replaced at startup by app/legacy-bridge.js (DGIntegration.savePatrol). Change the bridge version. */
async function ptSave(btn){
  const job=preparePatrolJob();if(PATROL_BUSY.has(job.id))return;PATROL_BUSY.add(job.id);
  btn.disabled=true;btn.textContent="저장 중…";
  const ok=await write(()=>commitPatrolJob(job),`순찰 결과를 저장했어요. 표시 ${job.rec.marks.length}건, 어두운 지점 ${job.rec.spots.length}곳, GPS 통과 ${job.rec.passed.length}개.`);
  PATROL_BUSY.delete(job.id);
  if(ok){if(!finishPatrolJob(job))toast("이전 순찰을 저장했어요. 현재 작성 중인 순찰은 유지돼요.")}
  else{btn.disabled=false;btn.textContent="순찰 결과 저장"}
}
async function exportPatrolCSV(){
  const q=csvCell;
  let records;try{records=await listAllRecords("patrols",{orderBy:[["start","desc"]]})}catch(e){toast("순찰 전체 기록을 불러오지 못했어요. 연결을 확인하고 다시 내려받으세요.");return}
  const rows=[["순찰일시","종료","순찰자","진행률기준동","거리m","GPS통과(점등미확인)","직접점등확인","직접관찰건수","직접관찰내역","어두운지점"]];
  for(const p of records)rows.push([fmtDT(p.start),fmtDT(p.end||p.start),S.names[p.by]||"",p.dong||"전체",p.dist||0,(p.passed||[]).length,(p.marks||[]).filter(m=>m.result==="정상").length,(p.marks||[]).length,(p.marks||[]).map(m=>`${m.code}:${m.result}`).join(" / "),(p.spots||[]).map(sp=>`${sp.lat},${sp.lng}${sp.near?"("+sp.near+")":""}`).join(" / ")]);
  const csv="\ufeff"+rows.map(r=>r.map(q).join(",")).join("\r\n");
  try{await dl.save({filename:`동구가로등_순찰일지_${fmtD(Date.now()).replace(/\./g,"")}.csv`,data:csv})}catch(e){if(e&&e.code!=="cancelled"&&e.code!=="declined")toast("파일을 내려받지 못했어요.")}
}
function patrolSection(){
  if(typeof PT_COVER!=="undefined"&&!PT_COVER.data){if(!PT_COVER.loading&&!PT_COVER.error)queueMicrotask(()=>loadPatrolCoverage());return `<div class="notice" role="status">${PT_COVER.error?esc(PT_COVER.error):"전체 기간 순찰 기록을 불러오는 중이에요. 완료 후 최근 30일 범위를 계산해요."}${PT_COVER.error?'<button class="btn sm" id="ptCoverageRetry">다시 불러오기</button>':""}</div>`}
  if(!S.patrols.length)return `<div class="empty">아직 순찰 기록이 없어요. 현장 점검 탭의 "야간 순찰"로 차량 이동 중 꺼진 등을 빠르게 기록할 수 있어요.</div>`;
  const rows=[...new Set(S.lights.map(adongOf).filter(Boolean))].map(d=>({d,...ptCoverage("a:"+d)})).filter(r=>r.n).sort((a,b)=>a.pct-b.pct||b.n-a.n);const all=ptCoverage("전체");
  const cov=`<div class="panel"><div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:6px"><h3>최근 ${PT_DAYS}일 GPS 통과·직접 관찰 범위</h3><span class="muted">전체 ${all.pct}% (${all.cov.toLocaleString()}/${all.n.toLocaleString()})</span></div>
    <div class="bars">${rows.slice(0,12).map(r=>`<div class="b"><span>${r.d}</span><span class="track" style="width:${Math.max(2,r.pct)}%"><span class="st-정상" style="width:100%"></span></span><span class="muted">${r.pct}%</span></div>`).join("")}</div>
    ${rows.length>12?`<div class="muted">낮은 순 12개 동만 표시</div>`:""}
    <div class="split"><button class="btn ghost sm" data-ptunmap="전체">최근 통과·관찰 기록 없는 등 지도</button>${can("inspect")?`<button class="btn sm" data-ptgo="${esc(rows[0]?"a:"+rows[0].d:"전체")}">${esc(rows[0]?rows[0].d:"전체")}부터 순찰 시작</button>`:""}${dl?`<button class="btn ghost sm" id="csv6">순찰 일지 CSV</button>`:""}</div></div>
  `;
  return cov+`<div class="list">${S.patrols.slice(0,10).map(p=>`<div class="panel"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${fmtDT(p.start)}</b><span class="muted">${esc(S.names[p.by]||"점검자")}</span><span class="chip ${p.marks&&p.marks.length?"st-고장":"st-정상"}" style="margin-left:auto">표시 ${(p.marks||[]).length}</span></div>
    <div class="muted">${p.dong&&p.dong!=="전체"?esc(p.dong)+" · ":""}${((p.dist||0)/1000).toFixed(1)}km · ${Math.max(1,Math.round(((p.end||p.start)-p.start)/60000))}분 · GPS 통과 ${(p.passed||[]).length}개 · 직접 점등 확인 ${(p.marks||[]).filter(m=>m.result==="정상").length}개${p.spots&&p.spots.length?` · 어두운 지점 ${p.spots.length}`:""}${p.marks&&p.marks.length?` · ${p.marks.map(m=>esc(m.code)+"("+esc(m.result)+")").join(", ")}`:""}</div>
    ${p.track&&p.track.length>1&&window.L?`<div class="split"><button class="btn ghost sm" data-ptmap="${esc(p.id)}">경로 지도</button></div>`:""}</div>`).join("")}</div>`;
}
function openPatrolMap(id){
  const p=id==="live"?{track:pt.track,marks:pt.marks,spots:pt.spots,passed:[...pt.passed.keys()],start:pt.start}:S.patrols.find(x=>x.id===id);if(!p||!p.track||p.track.length<2)return;
  const marks=p.marks||[];const passed=new Set(p.passed||[]);
  navRoute("ptmap:"+id,()=>openPatrolMap(id));
  openSheet(`<div class="sheet-head"><div><h3 style="font-size:19px">순찰 경로 <span class="muted">${fmtDT(p.start)}</span></h3><div class="muted">파란 선이 이동 경로, 작은 초록 점은 GPS 통과(점등 미확인), 빨강·주황·큰 초록은 표시한 등, 보라는 어두운 지점이에요.</div></div><button class="x" aria-label="닫기" data-close>×</button></div>
    <div class="gmap" id="gmap"></div>`);
  if(!window.L)return;
  if(gmap){gmap.remove();gmap=null}
  gmap=L.map("gmap",{zoomControl:true,attributionControl:true,tap:true,preferCanvas:true});
  DongguPWA.tileLayer(L).addTo(gmap);
  gmapLayer=L.layerGroup().addTo(gmap);gmapPts=[];meStop();setTimeout(()=>{if(gmap&&$("#mapLoc"))meStart(false)},300);
  const line=L.polyline(p.track,{color:"#2F5DA8",weight:5,opacity:.8}).addTo(gmapLayer);
  for(const id of passed){const l=byId(id);if(l&&typeof l.lat==="number"&&!marks.some(m=>m.id===id))L.circleMarker([l.lat,l.lng],{radius:4,color:"#fff",weight:1,fillColor:"#2E8B57",fillOpacity:.9}).bindTooltip(esc(l.code)).addTo(gmapLayer)}
  for(const sp of (p.spots||[]))L.circleMarker([sp.lat,sp.lng],{radius:8,color:"#fff",weight:2,fillColor:"#5B4B9E",fillOpacity:1}).bindPopup(`<b>어두운 지점</b><br>${sp.lat.toFixed(5)}, ${sp.lng.toFixed(5)}${sp.near?"<br>"+esc(sp.near)+" 근처":""}`).addTo(gmapLayer);
  for(const m of marks){const l=byId(m.id);if(l&&typeof l.lat==="number")L.circleMarker([l.lat,l.lng],{radius:8,color:"#fff",weight:2,fillColor:m.result==="고장"?"#C2372B":m.result==="정상"?"#2E8B57":"#E89A0C",fillOpacity:1}).bindPopup(`<b>${esc(l.code)}</b> ${esc(m.result)}<br><button class="btn sm" style="margin-top:6px" data-light="${esc(l.id)}">열기</button>`).addTo(gmapLayer)}
  gmap.fitBounds(line.getBounds().pad(.1));
}
function openAR(){
  ar.target=null;ar.arrived=false;
  navRoute("ar",()=>openAR());
  openSheet(`<div class="sheet-head"><div><h3 style="font-size:19px">주변 등 찾기</h3><div class="muted">휴대폰을 세워 주위를 비추면 그 방향의 가로등·보안등이 거리와 함께 떠요. 마커나 목록을 누르면 그 등까지 안내해요.</div></div><button class="x" aria-label="닫기" data-close>×</button></div>
    <div class="arwrap" id="arwrap"><video id="arCam" playsinline muted></video><div class="fallback" id="arFb">카메라를 쓸 수 없어요.<br>아래 목록과 방향 안내로 찾으세요.</div>
      <div class="arhud"><span id="arGps">위치 찾는 중…</span><span id="arHead">방향 –</span></div>
      <div id="arLayer"></div>
      <div id="arGuide" class="arguide" hidden></div>
      <div class="radar" id="radar"><i class="me"></i></div></div>
    <div class="seg" style="margin-top:8px" id="arRange">${AR_RANGES.map(r=>`<button type="button" data-range="${r}" aria-pressed="${r===ar.range}">${r}m</button>`).join("")}<button type="button" id="arOnlyOpen" aria-pressed="${ar.onlyOpen}">조치 필요만</button></div>
    ${kindChips(ar.kind,"arKind",null)}
    <div class="notice" id="arCalBox" hidden></div>
    <p class="muted" id="arNote" style="margin:8px 0 0">도심에서는 GPS 오차가 5~15m 있어요. 가까운 등은 표찰 스캔으로 확정하세요.</p>
    <div class="split"><button class="btn ghost sm" id="arFreeze" aria-pressed="false">화면 고정</button><button class="btn ghost sm" id="arRetry">센서 다시 켜기</button><button class="btn ghost sm" id="arCal">방향이 이상해요</button></div>
    <h2 style="margin-top:14px">가까운 순 <span class="muted" id="arCount"></span></h2>
    <div class="list arlist" id="arList"><div class="empty">현재 위치를 기다리는 중이에요.</div></div>`);
  arStart();
}
async function arStart(){
  arBindGuide();arStop(false);ar.on=true;ar.stream=null;ar.heading=null;ar.pitch=null;ar.compassOk=null;ar.watch=null;ar.lastDraw=0;ar.markerKeys=null;ar.listKey=null;ar.frozen=false;ar.offset=0;ar.raw=null;ar.courseDiff=null;ar.lastEvt=0;ar.coarse=false;ar.cacc=null;ar.badSince=0;ar.goodSince=0;ar.calMuted=0;
  ar.pos=null;ar.acc=null;ar.gpsHeading=null;ar.gpsHeadAt=0;ar.locationError="";ar.compassUnavailable=false;
  if($("#arLayer")){arDraw();const list=$("#arList");if(list)list.innerHTML='<div class="empty">현재 위치를 기다리는 중이에요.</div>';const count=$("#arCount");if(count)count.textContent="";const gps=$("#arGps");if(gps)gps.textContent="위치 찾는 중…"}
  clearInterval(ar.staleTimer);ar.staleTimer=setInterval(()=>{if(ar.on)arCalCheck()},2500);
  const v=$("#arCam"),wrap=$("#arwrap");if(!v||!wrap){arStop();return}
  const run=ar.run,current=()=>ar.on&&ar.run===run&&$("#arCam")===v;
  // iOS asks for the compass only inside the tap that opened this screen: ask before the camera, which awaits
  let ok=true;
  if(window.DeviceOrientationEvent&&typeof DeviceOrientationEvent.requestPermission==="function"){try{ok=(await DeviceOrientationEvent.requestPermission())==="granted"}catch(e){ok=false}}
  if(!current())return;
  ar.compassUnavailable=!ok||!window.DeviceOrientationEvent;
  const head=$("#arHead");if(head)head.textContent=window.DeviceOrientationEvent?"방향 찾는 중…":"나침반 사용 불가";
  if(window.DeviceOrientationEvent){
    // browsers without a compass (PCs) expose the API but never send a heading
    if(ok)setTimeout(()=>{if(current()&&!ar.lastEvt){ar.compassUnavailable=true;const h=$("#arHead");if(h)h.textContent="이 기기에는 나침반이 없어요";arDraw()}},3000);
    if(ok){if("ondeviceorientationabsolute" in window)window.addEventListener("deviceorientationabsolute",onHeading);window.addEventListener("deviceorientation",onHeading)}
    else{const h=$("#arHead");if(h)h.textContent="나침반 권한 없음"}
  }
  const startLocation=()=>{
    if(!current()||ar.watch!=null)return;
    if(!navigator.geolocation){const g=$("#arGps");if(g)g.textContent="위치 사용 불가";return}
    ar.watch=navigator.geolocation.watchPosition(p=>{if(current())onPosition(p)},error=>{
      if(!current())return;
      const denied=error?.code===1,g=$("#arGps");
      if(g)g.textContent=denied?"위치 권한이 없어요":"위치 확인 중";
      ar.locationError=denied?"위치 권한을 허용하면 가까운 등을 보여드려요.":"위치를 확인할 수 없어요. 잠시 기다리거나 센서를 다시 켜 주세요.";
      ar.pos=null;arList();arDraw();
    },
    {enableHighAccuracy:true,maximumAge:2000,timeout:15000});
  };
  // Prepare the list without putting two fresh permission prompts on top of each other.
  wrap.classList.add("nocam");
  const pending=$("#arFb");
  if(pending){
    pending.innerHTML='<div>카메라 응답을 기다리고 있어요.<br><button type="button" class="btn sm" id="arListFirst">목록으로 찾기</button></div>';
    $("#arListFirst").onclick=()=>{if(current()){startLocation();$("#arList")?.scrollIntoView({block:"start"})}};
  }
  if(navigator.permissions?.query)navigator.permissions.query({name:"geolocation"}).then(p=>{if(p.state==="granted")startLocation()}).catch(()=>{});
  let stream;
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
    if(!current()){stopMediaStream(stream);return}ar.stream=stream;v.srcObject=stream;await v.play();
    if(!current()){stopMediaStream(stream);return}wrap.classList.remove("nocam");if(pending)pending.textContent="";
  }catch(e){stopMediaStream(stream);if(!current())return;if(ar.stream===stream)ar.stream=null;v.srcObject=null;wrap.classList.add("nocam");const fb=$("#arFb");if(fb)fb.innerHTML=`${camErrorText(e)}<br>아래 목록과 방향 안내로 찾으세요.`}
  startLocation();
}
function onHeading(e){
  if(!ar.on)return;
  let alpha=null;
  if(Number.isFinite(e.webkitCompassHeading)){alpha=(360-e.webkitCompassHeading)%360;const a=e.webkitCompassAccuracy;if(typeof a==="number"){if(a<0)ar.cacc=999;else ar.cacc=ar.cacc==null||ar.cacc>=999?a:ar.cacc*.8+a*.2;ar.compassOk=!(ar.cacc>(ar.compassOk===false?22:35))}}
  else if(Number.isFinite(e.alpha)){if(e.type==="deviceorientationabsolute"||e.absolute){alpha=e.alpha;ar.compassOk=true}else if(!("ondeviceorientationabsolute" in window)){alpha=e.alpha;ar.compassOk=false}}
  else return;
  if(alpha==null)return;
  let h=DongguField.cameraHeading(alpha,e.beta,e.gamma);
  if(h==null){ar.heading=null;ar.raw=null;ar.compassOk=false;const el=$("#arHead");if(el)el.textContent="카메라를 수평 방향으로 비춰 주세요";arDraw();return}
  // The physical back-camera vector is independent of CSS/screen rotation. Do not add screen.angle.
  ar.raw=h;ar.lastEvt=performance.now();
  h=(ar.raw+ar.offset+360)%360;
  // pitch: slow follow with a dead band so the horizon does not bob with every step
  const elevation=Math.asin(Math.max(-1,Math.min(1,-Math.cos(toRad(e.beta))*Math.cos(toRad(e.gamma)))))*180/Math.PI;
  const pitch=90+elevation,pb=ar.pitch==null?pitch:ar.pitch,dp=pitch-pb;ar.pitch=Math.abs(dp)>4?pb+dp*.15:pb;
  if(ar.frozen)return;
  // heading: dead band + slow exponential follow; big turns still track quickly
  if(ar.heading==null)ar.heading=h;
  else{const d=angDiff(ar.heading,h);const ad=Math.abs(d);if(ad<1.5)return;ar.heading=(ar.heading+d*(ad>40?.5:ad>12?.25:.1)+360)%360}
  const el=$("#arHead");if(el){const txt=`${Math.round(ar.heading)}° ${dirName(ar.heading)}${ar.offset?" · 보정됨":ar.compassOk===false?" · 보정 필요":""}`;if(el.textContent!==txt)el.textContent=txt}
  arCalCheck();
  const now=performance.now();if(now-ar.lastDraw>120){ar.lastDraw=now;arDraw()}
}
function onPosition(p){
  const nl={lat:p.coords.latitude,lng:p.coords.longitude};ar.acc=p.coords.accuracy;ar.locationError="";
  // A stationary phone can lose its fix. Accuracy must be checked before jitter suppression.
  const valid=Number.isFinite(ar.acc)&&ar.acc>=0&&Number.isFinite(nl.lat)&&Number.isFinite(nl.lng);
  ar.coarse=!valid||ar.acc>POSITION_MAP_FOLLOW_MAX_M;
  const g=$("#arGps");if(g)g.textContent=valid?`GPS ±${Math.round(ar.acc)}m${ar.acc>25?" (정확도 낮음)":""}`:"위치 확인 중";
  if(ar.coarse){ar.pos=null;arList();arDraw();return}
  if(typeof p.coords.heading==="number"&&!isNaN(p.coords.heading)&&p.coords.speed>1.0&&(p.coords.accuracy||0)<=25){ar.gpsHeading=p.coords.heading;ar.gpsHeadAt=performance.now();
    // while walking, the GPS course is a second opinion on the compass: a steady disagreement means the compass is off
    if(ar.heading!=null&&!ar.frozen){const d=Math.abs(angDiff(ar.heading,p.coords.heading));ar.courseDiff=ar.courseDiff==null?d:ar.courseDiff*.6+d*.4;arCalCheck()}}
  // position: ignore GPS jitter smaller than a few metres, otherwise ease toward the new fix
  if(!ar.pos)ar.pos=nl;
  else{const d=distM(ar.pos,nl);if(d<Math.max(3,ar.acc*.15))return;const k=d>25?1:.4;ar.pos={lat:ar.pos.lat+(nl.lat-ar.pos.lat)*k,lng:ar.pos.lng+(nl.lng-ar.pos.lng)*k}}
  arList();arDraw();
}
/* Lights around the viewer, recomputed only when the position, a filter or the light data change — not on every draw
   (the view redraws about 8 times a second). Candidates come from the spatial grid instead of all 8,000+ lights. */
function arNear(){
  if(!ar.pos)return[];
  const key=[ar.pos.lat.toFixed(5),ar.pos.lng.toFixed(5),ar.onlyOpen,ar.kind,ar.range,LIGHTS_REV].join("|");
  if(ar.nearKey===key&&ar.nearCache)return ar.nearCache;
  const G=lightGrid(),me=G.toXY(ar.pos);
  const out=G.near(me.x,me.y,ar.range+5).map(o=>o.it.l).filter(l=>!l.posApprox&&(!ar.onlyOpen||l.status!=="정상")&&(ar.kind==="전체"||(l.kind||"가로등")===ar.kind)).map(l=>({l,d:distM(ar.pos,l),b:bearing(ar.pos,l)})).filter(x=>x.d<=ar.range).sort((x,y)=>x.d-y.d);
  ar.nearKey=key;ar.nearCache=out;return out;
}
/* the list below the camera: rebuilt only when the set of lights changes; arrows and distances update in place */
function arList(force){
  const box=$("#arList"),c=$("#arCount");if(!box)return;
  if(ar.locationError){ar.listKey=null;if(c)c.textContent="";box.innerHTML=`<div class="empty">${esc(ar.locationError)}</div>`;return}
  // too coarse a position to rank lights (PC estimate, or a phone whose GPS is still settling): say so, whatever filter is tapped
  if(ar.coarse){ar.listKey=null;if(c)c.textContent="";box.innerHTML=DEV.field?`<div class="empty">GPS를 잡는 중이에요 (±${Math.round(ar.acc||0)}m). 하늘이 트인 곳에서 잠시 기다리세요.</div>`:`<div class="empty">현재 위치가 추정치(±${Math.round(ar.acc||0)}m)라 주변 등을 고를 수 없어요.<br><button class="btn sm" data-mapscope="filtered" style="margin-top:8px">지도에서 찾기</button></div>`;return}
  const near=arNear();if(c)c.textContent=`${near.length}개 (${ar.range}m 이내${ar.onlyOpen?", 조치 필요":""})`;
  const H=ar.heading;const top=near.slice(0,15);const key=top.map(x=>x.l.id).join(",");
  if(force||key!==ar.listKey){
    ar.listKey=key;
    box.innerHTML=top.length?top.map(({l,d,b})=>`<button class="row st-${esc(l.status)} ${ar.target===l.id?"sel":""}" data-ar-target="${esc(l.id)}" data-row="${esc(l.id)}"><span class="pole"></span>
      <span class="arrow" style="transform:rotate(${H==null?0:Math.round(angDiff(H,b))}deg)" aria-hidden="true">➤</span>${repThumb(l)?`<img class="rthumb" src="${esc(repThumb(l))}" alt="대표 사진" data-repconf="${esc(l.id)}" data-ctx="ar">`:""}
      <span class="body">${kindBadge(l.kind)}<span class="code">${esc(l.code)}</span><span class="addr" style="display:block">${esc(l.address)}</span></span>
      <span class="meta"><span class="chip">${esc(l.status)}</span><span class="muted dist" style="display:block;font-size:11px;margin-top:3px">${Math.round(d)}m · ${dirName(b)}</span>${ar.target===l.id?`<span class="muted" style="display:block;font-size:11px;color:var(--sodium)">안내 중 · 다시 누르면 해제</span>`:""}</span></button>`).join("")
    :`<div class="empty">${ar.range}m 안에 ${ar.onlyOpen?"조치가 필요한 ":""}등록된 등이 없어요.</div>`;
  }else{
    top.forEach(({l,d,b})=>{const row=box.querySelector(`[data-row="${CSS.escape(l.id)}"]`);if(!row)return;row.classList.toggle("sel",ar.target===l.id);
      const a=row.querySelector(".arrow");if(a&&H!=null)a.style.transform=`rotate(${Math.round(angDiff(H,b))}deg)`;
      const m=row.querySelector(".dist");if(m){const t=`${Math.round(d)}m · ${dirName(b)}`;if(m.textContent!==t)m.textContent=t}});
  }
}
/* markers are keyed DOM nodes moved with CSS transitions, not re-created each frame — that is what keeps the view calm */
function arDraw(){
  const layer=$("#arLayer"),radar=$("#radar"),guide=$("#arGuide");if(!layer)return;
  const near=arNear();const H=ar.heading;
  if(!ar.pos||H==null){
    const hint=!ar.pos?"위치를 기다리는 중":ar.compassUnavailable?"아래 목록에서 가까운 등을 선택하세요":"나침반을 기다리는 중 · 휴대폰을 세워 주세요";
    layer.innerHTML=`<div class="aredge" style="left:50%;transform:translateX(-50%)">${hint}</div>`;ar.markerKeys=null;
    if(guide){guide.hidden=true;guide.dataset.for=""}
    if(radar)radar.innerHTML='<i class="me"></i>';
    return;
  }
  const hor=Math.min(.62,Math.max(.14,.48-((ar.pitch==null?90:ar.pitch)-90)/120));
  let left=0,right=0;const placed=[];const want=new Map();
  const tgt=ar.target?near.find(x=>x.l.id===ar.target):null;
  // stable stacking order: nearer first, ties broken by id so markers do not swap places
  [...near].sort((x,y)=>(Math.round(x.d/10)-Math.round(y.d/10))||(x.l.id<y.l.id?-1:1)).forEach(({l,d,b})=>{
    const diff=angDiff(H,b);
    if(Math.abs(diff)>AR_FOV/2+6){if(diff<0)left++;else right++;return}
    if(want.size>=9&&ar.target!==l.id)return;
    const x=Math.min(86,Math.max(14,50+diff/(AR_FOV/2)*50));let y=Math.min(68,(hor+(1-Math.min(d,ar.range)/ar.range)*.26)*100);
    let bumps=0;while(placed.some(p=>Math.abs(p.x-x)<20&&Math.abs(p.y-y)<11)&&bumps<5){y-=11;bumps++}
    placed.push({x,y});want.set(l.id,{l,d,x,y});
  });
  // reconcile marker nodes
  if(!ar.markerKeys){layer.innerHTML="";ar.markerKeys=new Set()}
  for(const id of [...ar.markerKeys]){if(!want.has(id)){const n=layer.querySelector(`[data-mk="${CSS.escape(id)}"]`);n&&n.remove();ar.markerKeys.delete(id)}}
  want.forEach(({l,d,x,y},id)=>{
    let n=layer.querySelector(`[data-mk="${CSS.escape(id)}"]`);
    const cls=`arm st-${esc(l.status)} ${d>ar.range*.5?"far":""} ${ar.target===id?"tgt":""}`;
    const txt=`${Math.round(d)}m · ${esc(l.status)}`;
    if(!n){n=document.createElement("button");n.dataset.mk=id;n.dataset.arTarget=id;n.innerHTML=`<span class="tag" style="box-shadow:inset 0 3px 0 ${KIND_COL[l.kind]||"#fff"}"><b>${esc(l.code)}</b><span class="dtxt">${txt}</span></span><span class="pin"></span>`;n.style.left=x.toFixed(1)+"%";n.style.top=y.toFixed(1)+"%";n.className=cls;layer.appendChild(n);ar.markerKeys.add(id)}
    else{if(n.className!==cls)n.className=cls;const t=n.querySelector(".dtxt");if(t&&t.textContent!==txt)t.textContent=txt;
      // move only when the change is visible (>0.6% of the view) to avoid micro-jitter
      const cx=parseFloat(n.style.left),cy=parseFloat(n.style.top);if(Math.abs(cx-x)>.6)n.style.left=x.toFixed(1)+"%";if(Math.abs(cy-y)>.6)n.style.top=y.toFixed(1)+"%"}
  });
  let el=layer.querySelector(".aredge.l");if(left){if(!el){el=document.createElement("button");el.className="aredge l";el.dataset.turn="l";layer.appendChild(el)}const t=`◀ ${left}`;if(el.textContent!==t)el.textContent=t}else if(el)el.remove();
  let er=layer.querySelector(".aredge.r");if(right){if(!er){er=document.createElement("button");er.className="aredge r";er.dataset.turn="r";layer.appendChild(er)}const t=`${right} ▶`;if(er.textContent!==t)er.textContent=t}else if(er)er.remove();
  if(radar)radar.innerHTML=`<i class="me"></i>`+near.slice(0,30).map(({l,d,b})=>{const a=toRad(angDiff(H,b)-90),r=Math.min(d,ar.range)/ar.range*42;return`<i class="st-${esc(l.status)} ${ar.target===l.id?"tgt":""}" style="left:${(50+Math.cos(a)*r).toFixed(1)}%;top:${(50+Math.sin(a)*r).toFixed(1)}%"></i>`}).join("");
  if(guide){
    if(!tgt&&ar.target){const l=byId(ar.target);const d=l&&ar.pos?distM(ar.pos,l):null;guide.hidden=false;guide.dataset.for="";guide.innerHTML=`<b>${esc(l?l.code:"")}</b> <span>${d!=null?Math.round(d)+"m":""} · 범위 밖이에요</span><button class="gx" data-ar-target="" aria-label="안내 해제">×</button>`}
    else if(tgt){const {l,d,b}=tgt;const diff=angDiff(H,b);const near8=d<=Math.max(8,(ar.acc||0)*.6);
      if(near8&&!ar.arrived){ar.arrived=true;if(navigator.vibrate)navigator.vibrate([60,40,60])}
      guide.hidden=false;const gc="arguide st-"+esc(l.status)+(near8?" here":"");if(guide.className!==gc)guide.className=gc;
      const dirTxt=near8?"바로 근처예요 — 표찰을 확인하세요":`${Math.round(d)}m · ${Math.abs(diff)<12?"정면":diff<0?`왼쪽으로 ${Math.round(-diff/5)*5}°`:`오른쪽으로 ${Math.round(diff/5)*5}°`}`;
      if(guide.dataset.for!==l.id){guide.dataset.for=l.id;guide.innerHTML=`<button class="gx" data-ar-target="" aria-label="안내 해제">×</button><span class="garrow">➤</span><div><b>${esc(l.code)}</b> <span class="chip">${esc(l.status)}</span><div class="gdir"></div></div>
        <div class="split" style="margin:0"><button class="btn sm" data-ar-open="${esc(l.id)}">${S.canWrite?"점검하기":"자세히"}</button>${repCount(l)?`<button class="btn sm ghost" data-repconf="${esc(l.id)}" data-ctx="ar">사진 확인</button>`:""}<button class="btn sm ghost" id="arFront" title="이 등을 정면에 두고 누르면 나침반을 맞춰요">정면 보정</button></div>`}
      const ga=guide.querySelector(".garrow");if(ga)ga.style.transform=`rotate(${Math.round(diff/3)*3}deg)`;
      const gd=guide.querySelector(".gdir");if(gd&&gd.textContent!==dirTxt)gd.textContent=dirTxt;
    }else{guide.hidden=true;guide.dataset.for=""}
  }
}
/* compass trouble: say what is wrong and offer three ways out — shake to recalibrate, trust the walking direction, or line up on a light you can see */
function arCalCheck(force){
  const box=$("#arCalBox");if(!box)return;const now=performance.now();
  const stale=ar.lastEvt&&now-ar.lastEvt>4000;
  if(ar.courseDiff!=null&&ar.gpsHeadAt&&now-ar.gpsHeadAt>20000)ar.courseDiff=null;
  const off=ar.courseDiff!=null&&ar.courseDiff>(box.hidden?45:30);
  const badNow=stale||off||ar.compassOk===false;
  // hysteresis: a problem must last 3 s to show the banner and be gone 6 s to hide it — single noisy readings used to make it blink
  if(badNow){ar.goodSince=0;if(!ar.badSince)ar.badSince=now}else{ar.badSince=0;if(!ar.goodSince)ar.goodSince=now}
  const muted=ar.calMuted&&now-ar.calMuted<120000;
  const bad=force||(!muted&&(box.hidden?(badNow&&now-ar.badSince>3000):!(ar.goodSince&&now-ar.goodSince>6000)));
  if(!bad){if(!box.hidden){box.hidden=true;box.innerHTML=""}return}
  const why=stale?"나침반 신호가 끊겼어요.":off?`걷는 방향과 나침반이 ${Math.round(ar.courseDiff)}° 어긋나요.`:ar.compassOk===false?"나침반 정확도가 낮아요.":"방향이 실제와 다르게 보이면 아래 중 하나로 맞추세요.";
  const html=`<b>${why}</b><div style="margin-top:4px">① 금속·차량에서 떨어져 휴대폰을 8자 모양으로 돌려 보정 ② 후면 카메라를 걷는 방향과 나란히 들고 몇 걸음 걸은 뒤 <b>걷는 방향으로 맞추기</b> ③ 표찰을 확인한 등을 정면에 두고 그 등을 선택한 뒤 <b>이 등이 정면</b>. GPS·나침반은 참고 안내이며 표찰로 시설을 다시 확인하세요.</div>
    <div class="split"><button class="btn sm" id="arUseCourse" ${ar.gpsHeading==null||performance.now()-ar.gpsHeadAt>10000||ar.acc>25?"disabled":""}>걷는 방향으로 맞추기</button><button class="btn sm ghost" id="arFront" ${ar.target?"":"disabled"}>이 등이 정면</button>${ar.offset?`<button class="btn sm ghost" id="arResetCal">보정 해제</button>`:""}<button class="btn sm ghost" id="arCalHide">닫기</button></div>`;
  if(box.innerHTML!==html)box.innerHTML=html;box.hidden=false;
}
function arCalibrateTo(trueHeading,label){
  if(ar.raw==null||performance.now()-ar.lastEvt>5000){toast("최근 나침반 값이 없어요. 휴대폰을 세워 카메라를 수평 방향으로 비춰 주세요.");return}
  ar.offset=angDiff(ar.raw,trueHeading);ar.heading=trueHeading;ar.courseDiff=null;ar.compassOk=true;
  const el=$("#arHead");if(el)el.textContent=`${Math.round(ar.heading)}° ${dirName(ar.heading)} · 보정됨`;
  toast(`${label} 기준으로 방향을 맞췄어요 (${Math.round(ar.offset)}° 보정).`);arCalCheck();arList(true);arDraw();
}
function arSetTarget(id){const same=id&&ar.target===id;const had=!!ar.target;ar.target=same?null:(id||null);ar.arrived=false;const g=$("#arGuide");if(!ar.target&&g){g.hidden=true;g.dataset.for="";g.innerHTML=""}arList(true);arDraw();if(!ar.target){if(had)toast("안내를 해제했어요.");return}const w=$("#arwrap");w&&w.scrollIntoView({behavior:"smooth",block:"start"})}
// the guide card handles its own taps too (some phones drop the delegated click when the layer is redrawn mid-tap);
// a tap on empty camera area also ends the guidance
function arBindGuide(){const g=$("#arGuide"),layer=$("#arLayer");if(g&&!g.dataset.bound){g.dataset.bound="1";g.addEventListener("click",e=>{const b=e.target.closest("[data-ar-target]");if(b&&b.dataset.arTarget===""){e.preventDefault();e.stopPropagation();arSetTarget("")}},true)}
  const wrap=$("#arwrap");if(wrap&&!wrap.dataset.bound){wrap.dataset.bound="1";wrap.addEventListener("click",e=>{if((e.target===wrap||e.target.id==="arCam"||e.target===layer)&&ar.target){arSetTarget("")}})}}
function arStop(reset=true){
  ar.on=false;ar.run=(ar.run||0)+1;clearInterval(ar.staleTimer);
  stopMediaStream(ar.stream);ar.stream=null;const v=$("#arCam");if(v)v.srcObject=null;
  if(ar.watch!=null){navigator.geolocation.clearWatch(ar.watch);ar.watch=null}
  window.removeEventListener("deviceorientation",onHeading);window.removeEventListener("deviceorientationabsolute",onHeading);
}

/* ---------- on-device OCR fallback (Tesseract.js) for plain hosting ---------- */
let ocrWorker=null;const ocrWorkers={},ocrLoading={},ocrProgress={}; // Workers are reused; UI callbacks always belong to the current scan job.
async function getOcr(onProgress,langs="kor+eng",opts){
  ocrProgress[langs]=onProgress;
  if(opts&&opts.refresh){ // offline preparation: fetch engine and language files again so the service worker can keep them (Tesseract's own IndexedDB copy bypasses it)
    if(ocrLoading[langs])try{await ocrLoading[langs]}catch(e){}
    if(ocrWorkers[langs]){try{await ocrWorkers[langs].terminate()}catch(e){}delete ocrWorkers[langs];if(langs==="kor+eng")ocrWorker=null}
    delete ocrLoading[langs];
  }
  if(ocrWorkers[langs])return ocrWorkers[langs];
  if(!ocrLoading[langs])ocrLoading[langs]=(async()=>{
    if(!window.Tesseract){const TESS_SRI="sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F";try{await loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js",TESS_SRI)}catch(e){await loadScript("https://unpkg.com/tesseract.js@5.1.1/dist/tesseract.min.js",TESS_SRI)}}
    const w=await Tesseract.createWorker(langs.split("+"),1,{logger:m=>ocrProgress[langs]&&ocrProgress[langs](m),cacheMethod:opts&&opts.refresh?"refresh":"write"});
    ocrWorkers[langs]=w;if(langs==="kor+eng")ocrWorker=w;return w;
  })().catch(e=>{delete ocrLoading[langs];throw e});
  return ocrLoading[langs];
}
/* Find the label plate in a photo: both plate types have a saturated blue or green frame/band.
   Works on a 360px-wide copy; returns a box in source-canvas pixels, or null. */
function findPlate(src){
  const W=360,sc=W/src.width,H=Math.max(1,Math.round(src.height*sc));
  const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");g.drawImage(src,0,0,W,H);
  const d=g.getImageData(0,0,W,H).data;let m=new Uint8Array(W*H);
  for(let i=0;i<W*H;i++){const r=d[i*4]/255,gg=d[i*4+1]/255,b=d[i*4+2]/255;const mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),df=mx-mn;if(mx<.25||df/mx<.2)continue;
    let h=mx===r?((gg-b)/df)%6:mx===gg?(b-r)/df+2:(r-gg)/df+4;h*=60;if(h<0)h+=360;if((h>200&&h<260)||(h>90&&h<180))m[i]=1}
  const morph=(src,grow)=>{const o=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let v=grow?0:1;for(let dy=-1;dy<=1&&(grow?!v:v);dy++)for(let dx=-1;dx<=1;dx++){const yy=y+dy,xx=x+dx;if(yy<0||yy>=H||xx<0||xx>=W)continue;const s=src[yy*W+xx];if(grow&&s){v=1;break}if(!grow&&!s){v=0;break}}o[y*W+x]=v}return o};
  m=morph(morph(morph(morph(m,true),true),false),false);
  const seen=new Uint8Array(W*H);let best=null;const stack=[];
  for(let i=0;i<W*H;i++){if(!m[i]||seen[i])continue;
    let x0=W,x1=0,y0=H,y1=0,area=0;stack.length=0;stack.push(i);seen[i]=1;
    while(stack.length){const j=stack.pop();area++;const y=(j/W)|0,x=j-y*W;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      const nb=[j-1,j+1,j-W,j+W];for(const k of nb){if(k<0||k>=W*H||seen[k]||!m[k])continue;if((k===j-1&&x===0)||(k===j+1&&x===W-1))continue;seen[k]=1;stack.push(k)}}
    const w=x1-x0+1,h=y1-y0+1;if(w<18||h<18||area<60)continue;
    const ar=h/w,fill=area/(w*h);if(ar<.9||ar>2.4||fill<.08||fill>.95)continue;
    if(!best||area>best.area)best={x0,y0,x1,y1,area,w,h};
  }
  if(!best)return null;
  const p=.08;return{x:Math.max(0,(best.x0-best.w*p)/sc),y:Math.max(0,(best.y0-best.h*p)/sc),w:Math.min(src.width,(best.w*(1+2*p))/sc),h:Math.min(src.height,(best.h*(1+2*p))/sc)};
}
function cropTo(src,box,targetW){
  const k=targetW/box.w;const c=document.createElement("canvas");c.width=Math.round(box.w*k);c.height=Math.round(box.h*k);
  const g=c.getContext("2d");g.imageSmoothingQuality="high";g.drawImage(src,box.x,box.y,box.w,box.h,0,0,c.width,c.height);return c;
}
function grayContrast(canvas){
  const c=document.createElement("canvas"),g=c.getContext("2d");c.width=canvas.width;c.height=canvas.height;g.drawImage(canvas,0,0);
  const d=g.getImageData(0,0,c.width,c.height),a=d.data;const hist=new Uint32Array(256);
  for(let i=0;i<a.length;i+=4){const v=(a[i]*.3+a[i+1]*.59+a[i+2]*.11)|0;a[i]=a[i+1]=a[i+2]=v;hist[v]++}
  const n=a.length/4;let lo=0,hi=255,acc=0;for(let i=0;i<256;i++){acc+=hist[i];if(acc>n*.01){lo=i;break}}acc=0;for(let i=255;i>=0;i--){acc+=hist[i];if(acc>n*.01){hi=i;break}}
  const k=255/Math.max(1,hi-lo);for(let i=0;i<a.length;i+=4){const v=Math.min(255,Math.max(0,(a[i]-lo)*k));a[i]=a[i+1]=a[i+2]=v}
  g.putImageData(d,0,0);return c;
}
function plateColor(plate){ // dominant frame hue → kind
  const c=document.createElement("canvas");c.width=40;c.height=40;const g=c.getContext("2d");g.drawImage(plate,0,0,40,40);const d=g.getImageData(0,0,40,40).data;let bl=0,gr=0;
  for(let i=0;i<d.length;i+=4){const r=d[i]/255,gg=d[i+1]/255,b=d[i+2]/255;const mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),df=mx-mn;if(mx<.2||df/mx<.25)continue;let h=mx===r?((gg-b)/df)%6:mx===gg?(b-r)/df+2:(r-gg)/df+4;h*=60;if(h<0)h+=360;if(h>200&&h<260)bl++;else if(h>90&&h<180)gr++}
  return gr>bl*1.3?"가로등":bl>gr*1.3?"보안등":null;
}
function fuzzyDong(tokens){for(const d of DONGS_M){if(/가$/.test(d)&&!tokens.some(t=>t.includes(d.slice(0,4))))continue;const k=d.slice(0,2);if(tokens.some(t=>t.includes(k)||(t.length>=2&&d.includes(t.slice(0,2)))))return d}return null}
function knownRoads(){return [...new Set(S.lights.map(l=>l.road).filter(Boolean))]}
function fuzzyRoad(tokens){const rs=knownRoads();for(const r of rs){const k=r.replace(/(대로|로|길)$/,"");if(k.length>=2&&tokens.some(t=>t.includes(k)))return r}
  const t=tokens.find(t=>/^[가-힣]{2,6}(대로|로|길)$/.test(t));return t||null}
let ocrState={src:null,box:null};
function cancelScanPhoto(){scan.photoRun=(scan.photoRun||0)+1;scan.busy=false}
function beginScanPhoto(){
  const session=scan,run=(session.photoRun||0)+1;session.photoRun=run;session.busy=true;
  const current=()=>scan===session&&session.active&&session.photoRun===run;
  return {session,current,async wait(promise){const value=await promise;if(!current())throw new Error("scan-cancelled");return value},finish(){if(current())session.busy=false}};
}
async function ocrLabel(pic,file,manualBox,job){
  if(!job){if(scan.busy||!scan.active)return;job=beginScanPhoto()}if(!job.current())return;
  const state=ocrState;
  const say=t=>{if(!job.current())return;stageStatus(t);const b=$("#scanResult");if(b)b.innerHTML=""};
  try{
    let src=state.src;
    if(!src){const big=await job.wait(compressBlob(file,2400,.92));src=big.canvas;state.src=src}
    const found=manualBox||findPlate(src);const box=found||{x:src.width*.15,y:src.height*.15,w:src.width*.7,h:src.height*.7};state.box=box;
    const auto=!!found;showStage(src,box,"");
    const plate=cropTo(src,box,1000);
    if(manualBox){const g=plate.getContext("2d");const d=g.getImageData(0,0,plate.width,plate.height);const r=window.jsQR&&jsQR(d.data,plate.width,plate.height,{inversionAttempts:"attemptBoth"});if(r&&r.data&&parseCode(r.data)){scan.busy=false;onDecoded(r.data,"qr");return}}
    say(auto?"표찰 영역의 글자를 읽을 준비 중…":"표찰 위치를 자동으로 찾지 못해 가운데를 읽어요. 준비 중…");
    const w=await job.wait(getOcr(m=>{if(m.status==="loading language traineddata"||m.status==="loading tesseract core")say(`인식 엔진 내려받는 중 ${Math.round((m.progress||0)*100)}%`);else if(m.status==="recognizing text")say(`표찰 읽는 중 ${Math.round((m.progress||0)*100)}%`)}));
    const gray=grayContrast(plate);
    // 2) digits pass: biggest digit token wins
    await job.wait(w.setParameters({tessedit_pageseg_mode:"11",tessedit_char_whitelist:"0123456789-"}));
    const clean=x=>({t:x.text.replace(/[^\d-]/g,"").replace(/^-+|-+$/g,"").replace(/--+/g,"-"),h:x.bbox.y1-x.bbox.y0,c:x.confidence});
    const okTok=x=>/^\d{1,4}(-\d{1,3})?$/.test(x.t)&&!/^\d{3}-\d{4}$/.test(x.t)&&!/^\d{4}-\d{4}$/.test(x.t);
    let r1=await job.wait(w.recognize(gray));
    let toks=(r1.data.words||[]).map(clean).filter(okTok).sort((a,b)=>b.h-a.h);
    if(!toks.length||toks[0].h<plate.height*.06){ // very large or very small print: a second look at a different scale
      const r1b=await job.wait(w.recognize(grayContrast(cropTo(src,box,600))));
      const t2=(r1b.data.words||[]).map(clean).filter(okTok).map(x=>({...x,h:x.h*1000/600})).sort((a,b)=>b.h-a.h);
      if(t2.length&&(!toks.length||t2[0].h>toks[0].h))toks=t2;
    }
    const kindGuess=plateColor(plate);
    if(kindGuess==="가로등"||toks.some(x=>x.t.includes("-"))){
      // the 가로등 number sits in the middle band; single-line passes at a few scales read the bold hyphenated number better
      const votes={};await job.wait(w.setParameters({tessedit_pageseg_mode:"7"}));
      for(const tw of [700,1000,1400]){
        const mid=cropTo(src,{x:box.x+box.w*.12,y:box.y+box.h*.28,w:box.w*.88,h:box.h*.4},tw);
        const r2=await job.wait(w.recognize(grayContrast(mid)));const t=(r2.data.text||"").replace(/\s+/g,"").match(/\d{1,4}-\d{1,3}/);
        if(t)votes[t[0]]=(votes[t[0]]||0)+1+(r2.data.confidence||0)/100;
      }
      const best=Object.entries(votes).sort((a,b)=>b[1]-a[1])[0];
      if(best)toks.unshift({t:best[0],h:9999,c:best[1]});
      else toks=toks.filter(x=>x.t.includes("-")).concat(toks.filter(x=>!x.t.includes("-")));
    }
    const numTok=toks[0]?toks[0].t:"";
    // 3) Korean pass for dong / road name
    await job.wait(w.setParameters({tessedit_pageseg_mode:"11",tessedit_char_whitelist:""}));
    const r3=await job.wait(w.recognize(gray));
    const ktoks=(r3.data.words||[]).map(x=>x.text.replace(/[^가-힣]/g,"")).filter(t=>t.length>=2);
    let dong=fuzzyDong(ktoks),road=fuzzyRoad(ktoks);
    const hy=/^\d{1,4}-\d{1,3}$/.test(numTok);
    // the register often settles what OCR could not: a number that exists in exactly one dong / on exactly one road
    if(numTok&&!hy&&!dong){const c=S.lights.filter(l=>l.kind==="보안등"&&String(+l.num)===String(+numTok));if(c.length===1)dong=c[0].dong}
    if(hy&&!road){const [a,b]=numTok.split("-");const c=S.lights.filter(l=>l.kind==="가로등"&&String(+l.main)===String(+a)&&String(+l.sub)===String(+b));if(c.length===1&&c[0].road)road=c[0].road}
    const kind=hy?"가로등":kindGuess||(numTok?"보안등":null);
    let code=null;
    if(kind==="가로등"&&hy){const [a,b]=numTok.split("-");code={kind,road:road||"",main:a,sub:b}}
    else if(kind==="보안등"&&numTok&&dong)code={kind,dong,num:numTok.replace(/\D/g,"")};
    const n=$("#scanNote");if(n)n.textContent="체험 모드에서는 휴대폰 안에서 글자를 읽어요(기기 OCR). 번호를 꼭 확인하세요.";
    stageStatus(code?"읽었어요. 아래에서 확인하세요.":numTok?`번호 ${numTok}은(는) 읽었어요. 동 이름을 골라 주세요.`:"번호를 읽지 못했어요. 아래에서 직접 적거나 영역을 지정하세요.",false);
    showScanResult({code,kind,how:"photo",plate:plate.toDataURL("image/jpeg",.7),pick:{kind:kind||"보안등",num:numTok,dong:dong||"",road:road||"",auto},raw:""});
    if(code)toast("기기 OCR로 읽은 번호예요. 표찰과 맞는지 확인해 주세요.");
  }catch(e){
    if(!job.current())return;
    stageStatus("",false);
    showScanResult({code:null,raw:"기기 내 글자 인식을 불러오지 못했어요(네트워크 필요). 아래에서 번호를 직접 입력해 주세요.",how:"photo",pick:{kind:"보안등",num:"",dong:"",road:""}});
  }finally{job.finish()}
}
/* manual crop: drag a box on the photo */
function openManualCrop(){
  cancelScanPhoto();
  const src=ocrState.src;if(!src)return;
  const box=$("#scanResult");const maxW=Math.min(360,box.clientWidth-28);const k=maxW/src.width;
  box.innerHTML=`<div class="panel" style="margin-top:12px"><div class="muted">표찰이 들어가도록 사진 위에서 네모를 그려 주세요.</div>
    <div id="cropWrap" style="position:relative;width:${Math.round(src.width*k)}px;height:${Math.round(src.height*k)}px;margin:8px auto;touch-action:none;background:#000;border-radius:8px;overflow:hidden">
      <img src="${src.toDataURL("image/jpeg",.6)}" style="width:100%;height:100%;display:block;pointer-events:none" alt="">
      <div id="cropBox" style="position:absolute;border:2px solid var(--sodium);background:rgba(232,154,12,.18);display:none"></div></div>
    <details><summary>키보드로 영역 지정 (%)</summary><div class="grid2">${[["x","왼쪽",10],["y","위쪽",10],["w","너비",80],["h","높이",80]].map(([key,label,value])=>`<label class="f">${label}<input type="number" data-crop-value="${key}" min="0" max="100" value="${value}"></label>`).join("")}</div><button class="btn ghost sm" id="cropNumbers">입력한 영역 적용</button></details>
    <div class="split"><button class="btn sm" id="cropGo" disabled>이 영역 읽기</button><button class="btn ghost sm" id="cropCancel">취소</button></div></div>`;
  const wrap=$("#cropWrap"),cb=$("#cropBox");let s=null,cur=null;
  const pos=e=>{const r=wrap.getBoundingClientRect();return{x:Math.min(r.width,Math.max(0,e.clientX-r.left)),y:Math.min(r.height,Math.max(0,e.clientY-r.top))}};
  wrap.addEventListener("pointerdown",e=>{s=pos(e);wrap.setPointerCapture(e.pointerId);cb.style.display="block"});
  wrap.addEventListener("pointermove",e=>{if(!s)return;const p=pos(e);cur={x:Math.min(s.x,p.x),y:Math.min(s.y,p.y),w:Math.abs(p.x-s.x),h:Math.abs(p.y-s.y)};Object.assign(cb.style,{left:cur.x+"px",top:cur.y+"px",width:cur.w+"px",height:cur.h+"px"});$("#cropGo").disabled=cur.w<20||cur.h<20});
  wrap.addEventListener("pointerup",()=>{s=null});
  $("#cropNumbers").onclick=()=>{const get=key=>Math.max(0,Math.min(100,Number(box.querySelector(`[data-crop-value="${key}"]`).value)||0))/100;const x=get("x"),y=get("y"),w=Math.min(get("w"),1-x),h=Math.min(get("h"),1-y);cur={x:x*src.width*k,y:y*src.height*k,w:w*src.width*k,h:h*src.height*k};Object.assign(cb.style,{display:"block",left:cur.x+"px",top:cur.y+"px",width:cur.w+"px",height:cur.h+"px"});$("#cropGo").disabled=cur.w<20||cur.h<20;if(!$("#cropGo").disabled)$("#cropGo").focus()};
  $("#cropGo").onclick=()=>{if(!cur)return;ocrLabel(null,null,{x:cur.x/k,y:cur.y/k,w:cur.w/k,h:cur.h/k})};
  $("#cropCancel").onclick=()=>{showScanResult(scan.found||{code:null,how:"photo",raw:"",pick:{kind:"보안등",num:"",dong:"",road:""}})};
}
function confirmPick(){
  const kind=$("#pkKind").value,num=$("#pkNum").value.trim();
  let p=null;
  if(kind==="가로등"){const g=num.match(/^(\d{1,4})\s*-\s*(\d{1,3})$/);if(!g){toast("가로등 번호는 65-5 형식이에요.");return}p={kind,road:($("#pkRoad").value||"").trim(),main:g[1],sub:g[2]}}
  else{const n=num.replace(/\D/g,"");const d=$("#pkDong").value;if(!n||!d){toast("동 이름과 번호를 입력해 주세요.");return}p={kind,dong:d,num:n}}
  const prev=scan.found||{};showScanResult({...prev,code:p,kind,how:prev.how||"photo",raw:"",pick:null});
}

/* ---------- live plate recognition: watch the viewfinder for a plate frame, read it when it holds still ---------- */

const LIVE_AUTO=!(window.claude&&window.claude.use); // on-device OCR runs by itself; in the shared artifact Claude reads on a tap (sends a photo)
let live={last:null,stable:0,cool:0,t:0,reading:false,key:null,snap:null,box:null};
const liveCv=document.createElement("canvas");
function livePlateStep(v){
  if(!v.videoWidth)return;
  const W=v.videoWidth,H=v.videoHeight;if(liveCv.width!==W||liveCv.height!==H){liveCv.width=W;liveCv.height=H}
  const g=liveCv.getContext("2d",{willReadFrequently:true});g.drawImage(v,0,0,W,H);
  const box=findPlate(liveCv);
  drawPlateOv(v,box);
  if(!box){live.stable=0;live.last=null;liveHint(null);return}
  const big=box.w>=W*.14&&box.h>=H*.12;
  const same=live.last&&Math.abs(box.x+box.w/2-(live.last.x+live.last.w/2))<W*.05&&Math.abs(box.y+box.h/2-(live.last.y+live.last.h/2))<H*.06&&Math.abs(box.w-live.last.w)<box.w*.25;
  live.stable=same?live.stable+1:1;live.last=box;
  if(!big){liveHint("표찰이 보여요 — 조금 더 가까이");return}
  const ready=live.stable>=3&&performance.now()>live.cool;
  if(LIVE_AUTO){if(ready)liveRead(box);else liveHint(liveHas()?"읽었어요 · 다른 표찰로 옮기면 다시 읽어요":"표찰이 보여요 — 잠깐 멈춰 주세요")}
  else{liveHint(live.stable>=2?"표찰이 보여요":null);if(live.stable>=2&&!liveHas()){live.snap=snapFrame();live.box=box;$("#liveRes").innerHTML=`<div class="panel lres none"><div><b>표찰이 보여요</b><div class="muted">탭하면 사진을 보내 번호를 읽어요(처음엔 동의 창이 떠요).</div></div><button class="btn sm" data-livedetail="1">표찰 읽기</button></div>`}}
}
function liveHas(){const b=$("#liveRes");return !!(b&&b.innerHTML)}
function snapFrame(){const c=document.createElement("canvas");c.width=liveCv.width;c.height=liveCv.height;c.getContext("2d").drawImage(liveCv,0,0);return c}
function liveHint(t){const h=$("#camHint");if(!h||!scan.stream)return;if(/엔진 준비|읽는 중/.test(h.textContent)&&!t)return;if(t){h.textContent=t;h.dataset.live="1"}else if(h.dataset.live){h.textContent=LIVE_AUTO?"QR이나 표찰을 비춰 주세요 · 표찰은 틀이 잡히면 자동으로 읽어요":"QR이나 표찰을 비춰 주세요 · 표찰이 잡히면 '읽기'를 눌러요";delete h.dataset.live}}
function drawPlateOv(v,box){
  const c=$("#plateOv");if(!c)return;const cw=v.clientWidth,ch=v.clientHeight;if(!cw||!ch)return;
  if(c.width!==cw||c.height!==ch){c.width=cw;c.height=ch}
  const g=c.getContext("2d");g.clearRect(0,0,cw,ch);if(!box)return;
  // object-fit: cover → the frame is scaled to fill the element and centred
  const k=Math.max(cw/v.videoWidth,ch/v.videoHeight),ox=(v.videoWidth*k-cw)/2,oy=(v.videoHeight*k-ch)/2;
  const x=box.x*k-ox,y=box.y*k-oy,w=box.w*k,h=box.h*k;
  g.strokeStyle=live.stable>=3?"#E89A0C":"#fff";g.lineWidth=3;g.setLineDash(live.stable>=3?[]:[10,6]);
  const r=10;g.beginPath();g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h);g.stroke();
}
async function liveRead(box){
  if(live.reading||scan.busy)return;live.reading=true;
  const session=scan,state=live,run=scanCamRun,current=()=>scan===session&&session.active&&session.stream&&live===state&&scanCamRun===run;
  const wait=async p=>{const value=await p;if(!current())throw new Error("scan-cancelled");return value};
  const src=snapFrame();live.snap=src;live.box=box;
  const h=$("#camHint");
  try{
    const plate=cropTo(src,box,800);
    // a QR inside the plate frame beats OCR
    try{const d=plate.getContext("2d").getImageData(0,0,plate.width,plate.height);const r=window.jsQR&&jsQR(d.data,plate.width,plate.height,{inversionAttempts:"attemptBoth"});if(r&&r.data&&parseCode(r.data)){onLive(r.data);live.cool=performance.now()+2500;return}}catch(e){}
    if(h)h.textContent=ocrWorkers.eng?"표찰 읽는 중…":"표찰 인식 엔진 준비 중…";
    const w=await wait(getOcr(m=>{if(current()&&h&&(m.status==="loading language traineddata"||m.status==="loading tesseract core"))h.textContent=`표찰 인식 엔진 준비 중 ${Math.round((m.progress||0)*100)}%`},"eng"));
    if(h)h.textContent="표찰 읽는 중…";
    if(!scan.stream)return;
    const gray=grayContrast(plate);
    await wait(w.setParameters({tessedit_pageseg_mode:"11",tessedit_char_whitelist:"0123456789-"}));
    const clean=x=>({t:x.text.replace(/[^\d-]/g,"").replace(/^-+|-+$/g,"").replace(/--+/g,"-"),h:x.bbox.y1-x.bbox.y0,c:x.confidence});
    const okTok=x=>/^\d{1,4}(-\d{1,3})?$/.test(x.t)&&!/^\d{3}-\d{4}$/.test(x.t)&&!/^\d{4}-\d{4}$/.test(x.t);
    const r1=await wait(w.recognize(gray));
    let toks=(r1.data.words||[]).map(clean).filter(okTok).sort((a,b)=>b.h-a.h);
    const kindGuess=plateColor(plate);
    if(kindGuess==="가로등"||toks.some(x=>x.t.includes("-"))){
      await wait(w.setParameters({tessedit_pageseg_mode:"7"}));const votes={};
      for(const tw of [700,1100]){const mid=cropTo(src,{x:box.x+box.w*.12,y:box.y+box.h*.28,w:box.w*.88,h:box.h*.4},tw);const r2=await wait(w.recognize(grayContrast(mid)));const t=(r2.data.text||"").replace(/\s+/g,"").match(/\d{1,4}-\d{1,3}/);if(t)votes[t[0]]=(votes[t[0]]||0)+1+(r2.data.confidence||0)/100}
      const best=Object.entries(votes).sort((a,b)=>b[1]-a[1])[0];if(best)toks.unshift({t:best[0],h:9999,c:best[1]});
    }
    const numTok=toks[0]?toks[0].t:"";
    if(!scan.stream)return;
    if(!numTok){liveShow({num:"",kind:kindGuess,plate,cands:[],nearby:[]});return}
    const hy=/^\d{1,4}-\d{1,3}$/.test(numTok);const kind=hy?"가로등":kindGuess||"보안등";
    let {cands,nearby}=liveCands(numTok,kind);
    // several dongs share this number and GPS can't split them → one Korean pass for the dong name
    if(cands.length>1&&!scan.pos){const wk=await wait(getOcr(null,"kor+eng"));await wait(wk.setParameters({tessedit_pageseg_mode:"11",tessedit_char_whitelist:""}));const r3=await wait(wk.recognize(gray));const kt=(r3.data.words||[]).map(x=>x.text.replace(/[^가-힣]/g,"")).filter(t=>t.length>=2);const dong=fuzzyDong(kt);if(dong){const f=cands.filter(c=>c.dong===dong);if(f.length)cands=f}}
    liveShow({num:numTok,kind,plate,cands,nearby});
  }catch(e){
    if(!current())return;
    if(h)h.textContent="표찰 글자 인식을 불러오지 못했어요(네트워크 필요). QR을 비추거나 아래에서 사진으로 읽어 주세요.";
    live.cool=performance.now()+15000;
  }finally{state.reading=false;if(current()){if(performance.now()>state.cool)state.cool=performance.now()+4000;const hh=$("#camHint");if(hh&&/읽는 중|엔진 준비/.test(hh.textContent))liveHint(null)}}
}
// exact matches for the read number (same kind), nearest first; plus nearby lights whose number resembles it
function liveCands(tok,kind){
  const t=String(tok).trim(),digits=t.replace(/\D/g,"");
  let cands=numCands(t).filter(c=>!kind||c.kind===kind||(kind==="보안등"&&isPlateDong(c.kind)));
  let nearby=[];
  if(scan.pos){const dist=x=>distM(scan.pos,x);cands=cands.map(c=>({c,d:typeof c.lat==="number"?dist(c):1e9})).sort((a,b)=>a.d-b.d).map(x=>x.c);
    if(!cands.length||dist(cands[0])>60)nearby=S.lights.filter(x=>!x.removed&&typeof x.lat==="number"&&!cands.includes(x)&&(x.kind===kind||(kind==="보안등"&&isPlateDong(x.kind)))).map(x=>({x,d:dist(x)})).filter(o=>o.d<=120)
      .map(o=>{const cd=o.x.kind==="가로등"?`${o.x.main||""}${o.x.sub?"-"+o.x.sub:""}`:String(o.x.num||"");const cdd=cd.replace(/\D/g,"");const sim=cd===t?3:(cdd&&digits.length>=2&&(cdd.endsWith(digits)||cdd.startsWith(digits)||cdd.includes(digits)||(cdd.length>=2&&digits.includes(cdd))))?2:(o.x.kind==="가로등"&&/-/.test(t)&&cd.split("-")[1]===t.split("-")[1])?1:0;return{...o,sim}}).filter(o=>o.sim>0).sort((a,b)=>b.sim-a.sim||a.d-b.d).slice(0,3);}
  return{cands,nearby};
}
function liveShow({num,kind,plate,cands,nearby}){
  const ov=$("#liveRes");if(!ov)return;
  const key=`${kind}:${num}:${cands.map(c=>c.id).join(",")}`;
  if(!num){ov.innerHTML=`<div class="panel lres none"><span class="muted">표찰 번호를 읽지 못했어요 — 정면에서 조금 더 가까이. 계속 다시 읽어요.</span><button class="btn ghost sm" data-livedetail="1">자세히 읽기</button></div>`;live.key=null;live.cool=performance.now()+2500;return}
  const row=(c,d,hot)=>`<button class="lrow${hot?" hot":""}" data-livecand="${esc(c.id)}">${repThumb(c)?`<img class="rthumb" src="${esc(repThumb(c))}" alt="대표 사진" data-repconf="${esc(c.id)}" data-ctx="scan" style="width:44px;height:44px;object-fit:cover;border-radius:6px;flex:none">`:""}<span style="flex:1;min-width:0">${kindBadge(c.kind)}<b>${esc(c.code)}</b><small>${esc(c.address||c.dong||"")} · ${esc(c.status)}</small></span><span class="d">${typeof d==="number"?Math.round(d)+"m":""}</span></button>`;
  const dist=c=>scan.pos&&typeof c.lat==="number"?distM(scan.pos,c):null;
  const d0=cands.length?dist(cands[0]):null,d1=cands.length>1?dist(cands[1]):null;
  // confident when the number is unique, or the nearest match is right here and the next one is clearly elsewhere
  const one=cands.length===1?(d0==null||d0<=80):(d0!=null&&d0<=80&&(d1==null||d1>=200));
  const thumb=plate?`<img src="${cropTo(plate,{x:0,y:0,w:plate.width,h:plate.height},160).toDataURL("image/jpeg",.6)}" alt="">`:"";
  ov.innerHTML=`<div class="panel lres${one?" one":""}">`+thumb+(num?`<b style="font-size:16px">표찰 ${esc(num)}</b> <span class="chip">${esc(kind||"")} · 글자 인식</span>`:`<b style="font-size:15px">표찰 번호를 읽지 못했어요</b>`)
    +(one?`<div class="muted">${scan.pos?"근처에 이 번호는 하나뿐이에요":"대장에 이 번호는 하나예요"} · 표찰과 맞는지 확인하세요</div>`+row(cands[0],d0,true)+(cands.length>1?`<div class="muted" style="margin-top:6px">같은 번호의 다른 등</div>`+cands.slice(1,3).map(c=>row(c,dist(c))).join(""):"")
      :cands.length===1?`<div class="muted">대장의 이 번호는 현재 위치에서 ${Math.round(dist(cands[0]))}m 떨어져 있어요 — 표찰의 동 이름과 맞는지 확인하세요.</div>`+row(cands[0],dist(cands[0]))
      :cands.length?`<div class="muted">이 번호가 ${cands.length}곳에 있어요${scan.pos?" · 가까운 순":""}. 표찰의 동·도로명과 맞는 것을 고르세요.</div>`+cands.slice(0,3).map(c=>row(c,dist(c))).join("")+(cands.length>3?`<div class="muted">외 ${cands.length-3}곳 → 자세히 읽기</div>`:"")
      :num?`<div class="muted">${scan.pos?"근처 대장에 이 번호가 없어요.":"대장에 이 번호가 없어요."}${nearby.length?" 번호가 비슷한 근처 등:":""}</div>`:`<div class="muted">표찰을 정면에서 더 가까이 비추거나, 자세히 읽기를 눌러 주세요.</div>`)
    +(nearby.length?nearby.map(({x,d})=>row(x,d)).join(""):"")
    +`<div class="split" style="margin-top:8px"><button class="btn ghost sm" data-livedetail="1">자세히 읽기 · 직접 입력</button>${num&&!cands.length&&!nearby.length&&S.canWrite&&scan.ctx!=="report"?`<button class="btn ghost sm" data-livenew="${esc(num)}" data-kind="${esc(kind||"보안등")}">미등록으로</button>`:""}</div></div>`;
  if(key!==live.key&&navigator.vibrate)navigator.vibrate(one?[30,40,30]:20);live.key=key;
  live.cool=performance.now()+(one?6000:4000);
}
function onLiveCand(id){
  const c=byId(id);if(!c)return;
  if(!c.num&&c.kind!=="가로등"){stopCam(false);if(scan.ctx==="report"||scan.ctx==="inbox"){toast("표찰 없는 등이에요. 등을 열어 확인하세요.")}openLight(c.id);return}
  const code=plateRef(c);
  scan.found={code,kind:c.kind,how:"plate",raw:"",plate:live.snap&&live.box?cropTo(live.snap,live.box,480).toDataURL("image/jpeg",.7):null};
  stopCam(false);showScanResult(scan.found);
}
async function liveDetail(){
  const src=live.snap,box=live.box;if(!src){toast("표찰이 잡힌 뒤에 눌러 주세요.");return}
  const session=scan;
  stopCam(false);const lr=$("#liveRes");if(lr)lr.innerHTML="";
  if(LIVE_AUTO){ocrState.src=src;ocrState.box=box;await ocrLabel(null,null,box||undefined);return}
  // artifact: hand the frame to the photo path, where Claude reads the plate
  const blob=await new Promise(res=>src.toBlob(res,"image/jpeg",.92));
  if(scan!==session||!session.active||!blob)return;
  await readLabelPhoto(new File([blob],"plate.jpg",{type:"image/jpeg"}));
}
/* ---------- label scanner ---------- */
let scan={ctx:null,stream:null,raf:0,found:null,busy:false,sampleImg:false,liveKey:null,pos:null,active:false};
let scanCamRun=0;
function scanLocate(){if(!navigator.geolocation)return;const session=scan,box=$("#scanResult");navigator.geolocation.getCurrentPosition(p=>{if(scan!==session||!session.active||$("#scanResult")!==box)return;scan.pos={lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy};if(scan.found&&!lookup(scan.found.code))showScanResult(scan.found)},()=>{},{enableHighAccuracy:true,maximumAge:15000,timeout:8000})}
let sampleNs=null;
async function openScanner(ctx){
  cancelScanPhoto();stopCam(false);scan={ctx,stream:null,raf:0,found:null,busy:false,sampleImg:false,liveKey:null,active:true};ocrState={src:null,box:null};
  navRoute("scan:"+ctx,()=>openScanner(ctx));
  openSheet(`<div class="sheet-head"><div><h3 style="font-size:19px">표찰 스캔</h3><div class="muted">QR이나 표찰을 비추면 그 등이 화면 위에 바로 떠요. 표찰은 틀이 잡히면 자동으로 번호를 읽어요.</div></div><button class="x" aria-label="닫기" data-close>×</button></div>
    <div id="camPanel"><div class="panel" style="padding:0;overflow:hidden;position:relative;background:#000"><video id="cam" playsinline muted style="width:100%;max-height:52vh;display:block;object-fit:cover"></video>
      <canvas id="plateOv"></canvas><div class="reticle"></div><div id="camOv" class="ov"></div>
      <div id="camHint" class="muted" style="position:absolute;left:0;right:0;bottom:0;padding:8px 12px;background:rgba(0,0,0,.55);color:#fff;font-size:13px">카메라 준비 중…</div></div>
    <div id="liveRes"></div>
    <div class="split"><button class="btn ghost sm" id="scanStart">카메라 다시 켜기</button><button class="btn ghost sm" id="scanStop">카메라 끄기</button></div></div>
    <div id="photoStage" hidden><div class="stage"><canvas id="stageCanvas"></canvas></div><div id="stageStatus" class="muted stage-status" role="status" aria-live="polite" hidden></div>
      <div class="split"><button class="btn ghost sm" data-pick="scanPhotoLib">다른 사진 고르기</button><button class="btn ghost sm" data-pick="scanPhoto">다시 찍기</button><button class="btn ghost sm" id="camBack">카메라로 돌아가기</button></div></div>
    <div id="photoPick"><label class="f">또는 표찰 사진으로 읽기 <span class="muted" style="font-weight:400">(찍거나 앨범에서 골라요)</span></label>
    <div class="photo-in"><button type="button" class="btn ghost sm" data-pick="scanPhoto">사진 찍기</button><button type="button" class="btn ghost sm" data-pick="scanPhotoLib">앨범에서 선택</button><input type="file" id="scanPhoto" accept="image/*" capture="environment" hidden><input type="file" id="scanPhotoLib" accept="image/*" hidden><img id="scanPrev" alt="" hidden style="display:none"></div></div>
    <p class="muted" id="scanNote">${window.claude&&window.claude.use?"사진을 올리면 표찰 글자를 읽어요. 읽은 번호는 저장 전에 확인할 수 있어요.":"체험 모드는 휴대폰 안에서 글자를 읽어요. 처음엔 인식 데이터를 받느라 잠깐 걸리고, 읽은 번호는 저장 전에 확인하세요."}</p>
    <div id="scanResult" aria-live="polite"></div>`);
  const session=scan,current=()=>scan===session&&session.active;
  if(!sampleNs&&window.claude&&window.claude.use){claude.use("sample").then(async s=>{if(!current())return;sampleNs=s;try{const lim=s&&await s.limits();if(!current())return;session.sampleImg=!!(lim&&lim.images)}catch(e){}if(!current())return;const n=$("#scanNote");if(n&&!session.sampleImg)n.textContent="이 화면에서는 사진 인식을 쓸 수 없어요. QR 스캔이나 직접 입력을 이용하세요."}).catch(()=>{})}
  scan.active=true; // openSheet released the previous screen's camera (sheetLeave) — this screen owns it now
  scanLocate();
  // PC: no rear camera to aim at a plate — reading a photo is the main path, the webcam stays off until asked for
  if(DEV.field)startCam();else{const h=$("#camHint");if(h)h.innerHTML=`PC에서는 <b>표찰 사진 파일</b>로 읽어요. 아래에서 사진을 고르세요. <button type="button" class="btn sm" data-camstart>웹캠 켜기</button>`}
  if(LIVE_AUTO)setTimeout(()=>{if(!current()||!session.stream)return;getOcr(m=>{const h=$("#camHint");if(!current()||!h||!session.stream||ocrWorkers.eng||live.reading)return;if(m.status==="loading language traineddata"||m.status==="loading tesseract core")h.textContent=`표찰 인식 엔진 준비 중 ${Math.round((m.progress||0)*100)}% · QR은 지금도 읽어요`},"eng").then(()=>{if(!current())return;const h=$("#camHint");if(h&&session.stream&&!live.reading&&/엔진 준비/.test(h.textContent))h.textContent="QR이나 표찰을 비춰 주세요 · 표찰은 틀이 잡히면 자동으로 읽어요"}).catch(()=>{})},600);
}
/* Camera failures say what actually happened: no camera, permission refused, or the camera busy in another app. */
function camErrorText(e){const n=e&&e.name||"";return n==="NotFoundError"||n==="OverconstrainedError"||n==="DevicesNotFoundError"?"이 기기에 카메라가 없어요.":n==="NotAllowedError"||n==="PermissionDeniedError"||n==="SecurityError"?"카메라 권한이 없어요. 브라우저 주소창의 사이트 설정에서 카메라를 허용하세요.":n==="NotReadableError"||n==="TrackStartError"?"다른 앱이 카메라를 쓰고 있어요.":"카메라를 켜지 못했어요."}
async function startCam(){
  cancelScanPhoto();
  stopCam(false);scan.liveKey=null;const o=$("#camOv");if(o)o.className="ov";const lr=$("#liveRes");if(lr)lr.innerHTML="";
  {const cp=$("#camPanel"),st=$("#photoStage"),pk=$("#photoPick");if(cp)cp.hidden=false;if(st)st.hidden=true;if(pk)pk.hidden=false}
  const v=$("#cam"),hint=$("#camHint");if(!v||!scan.active)return;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){hint.textContent="이 기기에서는 카메라를 쓸 수 없어요. 아래에서 사진으로 읽어 주세요.";return}
  const run=scanCamRun,session=scan,current=()=>scan===session&&session.active&&scanCamRun===run&&$("#cam")===v;
  let stream;
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1920}},audio:false});
    if(!current()){stopMediaStream(stream);return}session.stream=stream;v.srcObject=stream;await v.play();
    if(!current()){stopMediaStream(stream);return}hint.textContent=LIVE_AUTO?"QR이나 표찰을 비춰 주세요 · 표찰은 틀이 잡히면 자동으로 읽어요":"QR이나 표찰을 비춰 주세요 · 표찰이 잡히면 '읽기'를 눌러요";live={last:null,stable:0,cool:0,t:0,reading:false,key:null,snap:null,box:null};
    const c=document.createElement("canvas"),g=c.getContext("2d",{willReadFrequently:true});
    /* QR: about 7 reads a second, not every frame — a full-size jsQR pass takes ~190 ms on a low-end phone and every-frame
       decoding froze the preview. The phone's own detector (BarcodeDetector) is used where it exists; jsQR reads a
       480 px centre square otherwise. */
    let det=null;try{if("BarcodeDetector"in window)det=new BarcodeDetector({formats:["qr_code"]})}catch(e){det=null}
    let qrAt=0,qrBusy=false;
    const tick=()=>{
      if(!current()||session.stream!==stream)return;
      if(v.readyState>=2){
        const now=performance.now();
        if(!qrBusy&&now-qrAt>140){qrAt=now;
          if(det){qrBusy=true;det.detect(v).then(cs=>{const r=cs&&cs[0];if(r&&r.rawValue&&current())onLive(r.rawValue)}).catch(()=>{det=null}).finally(()=>{qrBusy=false})}
          else if(window.jsQR){const src=Math.min(v.videoWidth,v.videoHeight,640),s=Math.min(src,480);c.width=c.height=s;
            g.drawImage(v,(v.videoWidth-src)/2,(v.videoHeight-src)/2,src,src,0,0,s,s);
            const d=g.getImageData(0,0,s,s);const r=jsQR(d.data,s,s,{inversionAttempts:"dontInvert"});
            if(r&&r.data)onLive(r.data)}}
        if(now-live.t>220&&!scan.busy&&!live.reading){live.t=now;livePlateStep(v)}
      }
      scan.raf=requestAnimationFrame(tick);
    };
    scan.raf=requestAnimationFrame(tick);
  }catch(e){stopMediaStream(stream);if(!current())return;if(session.stream===stream)session.stream=null;v.srcObject=null;hint.textContent=camErrorText(e)+" 아래에서 사진으로 읽어 주세요."}
}
function stopCam(updateHint=true){
  scanCamRun++;
  cancelAnimationFrame(scan.raf);
  stopMediaStream(scan.stream);scan.stream=null;
  const v=$("#cam");if(v)v.srcObject=null;
  const pc=$("#plateOv");if(pc)pc.getContext("2d").clearRect(0,0,pc.width,pc.height);
  const h=$("#camHint");if(h&&updateHint)h.textContent="카메라가 꺼져 있어요";
}
function onLive(text){
  const p=parseCode(text);const key=p?`${p.lightId||""}:${labelText(p)}`:"raw:"+text;
  if(scan.liveKey===key)return;scan.liveKey=key;
  const ov=$("#camOv");if(!ov)return;
  const pole=parsePole(text);
  if(!p){ov.className="ov show st-점검필요";ov.innerHTML=`<b style="font-size:15px">표찰 번호를 못 찾았어요</b><div class="muted" style="word-break:break-all">${esc(String(text).slice(0,120))}</div>`;return}
  const l=lookup(p);scan.found={code:p,pole,kind:p.kind,raw:text,how:"qr"};
  const rOpen=l?S.reports.filter(r=>r.lightId===l.id&&r.status!=="완료").length:0;
  const due=l&&isDue(l);
  ov.className="ov show "+(l?`st-${l.status}`:"st-수리중");
  ov.innerHTML=l?`${kindBadge(l.kind)}<b>${esc(l.code)}</b> <span class="chip">${esc(l.status)}</span>
    <div class="muted">${esc(l.kind||"가로등")} · ${esc(l.lampType||"")} · ${esc(l.address)}</div>
    <div class="muted">마지막 점검 ${fmtD(l.lastInspected)}${due?" · <span style='color:var(--sodium)'>점검주기 경과</span>":""}${rOpen?` · <span style='color:#FFB4A8'>미처리 신고 ${rOpen}건</span>`:""}</div>
    ${l.poleNo?`<div class="muted">전주 ${esc(l.poleNo)}</div>`:""}
    <div class="split" style="margin-top:8px">${scan.ctx==="report"?`<button class="btn sm" data-apply="report">신고 양식에 넣기</button>`:scan.ctx==="inbox"?`<button class="btn sm" data-apply="inbox">신고 접수 양식에 넣기</button>`:`<button class="btn sm" data-apply="open">${scan.ctx==="inspect"?"이 등 점검하기":"이 등 열기"}</button>`}</div>`
  :`<b>${esc(labelText(p))}</b> <span class="chip">미등록 ${esc(p.kind)}</span><div class="muted">대장에 없는 번호예요.</div>
    <div class="split" style="margin-top:8px">${scan.ctx==="report"?`<button class="btn sm" data-apply="report">신고 양식에 넣기</button>`:scan.ctx==="inbox"?`<button class="btn sm" data-apply="inbox">신고 접수 양식에 넣기</button>`:S.canWrite?`<button class="btn sm" data-apply="register">신규 등록</button>`:""}</div>`;
  if(navigator.vibrate)navigator.vibrate(30);
}
function onDecoded(text,how){
  stopCam(false);
  const p=parseCode(text),pole=parsePole(text);
  showScanResult({code:p,pole,raw:text,how});
}
// every registered light that carries this number, whatever the dong or road — for the chooser
function numCands(tok){
  const t=String(tok||"").trim();if(!t)return[];
  const g=t.match(/^(\d{1,4})-(\d{1,3})$/);
  if(g)return S.lights.filter(l=>l.kind==="가로등"&&nrm(l.main)===nrm(g[1])&&nrm(l.sub)===nrm(g[2])&&!l.removed);
  const n=nrm(t.replace(/\D/g,""));if(!n)return[];
  return S.lights.filter(l=>!l.removed&&((isPlateDong(l.kind)&&nrm(l.num)===n)||(l.kind==="가로등"&&nrm(l.main)===n&&!l.sub)));
}
function showScanResult(r){
  scan.found=r;const box=$("#scanResult");if(!box)return;
  const l=lookup(r.code);
  let cands=!l&&r.pick&&r.pick.num?numCands(r.pick.num):[];
  // with a GPS fix, rank by distance and add nearby lights whose number resembles what was read (close-up shots often lose a digit)
  const tok=r.pick&&r.pick.num?String(r.pick.num).replace(/\s/g,""):"";let nearby=[];
  if(scan.pos&&!l){
    const dist=x=>distM(scan.pos,x);cands=cands.map(c=>({c,d:dist(c)})).sort((a,b)=>a.d-b.d).map(x=>x.c);
    if(tok){const digits=tok.replace(/\D/g,"");const kindWant=r.kind||r.pick.kind;
      nearby=S.lights.filter(x=>!x.removed&&typeof x.lat==="number"&&!cands.includes(x)&&(!kindWant||x.kind===kindWant||!KINDS.includes(kindWant))).map(x=>({x,d:dist(x)})).filter(o=>o.d<=120)
        .map(o=>{const cd=(x=>x.kind==="가로등"?`${x.main||""}${x.sub?"-"+x.sub:""}`:String(x.num||""))(o.x);const cdd=cd.replace(/\D/g,"");
          const sim=cd===tok?3:(digits&&(cdd.endsWith(digits)||cdd.startsWith(digits)||(digits.length>=2&&cdd.includes(digits))))?2:(o.x.kind==="가로등"&&/-/.test(tok)&&cd.split("-")[1]===tok.split("-")[1])?1:0;return{...o,sim}})
        .filter(o=>o.sim>0).sort((a,b)=>b.sim-a.sim||a.d-b.d).slice(0,6);}
  }
  const isCodeless=!r.code;
  box.innerHTML=`<div class="panel" style="margin-top:12px;border-left:5px solid ${isCodeless?"var(--warn)":l?"var(--ok)":"var(--fix)"}">
    <h3>${r.how==="qr"?"QR에서 읽음":r.how==="plate"?"표찰에서 읽음(글자 인식)":"사진에서 읽음"}</h3>
    ${r.code?`<div style="font-size:22px;font-weight:700">${esc(labelText(r.code))} <span class="muted" style="font-size:14px">${esc(r.code.kind)}${r.code.kind==="가로등"&&!r.code.road?" · 도로명 없음":""}</span></div>`:cands.length?`<div style="font-size:22px;font-weight:700">${esc(r.pick.num)} <span class="muted" style="font-size:14px">동 이름은 못 읽었어요</span></div>`:`<div>표찰 번호를 찾지 못했어요.</div>`}
    ${!r.code&&cands.length?`<div class="muted">번호 ${esc(r.pick.num)}이(가) ${cands.length}곳에 있어요. ${scan.pos?"가까운 순이에요. ":""}표찰의 동 이름과 맞는 것을 고르세요.</div><div class="list" style="margin-top:6px">${cands.slice(0,8).map(c=>`<button class="row st-${esc(c.status)}" data-cand="${esc(c.id)}"><span class="pole"></span><span class="body">${kindBadge(c.kind)}<span class="code">${esc(c.code)}</span><span class="addr" style="display:block">${esc(c.address)}</span></span><span class="meta"><span class="chip">${esc(c.status)}</span>${scan.pos?`<span class="muted" style="display:block;font-size:11px;margin-top:3px">${Math.round(distM(scan.pos,c))}m</span>`:""}</span></button>`).join("")}${cands.length>8?`<div class="muted">외 ${cands.length-8}곳 — 아래에서 동을 골라 확인하세요</div>`:""}</div>`:""}
    ${!l&&nearby.length?`<div class="muted" style="margin-top:8px">현재 위치 근처에서 번호가 비슷한 등이에요${tok?` (읽은 값 ${esc(tok)})`:""}. 표찰과 맞으면 고르세요.</div><div class="list" style="margin-top:6px">${nearby.map(({x,d})=>`<button class="row st-${esc(x.status)}" data-cand="${esc(x.id)}"><span class="pole"></span><span class="body">${kindBadge(x.kind)}<span class="code">${esc(x.code)}</span><span class="addr" style="display:block">${esc(x.address)}</span></span><span class="meta"><span class="chip">${esc(x.status)}</span><span class="muted" style="display:block;font-size:11px;margin-top:3px">${Math.round(d)}m</span></span></button>`).join("")}</div>`:""}
    ${!l&&!cands.length&&!nearby.length&&r.pick&&r.pick.num&&!scan.pos?`<div class="muted" style="margin-top:6px">위치 권한을 허용하면 근처 등 중에서 고를 수 있어요.</div>`:""}
    ${r.pole?`<div class="muted">한전 전주번호 ${esc(r.pole)}</div>`:""}
    ${r.code?(l?`<div class="muted">${kindBadge(l.kind)}대장에 있는 등이에요 · ${esc(l.dong)} · ${esc(l.address)} · <span class="chip st-${esc(l.status)}">${esc(l.status)}</span></div>`:`<div class="muted">대장에 없는 번호예요. 신규 등록으로 이어갈 수 있어요.</div>`):""}
    ${r.raw&&!r.code?`<div class="muted" style="word-break:break-all;margin-top:4px">읽은 내용: ${esc(String(r.raw).slice(0,160))}</div>`:""}
    ${r.plate?`<div style="display:flex;gap:10px;align-items:flex-start;margin-top:8px"><img src="${r.plate}" alt="인식한 표찰 영역" style="width:96px;border-radius:6px;border:1px solid var(--line)"><div class="muted">${r.pick&&r.pick.auto===false?"표찰을 자동으로 찾지 못했어요. ":""}${r.code?"이 영역에서 읽었어요. 틀리면 아래에서 고치세요.":"이 영역에서 번호를 읽지 못했어요. 표찰을 보고 직접 적거나 영역을 지정하세요."}<div class="split" style="margin-top:6px"><button class="btn ghost sm" id="cropManual">영역 직접 지정</button></div></div></div>`:""}
    ${r.pick?`<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 8px">
        <div><label class="f" for="pkKind" style="margin-top:0">종류</label><select class="f-in" id="pkKind">${KINDS.map(k=>`<option ${k===r.pick.kind?"selected":""}>${k}</option>`).join("")}</select></div>
        <div><label class="f" for="pkNum" style="margin-top:0">번호</label><input class="f-in" id="pkNum" value="${esc(r.pick.num)}" placeholder="${r.pick.kind==="가로등"?"65-5":"642"}"></div>
        <div id="pkDongBox" ${r.pick.kind==="가로등"?"hidden":""}><label class="f" for="pkDong">동 이름</label><select class="f-in" id="pkDong"><option value="">선택</option>${DONGS.map(d=>`<option ${d===r.pick.dong?"selected":""}>${d}</option>`).join("")}</select></div>
        <div id="pkRoadBox" ${r.pick.kind==="가로등"?"":"hidden"}><label class="f" for="pkRoad">도로명</label><input class="f-in" id="pkRoad" list="roadList" value="${esc(r.pick.road)}" placeholder="지호로"><datalist id="roadList">${knownRoads().map(x=>`<option value="${esc(x)}">`).join("")}</datalist></div>
      </div>
      <div class="split"><button class="btn sm" id="pkGo">${r.code?"수정한 번호로 확인":"이 번호로 확인"}</button></div></div>`:""}
    <div class="split">
      ${r.code&&l&&scan.ctx==="inspect"?`<button class="btn" data-apply="open">이 등 점검하기</button>`:""}
      ${r.code&&l&&scan.ctx==="admin"?`<button class="btn" data-apply="open">이 등 열기</button>`:""}
      ${r.code&&!l&&S.canWrite&&scan.ctx!=="report"?`<button class="btn" data-apply="register">미등록 양식에 넣기</button>${scan.pos?`<button class="btn ghost" data-apply="quick">현재 위치로 바로 저장</button>`:""}`:""}
      ${r.code&&scan.ctx==="report"?`<button class="btn sodium" data-apply="report">신고 양식에 넣기</button>`:""}
      ${r.code&&scan.ctx==="inbox"?`<button class="btn sodium" data-apply="inbox">신고 접수 양식에 넣기</button>`:""}
      ${r.code&&!l&&scan.ctx==="inspect"&&S.canWrite?`<button class="btn ghost" data-apply="register">신규 등록</button>`:""}
      <button class="btn ghost" id="scanStart">다시 스캔</button>
    </div></div>`;
  box.scrollIntoView({behavior:"smooth",block:"nearest"});
}
function applyScan(what){
  const r=scan.found;if(!r||!r.code)return;
  const p=r.code,txt=labelText(p),l=lookup(p);
  if(what==="open"){if(!l)return;stopCam(false);openLight(l.id);return}
  if(what==="quick"){if(!scan.pos){toast("위치를 아직 못 잡았어요.");return}const id=newIdFor(p);if(byId(id)){toast("이미 저장된 번호예요.");return}
    const rec={code:txt,dong:p.dong||(DONGS.includes(p.road)?p.road:""),kind:p.kind,num:p.num||null,road:p.road||null,main:p.main||null,sub:p.sub||null,poleNo:r.pole||null,address:"",lampType:"",status:"정상",lastInspected:null,reg:"미등록",lat:scan.pos.lat,lng:scan.pos.lng,acc:Math.round(scan.pos.acc||0),photo:r.plate||null,foundAt:Date.now(),foundBy:S.me||null,updatedAt:Date.now(),note:"표찰 스캔에서 바로 저장"};
    if(!rec.dong){const near=S.lights.filter(x=>typeof x.lat==="number").map(x=>({x,d:distM(scan.pos,x)})).sort((a,b)=>a.d-b.d)[0];if(near)rec.dong=near.x.dong}
    write(()=>db.doc("lights/"+id).set(rec),`${txt}을(를) 미등록으로 저장했어요. 관리 현황에서 확인하세요.`).then(ok=>{if(ok){closeSheet(true);S.tab="admin";render();openAdminSection("pend")}});return}
  // Sheet replacements keep the current history entry; a late history.back must not close the new form.
  stopCam(false);closeSheet(what==="inbox"||scan.ctx==="inbox"||what==="register");
  if(what==="inbox"||scan.ctx==="inbox"){S.tab="admin";render();openAdminSection("inbox");const x=$("#ibNum");if(x){x.value=txt;x.dataset.lightId=p.lightId||(l&&l.id)||"";x.dataset.lightCode=txt.trim()}toast(`${txt} 번호를 넣었어요.`);return}
  if(what==="report"){S.tab="report";render();$("#rNum").value=p.kind==="가로등"?txt:p.num;if(p.dong)$("#rDong").value=p.dong;else if(l)$("#rDong").value=l.dong;$("#rLoc").focus();toast(`${txt} 번호를 넣었어요.`);return}
  if(what==="register"){S.tab="admin";render();openAdminSection("reg");const d=$("#nDong");if(!d){toast("등록 권한이 없어요.");return}
    $("#nNoPlate").checked=false;["nNum","nRoad"].forEach(x=>{const el=$("#"+x);if(el)el.disabled=false});
    $("#nKind").value=p.kind;$("#nNum").value=p.kind==="가로등"?`${p.main}-${p.sub}`:p.num;$("#nNum").placeholder=p.kind==="가로등"?"65-5":"642";$("#nRoadBox").hidden=p.kind!=="가로등";if(p.road)$("#nRoad").value=p.road;if(p.dong)d.value=p.dong;if(r.pole)$("#nPole").value=r.pole;
    $("#nAddr").scrollIntoView({behavior:"smooth",block:"center"});$("#nAddr").focus();toast(`${txt} 번호를 넣었어요. ${p.kind==="가로등"?"행정동과 ":""}위치를 적고 등록하세요.`)}
}
/* photo stage: shown instead of the camera once a photo is chosen */
function showStage(src,box,status){
  const cp=$("#camPanel"),st=$("#photoStage");if(!cp||!st)return;
  cp.hidden=true;st.hidden=false;const pk=$("#photoPick");if(pk)pk.hidden=true;
  const c=$("#stageCanvas");const maxW=st.clientWidth||340;const k=Math.min(1,maxW/src.width,(window.innerHeight*.42)/src.height);
  c.width=Math.round(src.width*k);c.height=Math.round(src.height*k);c.style.width=c.width+"px";c.style.height=c.height+"px";
  const g=c.getContext("2d");g.drawImage(src,0,0,c.width,c.height);
  if(box){g.strokeStyle="#E89A0C";g.lineWidth=3;g.setLineDash([8,5]);g.strokeRect(box.x*k,box.y*k,box.w*k,box.h*k);g.setLineDash([]);
    g.fillStyle="rgba(0,0,0,.35)";g.fillRect(0,0,c.width,box.y*k);g.fillRect(0,(box.y+box.h)*k,c.width,c.height-(box.y+box.h)*k);g.fillRect(0,box.y*k,box.x*k,box.h*k);g.fillRect((box.x+box.w)*k,box.y*k,c.width-(box.x+box.w)*k,box.h*k)}
  stageStatus(status);
  st.scrollIntoView({behavior:"smooth",block:"start"});
}
function stageStatus(t,spin=true){const s=$("#stageStatus");if(!s)return;s.innerHTML=t?`${spin?'<span class="spin"></span>':""}${esc(t)}`:"";s.hidden=!t}
function backToCam(){const cp=$("#camPanel"),st=$("#photoStage");if(cp)cp.hidden=false;if(st)st.hidden=true;const r=$("#scanResult");if(r)r.innerHTML="";startCam()}
async function readLabelPhoto(file){
  if(scan.busy){toast("아직 앞 사진을 읽는 중이에요.");return}
  if(!scan.active)return;
  const job=beginScanPhoto(),state=ocrState;stopCam(false);
  const box=$("#scanResult");if(box)box.innerHTML="";
  let src;
  try{const big=await job.wait(compressBlob(file,2400,.92));src=big.canvas;state.src=src}
  catch(e){if(job.current())showScanResult({code:null,raw:`이 사진 파일을 열 수 없어요(${file.type||"형식 미상"}). 카메라로 바로 찍거나 JPG로 올려 주세요.`,how:"photo",pick:{kind:"보안등",num:"",dong:"",road:""}});job.finish();return}
  const plateBox=findPlate(src);state.box=plateBox;
  showStage(src,plateBox,plateBox?"표찰을 찾았어요. QR 확인 중…":"표찰 틀을 자동으로 찾지 못했어요. 사진 전체를 읽어요…");
  // 1) QR: plate crop first (small QRs decode better after cropping), then the whole photo
  try{
    const tries=[];if(plateBox){tries.push(cropTo(src,plateBox,1000));tries.push(cropTo(src,plateBox,1600))}
    const whole=cropTo(src,{x:0,y:0,w:src.width,h:src.height},Math.min(1600,src.width));tries.push(whole);
    for(const c of tries){const d=c.getContext("2d").getImageData(0,0,c.width,c.height);const r=window.jsQR&&jsQR(d.data,c.width,c.height,{inversionAttempts:"attemptBoth"});if(r&&r.data&&parseCode(r.data)){scan.busy=false;stageStatus("QR에서 읽었어요",false);onDecoded(r.data,"qr");return}}
  }catch(e){}
  // 2) demo mode → on-device OCR
  if(!window.claude||!window.claude.use){await ocrLabel(null,file,plateBox||undefined,job);return}
  // 3) shared link → Claude reads the plate (send the crop at full detail, plus the whole photo for context)
  try{if(!sampleNs)sampleNs=await job.wait(claude.use("sample"));const lim=await job.wait(sampleNs.limits());job.session.sampleImg=!!(lim&&lim.images);job.session.maxImg=lim&&lim.images?lim.images.maxCount:1}catch(e){}
  if(!job.current())return;
  if(!sampleNs||!scan.sampleImg){job.finish();showScanResult({code:null,raw:"이 계정/화면에서는 사진 인식을 쓸 수 없어요. 아래에서 번호를 직접 입력해 주세요.",how:"photo",pick:{kind:"보안등",num:"",dong:"",road:""}});return}
  stageStatus("AI가 표찰을 읽는 중… (처음이면 사진 전송 동의 창이 떠요)");
  try{
    const toBlob=c=>new Promise(res=>c.toBlob(b=>res(b),"image/jpeg",.85));
    const imgs=[];
    if(plateBox)imgs.push(await job.wait(toBlob(cropTo(src,plateBox,1000))));
    if(!plateBox||(scan.maxImg||1)>=2)imgs.push(await job.wait(toBlob(cropTo(src,{x:0,y:0,w:src.width,h:src.height},Math.min(1200,src.width)))));
    const plateUrl=plateBox?cropTo(src,plateBox,480).toDataURL("image/jpeg",.7):null;
    const out=await job.wait(sampleNs.json(`사진은 한국 광주광역시 동구의 가로등 또는 보안등 기둥입니다.${plateBox?" 첫 번째 사진은 표찰만 잘라 확대한 것이고, 두 번째가 있다면 전체 장면입니다.":""} 기둥에 붙은 관리 표찰을 읽어 주세요. 표찰은 두 종류입니다.
1) 가로등 표찰(초록색 머리띠에 "가로등", 왼쪽에 파란 세로 띠 "관리번호"): 도로명(예: 지호로)과 그 아래 큰 숫자 "번호-가지번호"(예: 65-5)가 있습니다. 도로명이 없는 옛 표찰은 숫자만(예: 140-8) 있습니다. 이때 kind="가로등", road="지호로"(없으면 null), num="65-5".
2) 보안등 표찰(파란색, "보안등 고장신고"): 동 이름(${DONGS.join(", ")} 중 하나)과 그 아래 큰 숫자가 있습니다. 예: 산수동 642, 충장로5가 030. 이때 kind="보안등", dong="산수동", num="642".
표찰의 전화번호(608-xxxx 등)는 번호가 아니니 무시하세요. 현수막·광고의 숫자도 무시하세요.
3) 한국전력 전주번호판(흰색, "위험"): 숫자4자리+영문1자+숫자3자리 형식(예: 9792C742) → pole.
반드시 아래 JSON 하나만 출력하세요. 못 읽은 항목은 null로 두세요.
{"kind": "가로등"|"보안등"|null, "dong": string|null, "road": string|null, "num": string|null, "pole": string|null, "confidence": "high"|"low"}`,{images:imgs,modelTier:"quick"}));
    const dn=out&&typeof out.dong==="string"?out.dong.replace(/\s/g,""):"";
    const dong=DONGS.find(d=>d===dn)||DONGS_M.find(d=>dn&&d.length>=3&&!/가$/.test(d)&&dn.startsWith(d.replace(/동$/,"")));
    const numRaw=out&&out.num?String(out.num).trim():"";
    const pole=parsePole(out&&out.pole||"");
    let code=null;
    const g=numRaw.match(/^(\d{1,4})\s*-\s*(\d{1,3})$/);
    const road=out&&typeof out.road==="string"?out.road.replace(/\s/g,""):"";
    if(g&&out.kind!=="보안등")code={kind:"가로등",road,main:g[1],sub:g[2]};
    else{const n=numRaw.replace(/\D/g,"");if(dong&&n)code={kind:"보안등",dong,num:n};else if(g)code={kind:"가로등",road,main:g[1],sub:g[2]}}
    const kind=code?code.kind:(out&&out.kind||"보안등");
    stageStatus(code?"읽었어요. 아래에서 확인하세요.":"번호를 읽지 못했어요.",false);
    showScanResult({code,pole,kind,how:"photo",plate:plateUrl,raw:code?"":`인식 결과: ${JSON.stringify(out)}`,pick:{kind,num:code?(code.kind==="가로등"?`${code.main}-${code.sub}`:code.num):numRaw,dong:dong||"",road:road||"",auto:!!plateBox}});
    if(out&&out.confidence==="low"&&code)toast("표찰이 흐려 번호가 틀릴 수 있어요. 확인해 주세요.");
  }catch(e){
    if(!job.current())return;
    const code=e&&e.code;
    const msg=code==="not_granted"?"사진 인식에 동의하지 않아 번호를 읽지 못했어요. 아래에서 직접 입력해 주세요.":code==="rate_limited"?"요청이 많아요. 잠시 후 다시 시도해 주세요.":code==="image_rejected"||code==="images_unavailable"?"이 사진 형식은 보낼 수 없어요. 카메라로 바로 찍은 JPG로 다시 시도해 주세요.":`사진에서 표찰을 읽지 못했어요. 더 가까이서 다시 찍어 주세요.${code?` (${code})`:""}`;
    stageStatus("",false);
    showScanResult({code:null,raw:msg,how:"photo",pick:{kind:"보안등",num:"",dong:"",road:""}});
  }finally{job.finish()}
}
document.addEventListener("change",e=>{if(e.target.id==="scanPhoto"||e.target.id==="scanPhotoLib"){const f=e.target.files&&e.target.files[0];if(f)readLabelPhoto(f)}});
const _close=closeSheet;closeSheet=function(fromHistory){S.asec=null;repConfirmClose();posCheckStop();cancelScanPhoto();scan.active=false;stopCam(false);stopTilt();arStop();if(pt.on&&!$("#ptSumm")){ptReset()}if(gmap)cleanupLightingReviewMap();_close(fromHistory)};

initializeOperations();
render();
try{if(localStorage.getItem("dg-near")==="1"){S.near=false;nearToggle()}}catch(e){}
boot().then(async()=>{await DGIntegration.ready();idbGet("roads").then(r=>{if(!S.fbError&&roadLoadSequence===0&&roadCacheUsable(r)){ROADS=r;adongIndex();render()}})}).catch(e=>toast("앱 초기화를 마치지 못했어요: "+e.message));
