import type { Win11MousePadConfig } from '../types/bridge';

function toCrlf(text: string): string {
  return text.replace(/\r?\n/g, '\r\n');
}

function escapeCSharpVerbatim(text: string): string {
  return text.replace(/"/g, '""');
}

export function buildPhoneMousePadHtml(
  safeSensitivity: string,
  hoverChecked: boolean,
  edgeGuardDefault: boolean
): string {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover" />
<meta name="theme-color" content="#0b0f19" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<link rel="manifest" href="/manifest.json" />
<link rel="icon" type="image/svg+xml" href="/icon.svg" />
<title>BookPen 트랙패드</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
html,body{height:100%;width:100%;overflow:hidden;background:#0b0f19;color:#f1f5f9;font-family:system-ui,-apple-system,sans-serif;overscroll-behavior:none}
#app{display:flex;flex-direction:column;width:100%;height:100%;background:#0b0f19;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
body.soft-land #app{position:fixed;top:0;left:0;width:100vh;height:100vw;transform-origin:top left;transform:rotate(90deg) translateY(-100%);padding:0}
header{height:44px;padding:0 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;border-bottom:1px solid rgba(148,163,184,0.12)}
.top-l{display:flex;align-items:center;gap:7px;min-width:0}
.dot{width:7px;height:7px;border-radius:50%;background:#f59e0b;flex-shrink:0}
.dot.ok{background:#10b981}
.dot.err{background:#ef4444}
.brand{font-weight:600;font-size:13px;letter-spacing:-0.01em;color:#e2e8f0;white-space:nowrap}
.top-r{display:flex;align-items:center;gap:6px;flex-shrink:0}
.btn{height:30px;padding:0 10px;border-radius:8px;border:1px solid rgba(148,163,184,0.18);background:rgba(30,41,59,0.75);color:#cbd5e1;font-size:12px;font-weight:500;white-space:nowrap;touch-action:manipulation;cursor:pointer}
.btn:active{background:#334155;color:#fff}
.btn.on{background:#1d4ed8;border-color:#2563eb;color:#fff}
.btn.alert{background:#1d4ed8;border-color:#3b82f6;color:#fff}
#mcBar{display:none;align-items:center;justify-content:space-between;gap:8px;padding:7px 12px;background:#1e3a8a;color:#eff6ff;font-size:12px;flex-shrink:0}
#mcBar.show{display:flex}
.ws{flex:1;padding:10px 10px 8px;min-height:0;display:flex;position:relative}
#pad{flex:1;position:relative;border-radius:16px;border:1px solid rgba(148,163,184,0.14);background:#101726;touch-action:none;user-select:none;-webkit-user-select:none;background-image:radial-gradient(rgba(148,163,184,0.14) 1px,transparent 0);background-size:24px 24px;overflow:hidden;transition:border-color 120ms ease}
#pad.hover-on{border-color:rgba(59,130,246,0.65)}
#pad.drag-on{border-color:#10b981;box-shadow:inset 0 0 0 2px rgba(16,185,129,0.4)}
#pad.edge-l{box-shadow:inset 10px 0 14px -4px rgba(59,130,246,0.8)}
#pad.edge-r{box-shadow:inset -10px 0 14px -4px rgba(59,130,246,0.8)}
#pad.edge-t{box-shadow:inset 0 10px 14px -4px rgba(59,130,246,0.8)}
#pad.edge-b{box-shadow:inset 0 -10px 14px -4px rgba(59,130,246,0.8)}
#cue{position:absolute;inset:16px;pointer-events:none;display:flex;align-items:center;justify-content:center;text-align:center;color:rgba(148,163,184,0.48);font-size:12px;line-height:1.5;transition:opacity 240ms ease}
#cue.hide{opacity:0}
#toast{position:absolute;top:12px;left:50%;transform:translateX(-50%);pointer-events:none;padding:4px 10px;border-radius:6px;background:rgba(15,23,42,0.86);color:#cbd5e1;font-size:11px;opacity:0;transition:opacity 150ms ease;white-space:nowrap}
#toast.show{opacity:1}
.btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0 10px 10px;flex-shrink:0}
button.mb{height:48px;border-radius:12px;border:1px solid rgba(148,163,184,0.14);background:#151e30;color:#e2e8f0;font-size:13px;font-weight:600;touch-action:manipulation;cursor:pointer}
button.mb:active{background:#1d4ed8;border-color:#2563eb;color:#fff}
#sheet{position:absolute;inset:0;z-index:20;display:none;align-items:flex-end;justify-content:center;background:rgba(2,6,23,0.58)}
#sheet.open{display:flex}
.panel{width:100%;max-width:460px;background:#111827;border-top:1px solid rgba(148,163,184,0.2);border-radius:18px 18px 0 0;padding:16px;display:flex;flex-direction:column;gap:12px}
.p-head{display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:600;color:#f8fafc}
.row{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px;color:#cbd5e1;min-height:32px}
.row small{display:block;font-size:11px;color:#64748b;margin-top:1px}
.row input[type=checkbox]{width:18px;height:18px;accent-color:#2563eb;flex-shrink:0}
.row input[type=range]{width:136px;accent-color:#2563eb}
.p-sep{height:1px;background:rgba(148,163,184,0.12)}
.p-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
@media (orientation:landscape){
  header{height:38px;padding:0 12px}
  .ws{padding:6px 10px 6px}
  .btns{padding:0 10px 8px}
  button.mb{height:40px;font-size:12px}
  #sheet{align-items:center}
  .panel{border-radius:16px;border:1px solid rgba(148,163,184,0.2);max-height:92%;overflow-y:auto}
}
body.soft-land header{height:38px}
body.soft-land .ws{padding:6px 10px 6px}
body.soft-land .btns{padding:0 10px 8px}
body.soft-land button.mb{height:40px;font-size:12px}
body.soft-land #sheet{align-items:center}
body.soft-land .panel{border-radius:16px;border:1px solid rgba(148,163,184,0.2);max-height:92%;overflow-y:auto}
</style>
</head>
<body>
<div id="app">
  <header>
    <div class="top-l"><span id="dot" class="dot"></span><span class="brand">BookPen</span></div>
    <div class="top-r">
      <button id="bEsc" class="btn" type="button" aria-label="PC로 커서 복귀">PC 복귀</button>
      <button id="bRot" class="btn" type="button" aria-label="가로 세로 전환">가로</button>
      <button id="bSet" class="btn" type="button" aria-label="트랙패드 설정">설정</button>
    </div>
  </header>
  <div id="mcBar">
    <span>커서가 폰으로 넘어왔습니다</span>
    <button id="bEscBar" class="btn on" type="button">PC로 복귀</button>
  </div>
  <div class="ws">
    <div id="pad" role="application" aria-label="터치 트랙패드">
      <div id="cue">1탭 좌클릭 · 2손가락 스크롤/우클릭 · 더블탭 끌기 드래그</div>
      <div id="toast"></div>
    </div>
  </div>
  <div class="btns">
    <button id="bL" class="mb" type="button">좌클릭</button>
    <button id="bR" class="mb" type="button">우클릭</button>
  </div>
  <div id="sheet" role="dialog" aria-label="트랙패드 설정">
    <div class="panel" id="panel">
      <div class="p-head">
        <span>트랙패드 설정</span>
        <button id="bClose" class="btn" type="button">닫기</button>
      </div>
      <label class="row">
        <span>감도 <strong id="snv" style="color:#f8fafc;font-weight:600;margin-left:4px">${safeSensitivity}x</strong></span>
        <input id="sn" type="range" min="0.6" max="3.6" step="0.1" value="${safeSensitivity}" />
      </label>
      <label class="row">
        <span>PC 화면 가두기<small>삼성 멀티 컨트롤 이탈 방지</small></span>
        <input id="gd" type="checkbox"${edgeGuardDefault ? ' checked' : ''} />
      </label>
      <label class="row">
        <span>끝 자동 밀기<small>가장자리에서 계속 이동</small></span>
        <input id="em" type="checkbox" checked />
      </label>
      <div class="p-sep"></div>
      <label class="row">
        <span>S펜 호버 이동<small>부가 기능 · 띄워서 커서 이동</small></span>
        <input id="hv" type="checkbox"${hoverChecked ? ' checked' : ''} />
      </label>
      <label class="row">
        <span>S펜 전용 잠금<small>손가락 터치 무시</small></span>
        <input id="po" type="checkbox" />
      </label>
      <div class="p-sep"></div>
      <div class="p-actions">
        <button id="bDrag" class="btn" type="button" style="height:38px">드래그 잠금</button>
        <button id="bFull" class="btn" type="button" style="height:38px">전체화면</button>
      </div>
    </div>
  </div>
</div>
<script>
const pad=document.getElementById('pad'),cue=document.getElementById('cue'),toast=document.getElementById('toast');
const dot=document.getElementById('dot'),mcBar=document.getElementById('mcBar');
const bEsc=document.getElementById('bEsc'),bEscBar=document.getElementById('bEscBar');
const bRot=document.getElementById('bRot'),bSet=document.getElementById('bSet'),bClose=document.getElementById('bClose');
const sheet=document.getElementById('sheet'),panel=document.getElementById('panel');
const sn=document.getElementById('sn'),snv=document.getElementById('snv');
const gd=document.getElementById('gd'),em=document.getElementById('em'),hv=document.getElementById('hv'),po=document.getElementById('po');
const bDrag=document.getElementById('bDrag'),bFull=document.getElementById('bFull');
const bL=document.getElementById('bL'),bR=document.getElementById('bR');

let ws=null,wsOpen=false,q=[],tm=null,toastTm=null;
let dragLock=false,autoDrag=false,dragClutchTm=null;
let lp=null,dn=null,lt=0,wakeLock=null,softLand=false,touched=false;
const touches=new Map();
let twoF={on:false,t0:0,midY:0,moved:0,velY:0,tLast:0};
let scrollMom=0;
let edge={on:false,nx:0.5,ny:0.5};

function vib(p){if(navigator.vibrate)try{navigator.vibrate(p);}catch(_){}}
function showToast(msg){
  toast.textContent=msg;toast.classList.add('show');
  if(toastTm)clearTimeout(toastTm);
  toastTm=setTimeout(()=>toast.classList.remove('show'),1100);
}

function makeOneEuro(minCut,beta){
  let xp=null,dxp=0,tp=null;
  const alpha=(cut,dt)=>{const tau=1/(2*Math.PI*cut);return 1/(1+tau/dt);};
  return {
    reset(){xp=null;dxp=0;tp=null;},
    filter(v,t){
      if(xp===null||tp===null){xp=v;dxp=0;tp=t;return v;}
      const dt=Math.max(1,t-tp)/1000;tp=t;
      const dx=(v-xp)/dt;
      const ad=alpha(1.0,dt);
      const dxh=ad*dx+(1-ad)*dxp;dxp=dxh;
      const cut=minCut+beta*Math.abs(dxh);
      const a=alpha(cut,dt);
      xp=a*v+(1-a)*xp;
      return xp;
    }
  };
}
const fx=makeOneEuro(1.2,0.045),fy=makeOneEuro(1.2,0.045);

function toPadPt(ev){
  if(softLand)return {x:ev.clientY,y:window.innerWidth-ev.clientX};
  return {x:ev.clientX,y:ev.clientY};
}

function toEdgeNorm(ev){
  const r=pad.getBoundingClientRect();
  if(softLand){
    return {
      nx:(ev.clientY-r.top)/Math.max(1,r.height),
      ny:1-(ev.clientX-r.left)/Math.max(1,r.width)
    };
  }
  return {
    nx:(ev.clientX-r.left)/Math.max(1,r.width),
    ny:(ev.clientY-r.top)/Math.max(1,r.height)
  };
}

async function reqWakeLock(){
  if('wakeLock' in navigator&&!wakeLock){
    try{wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null;});}catch(_){}
  }
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reqWakeLock();});

function syncRotBtn(){
  const nativeLand=window.innerWidth>window.innerHeight;
  if(nativeLand&&softLand){
    softLand=false;
    document.body.classList.remove('soft-land');
  }
  const isLand=nativeLand||softLand;
  bRot.textContent=isLand?'세로':'가로';
  bRot.classList.toggle('on',softLand);
}
window.addEventListener('resize',syncRotBtn);
syncRotBtn();

bRot.addEventListener('click',async()=>{
  reqWakeLock();
  const nativeLand=window.innerWidth>window.innerHeight;
  if(softLand){
    softLand=false;
    document.body.classList.remove('soft-land');
    syncRotBtn();
    showToast('세로 모드');
    return;
  }
  if(nativeLand){
    try{
      if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock('portrait');
      else if(screen.orientation&&screen.orientation.unlock)screen.orientation.unlock();
    }catch(_){}
    syncRotBtn();
    return;
  }
  let locked=false;
  try{
    if(!document.fullscreenElement&&document.documentElement.requestFullscreen){
      await document.documentElement.requestFullscreen();
      bFull.classList.add('on');bFull.textContent='창 모드';
    }
    if(screen.orientation&&screen.orientation.lock){
      await screen.orientation.lock('landscape');
      locked=true;
    }
  }catch(_){}
  if(!locked&&window.innerWidth<=window.innerHeight){
    softLand=true;
    document.body.classList.add('soft-land');
    showToast('가로 모드');
  }
  syncRotBtn();
});

bFull.addEventListener('click',async()=>{
  reqWakeLock();
  try{
    if(!document.fullscreenElement){
      await document.documentElement.requestFullscreen();
      bFull.classList.add('on');bFull.textContent='창 모드';
    }else{
      await document.exitFullscreen();
      bFull.classList.remove('on');bFull.textContent='전체화면';
    }
  }catch(_){}
});

bSet.addEventListener('click',()=>{sheet.classList.add('open');});
bClose.addEventListener('click',()=>{sheet.classList.remove('open');});
sheet.addEventListener('click',e=>{if(e.target===sheet)sheet.classList.remove('open');});
panel.addEventListener('click',e=>e.stopPropagation());

sn.addEventListener('input',()=>{snv.textContent=parseFloat(sn.value).toFixed(1)+'x';});
gd.addEventListener('change',()=>{
  send(gd.checked?'G,1':'G,0',true);
  showToast(gd.checked?'PC 화면 가두기 켜짐':'PC 화면 가두기 꺼짐');
});

function triggerEscapeToPc(){
  mcBar.classList.remove('show');
  bEsc.classList.remove('alert');
  send('ESC',true);
  vib(14);
  showToast('PC 중앙으로 커서 복귀');
}
bEsc.addEventListener('click',triggerEscapeToPc);
bEscBar.addEventListener('click',triggerEscapeToPc);

function connectWs(){
  try{
    const proto=location.protocol==='https:'?'wss://':'ws://';
    ws=new WebSocket(proto+location.host+'/ws');
    ws.onopen=()=>{
      wsOpen=true;
      dot.className='dot ok';
      ws.send(gd.checked?'G,1':'G,0');
    };
    ws.onclose=()=>{wsOpen=false;dot.className='dot';setTimeout(connectWs,1800);};
    ws.onerror=()=>{wsOpen=false;};
  }catch(_){wsOpen=false;}
}
connectWs();

function flush(){
  tm=null;
  if(!q.length)return;
  const body=q.join('\\n');
  q=[];
  if(wsOpen&&ws&&ws.readyState===1){ws.send(body);return;}
  fetch('/m',{method:'POST',body:body})
    .then(r=>{if(r.ok&&!wsOpen)dot.className='dot ok';})
    .catch(()=>{dot.className='dot err';});
}
function send(line,now){
  if(wsOpen&&ws&&ws.readyState===1&&(now||q.length===0)){
    if(q.length){const b=q.join('\\n')+'\\n'+line;q=[];ws.send(b);}
    else ws.send(line);
    return;
  }
  q.push(line);
  if(now||q.length>=5)flush();
  else if(!tm)tm=setTimeout(flush,8);
}

function appleAccel(dx,dy,dt){
  const s=parseFloat(sn.value)||1.6;
  const sp=Math.hypot(dx,dy)/Math.max(1,dt);
  let g=1.0;
  if(sp<0.15)g=0.6+(sp/0.15)*0.35;
  else if(sp<0.85)g=0.95+Math.pow((sp-0.15)/0.7,1.25)*1.3;
  else g=Math.min(4.2,2.25+Math.pow(sp-0.85,0.85)*1.45);
  return {dx:dx*s*g,dy:dy*s*g};
}

function setEdgeState(ev,on){
  if(!on||!em.checked||!ev){
    edge.on=false;
    pad.classList.remove('edge-l','edge-r','edge-t','edge-b');
    return;
  }
  const n=toEdgeNorm(ev);
  edge={on:true,nx:n.nx,ny:n.ny};
  pad.classList.toggle('edge-l',n.nx<0.10);
  pad.classList.toggle('edge-r',n.nx>0.90);
  pad.classList.toggle('edge-t',n.ny<0.10);
  pad.classList.toggle('edge-b',n.ny>0.90);
}

let lastFrameTs=performance.now();
function edgeAndMomentumLoop(now){
  const dt=Math.min(40,Math.max(4,now-lastFrameTs));
  lastFrameTs=now;
  if(em.checked&&edge.on&&!twoF.on){
    const s=parseFloat(sn.value)||1.6;
    const maxV=760*Math.min(2.0,Math.max(0.6,s/1.4));
    let vx=0,vy=0;
    if(edge.nx<0.10){const d=(0.10-edge.nx)/0.10;vx=-maxV*(0.28+0.72*d*d);}
    else if(edge.nx>0.90){const d=(edge.nx-0.90)/0.10;vx=maxV*(0.28+0.72*d*d);}
    if(edge.ny<0.10){const d=(0.10-edge.ny)/0.10;vy=-maxV*(0.28+0.72*d*d);}
    else if(edge.ny>0.90){const d=(edge.ny-0.90)/0.10;vy=maxV*(0.28+0.72*d*d);}
    if(vx!==0||vy!==0){
      send('M,'+(vx*dt/1000).toFixed(2)+','+(vy*dt/1000).toFixed(2),false);
    }
  }
  if(Math.abs(scrollMom)>24&&!twoF.on){
    const dtSec=dt/1000;
    const dy=scrollMom*dtSec;
    scrollMom=scrollMom*Math.exp(-5.2*dtSec);
    if(Math.abs(dy)>=0.5)send('W,'+Math.round(dy*4.5),false);
    if(Math.abs(scrollMom)<=24)scrollMom=0;
  }
  requestAnimationFrame(edgeAndMomentumLoop);
}
requestAnimationFrame(edgeAndMomentumLoop);

function noteMultiControlMouse(){
  mcBar.classList.add('show');
  bEsc.classList.add('alert');
}

pad.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'){noteMultiControlMouse();return;}
  if(po.checked&&e.pointerType==='touch')return;
  if(!touched){touched=true;cue.classList.add('hide');}
  mcBar.classList.remove('show');
  bEsc.classList.remove('alert');
  reqWakeLock();
  try{pad.setPointerCapture(e.pointerId);}catch(_){}
  scrollMom=0;
  const now=e.timeStamp||performance.now();
  const pt=toPadPt(e);
  touches.set(e.pointerId,{x:pt.x,y:pt.y});

  if(touches.size>=2){
    const pts=Array.from(touches.values());
    twoF={on:true,t0:now,midY:(pts[0].y+pts[1].y)/2,moved:0,velY:0,tLast:now};
    dn=null;
    setEdgeState(null,false);
    return;
  }

  if(dragClutchTm){clearTimeout(dragClutchTm);dragClutchTm=null;}
  else if(!hv.checked&&!dragLock&&lt&&now-lt<=280){
    autoDrag=true;
    pad.classList.add('drag-on');
    send('LD',true);
    vib(10);
  }

  fx.reset();fy.reset();
  const isPen=e.pointerType==='pen';
  const sx=isPen?fx.filter(pt.x,now):pt.x;
  const sy0=isPen?fy.filter(pt.y,now):pt.y;
  lp={x:sx,y:sy0,t:now,id:e.pointerId};
  dn={t:now,dist:0,barrel:Boolean(e.buttons&32),isPen:isPen};
  setEdgeState(e,true);
});

pad.addEventListener('pointermove',e=>{
  if(e.pointerType==='mouse'){noteMultiControlMouse();return;}
  if(po.checked&&e.pointerType==='touch')return;

  if(touches.has(e.pointerId)){
    const pt=toPadPt(e);
    touches.set(e.pointerId,{x:pt.x,y:pt.y});
    if(twoF.on&&touches.size>=2){
      const pts=Array.from(touches.values());
      const midY=(pts[0].y+pts[1].y)/2;
      const now=e.timeStamp||performance.now();
      const dy=midY-twoF.midY;
      const dt=Math.max(4,now-twoF.tLast);
      twoF.midY=midY;twoF.tLast=now;twoF.moved+=Math.abs(dy);
      if(Math.abs(dy)>=0.8){
        twoF.velY=(dy/dt)*1000;
        send('W,'+Math.round(dy*4.5),false);
      }
      return;
    }
  }

  const list=e.getCoalescedEvents?e.getCoalescedEvents():[e];
  const events=list.length?list:[e];
  for(let i=0;i<events.length;i++){
    const ev=events[i];
    const now=ev.timeStamp||performance.now();
    const pt=toPadPt(ev);
    const isContact=dn!==null&&lp&&lp.id===e.pointerId;
    const isHover=!isContact&&e.pointerType==='pen'&&hv.checked;
    pad.classList.toggle('hover-on',isHover);

    if(isContact)setEdgeState(ev,true);

    if(!isContact&&!isHover){
      fx.reset();fy.reset();
      lp={x:pt.x,y:pt.y,t:now,id:e.pointerId};
      continue;
    }

    const barrelHeld=Boolean(ev.buttons&32)||(dn&&dn.barrel);
    if(isHover&&barrelHeld){
      lp={x:pt.x,y:pt.y,t:now,id:e.pointerId};
      fx.reset();fy.reset();
      continue;
    }

    const useFilter=isHover||e.pointerType==='pen';
    const cx=useFilter?fx.filter(pt.x,now):pt.x;
    const cy=useFilter?fy.filter(pt.y,now):pt.y;

    if(!lp||lp.id!==e.pointerId){
      lp={x:cx,y:cy,t:now,id:e.pointerId};
      continue;
    }
    const rdx=cx-lp.x,rdy=cy-lp.y,dt=Math.max(1,now-lp.t);
    lp={x:cx,y:cy,t:now,id:e.pointerId};

    if(dn){
      dn.dist+=Math.hypot(rdx,rdy);
      if(ev.buttons&32)dn.barrel=true;
    }

    if(hv.checked&&isContact&&dn&&dn.isPen&&(now-dn.t)<=95&&dn.dist<=6)continue;

    if(hv.checked&&isContact&&dn&&dn.isPen&&!dn.barrel&&!dragLock&&!autoDrag&&dn.dist>6){
      autoDrag=true;
      pad.classList.add('drag-on');
      send('LD',true);
      vib(12);
    }

    if(Math.abs(rdx)<0.08&&Math.abs(rdy)<0.08)continue;
    const m=appleAccel(rdx,rdy,dt);
    send('M,'+m.dx.toFixed(2)+','+m.dy.toFixed(2),false);
  }
});

function finishPointer(e){
  if(e&&e.pointerType==='mouse')return;
  if(e)touches.delete(e.pointerId);
  setEdgeState(null,false);

  if(twoF.on){
    if(touches.size===0){
      const now=performance.now();
      if(now-twoF.t0<=260&&twoF.moved<14){
        send('RC',true);vib([10,20,10]);
      }else if(Math.abs(twoF.velY)>60){
        scrollMom=twoF.velY;
      }
      twoF.on=false;
    }
    dn=null;lp=null;
    return;
  }

  if(autoDrag){
    if(!hv.checked){
      dragClutchTm=setTimeout(()=>{
        dragClutchTm=null;autoDrag=false;
        pad.classList.remove('drag-on');
        send('LU',true);
      },350);
    }else{
      autoDrag=false;pad.classList.remove('drag-on');
      send('LU',true);
    }
    dn=null;lp=null;fx.reset();fy.reset();
    return;
  }
  if(!dn)return;
  const now=performance.now(),dur=now-dn.t;
  if(dur<=260&&dn.dist<=10){
    if(dn.barrel){send('RC',true);vib([10,20,10]);}
    else if(now-lt<=340){send('DC',true);lt=0;vib([10,20,10]);}
    else{send('LC',true);lt=now;vib(8);}
  }
  dn=null;lp=null;fx.reset();fy.reset();
}
pad.addEventListener('pointerup',finishPointer);
pad.addEventListener('pointercancel',finishPointer);
pad.addEventListener('pointerleave',()=>{pad.classList.remove('hover-on');setEdgeState(null,false);lp=null;fx.reset();fy.reset();});
pad.addEventListener('contextmenu',e=>e.preventDefault());

bL.addEventListener('click',()=>{send('LC',true);vib(8);});
bR.addEventListener('click',()=>{send('RC',true);vib([10,20,10]);});
bDrag.addEventListener('click',()=>{
  dragLock=!dragLock;
  bDrag.classList.toggle('on',dragLock);
  pad.classList.toggle('drag-on',dragLock);
  bDrag.textContent=dragLock?'드래그 해제':'드래그 잠금';
  send(dragLock?'LD':'LU',true);
  vib(12);
  sheet.classList.remove('open');
  showToast(dragLock?'드래그 잠금 켜짐':'드래그 잠금 해제');
});
</script>
</body>
</html>`;
}

export function generateWindowsMousePadBat(config: Win11MousePadConfig): string {
  const localPort = Math.max(1024, Math.min(65535, Math.round(config.localPort || 8765)));
  const safeSens = Math.min(4.0, Math.max(0.5, Number(config.mouseSensitivity) || 1.6)).toFixed(1);
  const edgeGuardDefault = config.edgeGuard !== false;
  const padHtmlEscaped = escapeCSharpVerbatim(
    buildPhoneMousePadHtml(safeSens, config.hoverEnabled, edgeGuardDefault)
  );

  const script = `@echo off
cd /d "%~dp0"
set "BP_FILE=%~f0"
if /i "%~1"=="--run" goto :RUN
net session >nul 2>&1
if %errorlevel%==0 goto :RUN
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { Start-Process -FilePath $env:BP_FILE -ArgumentList '--run' -Verb RunAs } catch { exit 1 }"
if %errorlevel%==0 exit /b
:RUN
powershell -NoProfile -ExecutionPolicy Bypass -Command "$c=[IO.File]::ReadAllText($env:BP_FILE,[Text.Encoding]::UTF8); $m='#PS_'+'START'; $s=$c.Substring($c.IndexOf($m)+$m.Length); Invoke-Expression $s"
echo.
pause
exit /b
#PS_START
$ErrorActionPreference = 'Stop'
$port = ${localPort}
$ruleName = "BookPen MousePad TCP $port"

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($isAdmin) {
  try {
    netsh advfirewall firewall delete rule name="$ruleName" | Out-Null
    netsh advfirewall firewall add rule name="$ruleName" dir=in action=allow protocol=TCP localport=$port profile=any | Out-Null
  } catch {}
}

$csharp = @'
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

public static class BookPenMouseServer
{
    const uint INPUT_MOUSE = 0;
    const uint INPUT_KEYBOARD = 1;
    const uint MOUSEEVENTF_MOVE = 0x0001;
    const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
    const uint MOUSEEVENTF_LEFTUP = 0x0004;
    const uint MOUSEEVENTF_RIGHTDOWN = 0x0008;
    const uint MOUSEEVENTF_RIGHTUP = 0x0010;
    const uint MOUSEEVENTF_WHEEL = 0x0800;
    const uint MOUSEEVENTF_ABSOLUTE = 0x8000;
    const uint KEYEVENTF_KEYUP = 0x0002;
    const ushort VK_CONTROL = 0x11;
    const int SM_CXSCREEN = 0;
    const int SM_CYSCREEN = 1;
    const int SM_XVIRTUALSCREEN = 76;
    const int SM_YVIRTUALSCREEN = 77;
    const int SM_CXVIRTUALSCREEN = 78;
    const int SM_CYVIRTUALSCREEN = 79;

    [StructLayout(LayoutKind.Sequential)]
    struct POINT
    {
        public int X;
        public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct INPUT
    {
        public uint type;
        public INPUTUNION U;
    }

    [StructLayout(LayoutKind.Explicit)]
    struct INPUTUNION
    {
        [FieldOffset(0)] public MOUSEINPUT mi;
        [FieldOffset(0)] public KEYBDINPUT ki;
        [FieldOffset(0)] public HARDWAREINPUT hi;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct MOUSEINPUT
    {
        public int dx;
        public int dy;
        public uint mouseData;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct KEYBDINPUT
    {
        public ushort wVk;
        public ushort wScan;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct HARDWAREINPUT
    {
        public uint uMsg;
        public ushort wParamL;
        public ushort wParamH;
    }

    [DllImport("user32.dll", SetLastError = true)]
    static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    [DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();

    [DllImport("user32.dll")]
    static extern bool GetCursorPos(out POINT lpPoint);

    [DllImport("user32.dll")]
    static extern bool SetCursorPos(int X, int Y);

    [DllImport("user32.dll")]
    static extern bool ClipCursor(IntPtr lpRect);

    [DllImport("user32.dll")]
    static extern int GetSystemMetrics(int nIndex);

    static readonly object MouseLock = new object();
    static volatile bool GuardEdge = ${edgeGuardDefault ? 'true' : 'false'};
    static double RemX = 0.0;
    static double RemY = 0.0;
    static long EventCount = 0;
    static int WsClients = 0;
    static string LastAction = "idle";
    static string LastClientIp = "-";
    static byte[] PadHtmlBytes;
    static byte[] HostHtmlBytes;
    static byte[] ManifestBytes;
    static byte[] IconSvgBytes;

    static void Emit(uint flags, int dx, int dy, int mouseData)
    {
        INPUT[] arr = new INPUT[1];
        arr[0].type = INPUT_MOUSE;
        arr[0].U.mi.dx = dx;
        arr[0].U.mi.dy = dy;
        arr[0].U.mi.mouseData = unchecked((uint)mouseData);
        arr[0].U.mi.dwFlags = flags;
        arr[0].U.mi.time = 0;
        arr[0].U.mi.dwExtraInfo = IntPtr.Zero;
        SendInput(1, arr, Marshal.SizeOf(typeof(INPUT)));
    }

    static void EscapeToPc()
    {
        lock (MouseLock)
        {
            ClipCursor(IntPtr.Zero);
            int sw = GetSystemMetrics(SM_CXSCREEN);
            int sh = GetSystemMetrics(SM_CYSCREEN);
            int cx = sw > 0 ? sw / 2 : 960;
            int cy = sh > 0 ? sh / 2 : 540;

            INPUT[] k = new INPUT[2];
            k[0].type = INPUT_KEYBOARD;
            k[0].U.ki.wVk = VK_CONTROL;
            k[1].type = INPUT_KEYBOARD;
            k[1].U.ki.wVk = VK_CONTROL;
            k[1].U.ki.dwFlags = KEYEVENTF_KEYUP;
            SendInput(2, k, Marshal.SizeOf(typeof(INPUT)));

            SetCursorPos(cx, cy);
            Emit(MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE, 32768, 32768, 0);
            Emit(MOUSEEVENTF_MOVE, 2, 0, 0);
            Emit(MOUSEEVENTF_MOVE, -2, 0, 0);
            RemX = 0.0;
            RemY = 0.0;
            LastAction = "return_pc";
        }
    }

    static void MoveRelative(double dx, double dy)
    {
        lock (MouseLock)
        {
            double tx = dx + RemX;
            double ty = dy + RemY;
            int ix = (int)Math.Round(tx);
            int iy = (int)Math.Round(ty);
            RemX = tx - ix;
            RemY = ty - iy;
            if (ix == 0 && iy == 0) return;

            if (GuardEdge)
            {
                int vx = GetSystemMetrics(SM_XVIRTUALSCREEN);
                int vy = GetSystemMetrics(SM_YVIRTUALSCREEN);
                int vw = GetSystemMetrics(SM_CXVIRTUALSCREEN);
                int vh = GetSystemMetrics(SM_CYVIRTUALSCREEN);
                if (vw > 20 && vh > 20)
                {
                    int minX = vx + 3;
                    int maxX = vx + vw - 4;
                    int minY = vy + 3;
                    int maxY = vy + vh - 4;
                    POINT pt;
                    if (GetCursorPos(out pt))
                    {
                        if (pt.X + ix < minX) ix = minX - pt.X;
                        else if (pt.X + ix > maxX) ix = maxX - pt.X;
                        if (pt.Y + iy < minY) iy = minY - pt.Y;
                        else if (pt.Y + iy > maxY) iy = maxY - pt.Y;
                    }
                    if (ix != 0 || iy != 0) Emit(MOUSEEVENTF_MOVE, ix, iy, 0);
                    POINT pt2;
                    if (GetCursorPos(out pt2))
                    {
                        int cx = pt2.X;
                        int cy = pt2.Y;
                        if (cx < minX) cx = minX;
                        else if (cx > maxX) cx = maxX;
                        if (cy < minY) cy = minY;
                        else if (cy > maxY) cy = maxY;
                        if (cx != pt2.X || cy != pt2.Y) SetCursorPos(cx, cy);
                    }
                    return;
                }
            }

            Emit(MOUSEEVENTF_MOVE, ix, iy, 0);
        }
    }

    static void ProcessCommands(string body, string clientIp)
    {
        if (string.IsNullOrEmpty(body)) return;
        string[] lines = body.Split(new char[] { '\\n', '\\r' }, StringSplitOptions.RemoveEmptyEntries);
        for (int i = 0; i < lines.Length; i++)
        {
            string line = lines[i].Trim();
            if (line.Length == 0) continue;
            Interlocked.Increment(ref EventCount);
            LastClientIp = clientIp;

            if (line.StartsWith("M,"))
            {
                string[] parts = line.Split(',');
                if (parts.Length >= 3)
                {
                    double dx;
                    double dy;
                    if (double.TryParse(parts[1], NumberStyles.Float, CultureInfo.InvariantCulture, out dx) &&
                        double.TryParse(parts[2], NumberStyles.Float, CultureInfo.InvariantCulture, out dy))
                    {
                        MoveRelative(dx, dy);
                        LastAction = "move";
                    }
                }
            }
            else if (line == "ESC")
            {
                EscapeToPc();
            }
            else if (line == "G,1")
            {
                GuardEdge = true;
                LastAction = "guard_on";
            }
            else if (line == "G,0")
            {
                GuardEdge = false;
                LastAction = "guard_off";
            }
            else if (line == "LC")
            {
                lock (MouseLock)
                {
                    Emit(MOUSEEVENTF_LEFTDOWN, 0, 0, 0);
                    Emit(MOUSEEVENTF_LEFTUP, 0, 0, 0);
                }
                LastAction = "left_click";
            }
            else if (line == "DC")
            {
                lock (MouseLock)
                {
                    Emit(MOUSEEVENTF_LEFTDOWN, 0, 0, 0);
                    Emit(MOUSEEVENTF_LEFTUP, 0, 0, 0);
                    Emit(MOUSEEVENTF_LEFTDOWN, 0, 0, 0);
                    Emit(MOUSEEVENTF_LEFTUP, 0, 0, 0);
                }
                LastAction = "double_click";
            }
            else if (line == "RC")
            {
                lock (MouseLock)
                {
                    Emit(MOUSEEVENTF_RIGHTDOWN, 0, 0, 0);
                    Emit(MOUSEEVENTF_RIGHTUP, 0, 0, 0);
                }
                LastAction = "right_click";
            }
            else if (line == "LD")
            {
                lock (MouseLock) { Emit(MOUSEEVENTF_LEFTDOWN, 0, 0, 0); }
                LastAction = "left_down";
            }
            else if (line == "LU")
            {
                lock (MouseLock) { Emit(MOUSEEVENTF_LEFTUP, 0, 0, 0); }
                LastAction = "left_up";
            }
            else if (line.StartsWith("W,"))
            {
                int delta;
                if (int.TryParse(line.Substring(2), NumberStyles.Integer, CultureInfo.InvariantCulture, out delta) && delta != 0)
                {
                    lock (MouseLock) { Emit(MOUSEEVENTF_WHEEL, 0, 0, delta); }
                    LastAction = "wheel";
                }
            }
        }
    }

    static bool ReadExact(NetworkStream ns, byte[] buf, int count)
    {
        int offset = 0;
        while (offset < count)
        {
            int n = ns.Read(buf, offset, count - offset);
            if (n <= 0) return false;
            offset += n;
        }
        return true;
    }

    static void HandleWebSocket(TcpClient client, NetworkStream ns, string wsKey, string remoteIp)
    {
        string acceptKey;
        using (SHA1 sha1 = SHA1.Create())
        {
            byte[] hash = sha1.ComputeHash(Encoding.ASCII.GetBytes(wsKey + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"));
            acceptKey = Convert.ToBase64String(hash);
        }
        string resp = "HTTP/1.1 101 Switching Protocols\\r\\n" +
                      "Upgrade: websocket\\r\\n" +
                      "Connection: Upgrade\\r\\n" +
                      "Sec-WebSocket-Accept: " + acceptKey + "\\r\\n\\r\\n";
        byte[] respBytes = Encoding.ASCII.GetBytes(resp);
        ns.Write(respBytes, 0, respBytes.Length);
        client.ReceiveTimeout = 0;
        client.SendTimeout = 5000;

        Interlocked.Increment(ref WsClients);
        LastClientIp = remoteIp;
        try
        {
            byte[] hdr = new byte[2];
            byte[] ext2 = new byte[2];
            byte[] ext8 = new byte[8];
            byte[] mask = new byte[4];
            while (true)
            {
                if (!ReadExact(ns, hdr, 2)) break;
                int opcode = hdr[0] & 0x0F;
                bool masked = (hdr[1] & 0x80) != 0;
                int len = hdr[1] & 0x7F;
                if (len == 126)
                {
                    if (!ReadExact(ns, ext2, 2)) break;
                    len = (ext2[0] << 8) | ext2[1];
                }
                else if (len == 127)
                {
                    if (!ReadExact(ns, ext8, 8)) break;
                    break;
                }
                if (len > 65536) break;
                if (masked && !ReadExact(ns, mask, 4)) break;
                byte[] payload = new byte[len];
                if (len > 0 && !ReadExact(ns, payload, len)) break;
                if (masked)
                {
                    for (int i = 0; i < len; i++) payload[i] = (byte)(payload[i] ^ mask[i & 3]);
                }
                if (opcode == 8) break;
                if (opcode == 9)
                {
                    byte[] pong = new byte[] { 0x8A, 0x00 };
                    ns.Write(pong, 0, 2);
                    continue;
                }
                if (opcode == 1 && len > 0)
                {
                    string text = Encoding.UTF8.GetString(payload, 0, len);
                    ProcessCommands(text, remoteIp);
                }
            }
        }
        catch { }
        finally
        {
            Interlocked.Decrement(ref WsClients);
        }
    }

    public static List<string> GetLanIps()
    {
        List<string> wifi = new List<string>();
        List<string> others = new List<string>();
        try
        {
            NetworkInterface[] nics = NetworkInterface.GetAllNetworkInterfaces();
            for (int i = 0; i < nics.Length; i++)
            {
                NetworkInterface nic = nics[i];
                if (nic.OperationalStatus != OperationalStatus.Up) continue;
                if (nic.NetworkInterfaceType == NetworkInterfaceType.Loopback ||
                    nic.NetworkInterfaceType == NetworkInterfaceType.Tunnel) continue;

                string desc = (nic.Description + " " + nic.Name).ToLowerInvariant();
                if (desc.Contains("virtual") || desc.Contains("vmware") || desc.Contains("wsl") ||
                    desc.Contains("hyper-v") || desc.Contains("vethernet") || desc.Contains("bluetooth"))
                    continue;

                IPInterfaceProperties props = nic.GetIPProperties();
                for (int j = 0; j < props.UnicastAddresses.Count; j++)
                {
                    IPAddress addr = props.UnicastAddresses[j].Address;
                    if (addr.AddressFamily != AddressFamily.InterNetwork) continue;
                    string ip = addr.ToString();
                    if (ip.StartsWith("127.") || ip.StartsWith("169.254.")) continue;
                    if (nic.NetworkInterfaceType == NetworkInterfaceType.Wireless80211 || ip.StartsWith("192.168."))
                    {
                        if (!wifi.Contains(ip)) wifi.Add(ip);
                    }
                    else
                    {
                        if (!others.Contains(ip)) others.Add(ip);
                    }
                }
            }
        }
        catch { }

        wifi.AddRange(others);
        if (wifi.Count == 0) wifi.Add("127.0.0.1");
        return wifi;
    }

    static string BuildHostHtml(List<string> urls)
    {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < urls.Count; i++)
        {
            sb.Append("<li style='margin:6px 0;font-family:monospace;font-size:18px;font-weight:700;color:#0f172a'>");
            sb.Append(urls[i]);
            sb.Append("</li>");
        }
        return "<!doctype html><html lang='ko'><head><meta charset='utf-8' /><title>BookPen 트랙패드 서버</title>" +
            "<style>body{font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a;margin:0;padding:28px}" +
            ".box{max-width:680px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:24px}" +
            "h1{font-size:20px;margin:0 0 10px}p{font-size:14px;color:#475569;line-height:1.6;margin:0 0 14px}" +
            "ul{background:#f1f5f9;padding:14px 20px;border-radius:8px;list-style:none;margin:0 0 16px}" +
            "button{padding:9px 14px;border:0;border-radius:8px;background:#1d4ed8;color:#fff;font-size:13px;font-weight:600;cursor:pointer}" +
            ".st{margin-top:14px;padding:12px;border-radius:8px;background:#eff6ff;color:#1d4ed8;font-family:monospace;font-size:13px}</style>" +
            "</head><body><div class='box'>" +
            "<h1>BookPen 무선 트랙패드</h1>" +
            "<p>같은 Wi-Fi의 스마트폰 브라우저에서 아래 주소를 여세요. 홈 화면에 추가하면 앱처럼 실행됩니다.</p>" +
            "<ul>" + sb.ToString() + "</ul>" +
            "<button onclick=\\"fetch('/m',{method:'POST',body:'M,40,0'+String.fromCharCode(10)+'M,-40,0'})\\">커서 테스트</button>" +
            "<div id='st' class='st'>대기 중...</div>" +
            "</div><script>setInterval(function(){fetch('/status').then(function(r){return r.json()}).then(function(d){" +
            "document.getElementById('st').textContent='WS: '+d.ws+' · 수신: '+d.events+' · 동작: '+d.lastAction+' · 기기: '+d.client;" +
            "}).catch(function(){});},500);</script></body></html>";
    }

    static void WriteResponse(NetworkStream ns, string status, string contentType, byte[] body)
    {
        string hdr = "HTTP/1.1 " + status + "\\r\\n" +
                     "Content-Type: " + contentType + "\\r\\n" +
                     "Content-Length: " + body.Length.ToString(CultureInfo.InvariantCulture) + "\\r\\n" +
                     "Cache-Control: no-store\\r\\n" +
                     "Connection: close\\r\\n\\r\\n";
        byte[] hdrBytes = Encoding.ASCII.GetBytes(hdr);
        ns.Write(hdrBytes, 0, hdrBytes.Length);
        if (body.Length > 0) ns.Write(body, 0, body.Length);
    }

    static void HandleClient(object state)
    {
        TcpClient client = (TcpClient)state;
        try
        {
            client.NoDelay = true;
            client.ReceiveTimeout = 5000;
            client.SendTimeout = 5000;
            string remoteIp = "-";
            IPEndPoint ep = client.Client.RemoteEndPoint as IPEndPoint;
            if (ep != null) remoteIp = ep.Address.ToString();

            using (NetworkStream ns = client.GetStream())
            {
                MemoryStream ms = new MemoryStream();
                byte[] buf = new byte[4096];
                int headerEnd = -1;
                while (headerEnd < 0 && ms.Length < 16384)
                {
                    int n = ns.Read(buf, 0, buf.Length);
                    if (n <= 0) return;
                    ms.Write(buf, 0, n);
                    byte[] arr = ms.ToArray();
                    for (int i = 0; i <= arr.Length - 4; i++)
                    {
                        if (arr[i] == 13 && arr[i + 1] == 10 && arr[i + 2] == 13 && arr[i + 3] == 10)
                        {
                            headerEnd = i + 4;
                            break;
                        }
                    }
                }
                if (headerEnd < 0) return;

                byte[] all = ms.ToArray();
                string headerText = Encoding.ASCII.GetString(all, 0, headerEnd);
                string[] headerLines = headerText.Split(new string[] { "\\r\\n" }, StringSplitOptions.None);
                if (headerLines.Length == 0) return;
                string[] reqParts = headerLines[0].Split(' ');
                if (reqParts.Length < 2) return;
                string method = reqParts[0].ToUpperInvariant();
                string path = reqParts[1];
                int qIdx = path.IndexOf('?');
                if (qIdx >= 0) path = path.Substring(0, qIdx);

                int contentLength = 0;
                string wsKey = "";
                for (int i = 1; i < headerLines.Length; i++)
                {
                    if (headerLines[i].StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase))
                    {
                        int parsed;
                        if (int.TryParse(headerLines[i].Substring(15).Trim(), out parsed) && parsed > 0)
                            contentLength = parsed;
                    }
                    else if (headerLines[i].StartsWith("Sec-WebSocket-Key:", StringComparison.OrdinalIgnoreCase))
                    {
                        wsKey = headerLines[i].Substring(18).Trim();
                    }
                }

                if (method == "GET" && path == "/ws" && wsKey.Length > 0)
                {
                    HandleWebSocket(client, ns, wsKey, remoteIp);
                    return;
                }

                string bodyStr = "";
                if (contentLength > 0 && contentLength < 65536)
                {
                    byte[] bodyBytes = new byte[contentLength];
                    int already = all.Length - headerEnd;
                    if (already > contentLength) already = contentLength;
                    if (already > 0) Buffer.BlockCopy(all, headerEnd, bodyBytes, 0, already);
                    int offset = already;
                    while (offset < contentLength)
                    {
                        int n = ns.Read(bodyBytes, offset, contentLength - offset);
                        if (n <= 0) break;
                        offset += n;
                    }
                    bodyStr = Encoding.UTF8.GetString(bodyBytes, 0, offset);
                }

                if (method == "POST" && path == "/m")
                {
                    ProcessCommands(bodyStr, remoteIp);
                    WriteResponse(ns, "204 No Content", "text/plain", new byte[0]);
                }
                else if (method == "GET" && path == "/ping")
                {
                    WriteResponse(ns, "200 OK", "text/plain", Encoding.ASCII.GetBytes("ok"));
                }
                else if (method == "GET" && path == "/manifest.json")
                {
                    WriteResponse(ns, "200 OK", "application/manifest+json; charset=utf-8", ManifestBytes);
                }
                else if (method == "GET" && path == "/icon.svg")
                {
                    WriteResponse(ns, "200 OK", "image/svg+xml", IconSvgBytes);
                }
                else if (method == "GET" && path == "/status")
                {
                    string json = string.Format(
                        CultureInfo.InvariantCulture,
                        "{{\\"ws\\":{0},\\"events\\":{1},\\"lastAction\\":\\"{2}\\",\\"client\\":\\"{3}\\"}}",
                        WsClients,
                        Interlocked.Read(ref EventCount),
                        LastAction,
                        LastClientIp
                    );
                    WriteResponse(ns, "200 OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(json));
                }
                else if (method == "GET" && path == "/host")
                {
                    WriteResponse(ns, "200 OK", "text/html; charset=utf-8", HostHtmlBytes);
                }
                else
                {
                    WriteResponse(ns, "200 OK", "text/html; charset=utf-8", PadHtmlBytes);
                }
            }
        }
        catch { }
        finally
        {
            try { client.Close(); } catch { }
        }
    }

    public static void Start(int port)
    {
        SetProcessDPIAware();
        List<string> ips = GetLanIps();
        List<string> urls = new List<string>();
        for (int i = 0; i < ips.Count; i++)
        {
            urls.Add("http://" + ips[i] + ":" + port.ToString(CultureInfo.InvariantCulture));
        }

        ManifestBytes = Encoding.UTF8.GetBytes("{\\"name\\":\\"BookPen 트랙패드\\",\\"short_name\\":\\"BookPen\\",\\"start_url\\":\\"/\\",\\"display\\":\\"standalone\\",\\"background_color\\":\\"#0b0f19\\",\\"theme_color\\":\\"#0b0f19\\",\\"icons\\":[{\\"src\\":\\"/icon.svg\\",\\"sizes\\":\\"any\\",\\"type\\":\\"image/svg+xml\\"}]}");
        IconSvgBytes = Encoding.UTF8.GetBytes("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'><rect width='512' height='512' rx='112' fill='#0b0f19'/><path d='M196 170L346 244L276 268L252 338L196 170Z' fill='#3b82f6' stroke='#f8fafc' stroke-width='14' stroke-linejoin='round'/><circle cx='348' cy='164' r='18' fill='#10b981'/></svg>");
        PadHtmlBytes = Encoding.UTF8.GetBytes(@"${padHtmlEscaped}");
        HostHtmlBytes = Encoding.UTF8.GetBytes(BuildHostHtml(urls));

        TcpListener listener = new TcpListener(IPAddress.Any, port);
        listener.Start();

        Console.WriteLine("================================================");
        Console.WriteLine(" BookPen Trackpad (WebSocket + Multi Control Guard)");
        Console.WriteLine(" Open this address on your phone browser:");
        for (int i = 0; i < urls.Count; i++)
        {
            Console.WriteLine("   -> " + urls[i]);
        }
        Console.WriteLine(" (Keep this window open. Press Ctrl+C to stop)");
        Console.WriteLine("================================================");

        try
        {
            System.Diagnostics.Process.Start("http://127.0.0.1:" + port.ToString(CultureInfo.InvariantCulture) + "/host");
        }
        catch { }

        while (true)
        {
            TcpClient client = listener.AcceptTcpClient();
            ThreadPool.QueueUserWorkItem(HandleClient, client);
        }
    }
}
'@

Add-Type -TypeDefinition $csharp -Language CSharp
[BookPenMouseServer]::Start($port)
`;

  return toCrlf(script);
}
