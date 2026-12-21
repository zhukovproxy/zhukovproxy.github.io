<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<title>ZhukovProxy</title>
<meta name="color-scheme" content="dark">
<style>
:root{color-scheme:dark;--bg:#07060b;--text-main:#f4f2f8;--text-muted:#8b859c;--accent:#7c3aed;--accent-light:#a78bfa;--online:#10b981;}
*{box-sizing:border-box;margin:0;padding:0;user-select:none;-webkit-tap-highlight-color:transparent;}
html,body{background:#07060b!important;color:#f4f2f8!important;}
body{background-image:radial-gradient(circle at 50% 45%,rgba(124,58,237,.14) 0%,transparent 65%)!important;
font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;text-align:center;}
.glow-card{position:relative;width:100%;max-width:380px;border-radius:26px;padding:2px;overflow:hidden;
box-shadow:0 16px 48px rgba(0,0,0,.65),0 0 32px rgba(124,58,237,.18);}
.glow-card::before{content:"";position:absolute;width:180%;height:180%;
background:conic-gradient(from 0deg,transparent 0%,transparent 60%,rgba(124,58,237,.4) 75%,#c4b5fd 88%,#7c3aed 100%);
animation:borderScroll 3.8s linear infinite;z-index:0;}
@keyframes borderScroll{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
.card-inner{position:relative;z-index:1;width:100%;background:#0f0d16!important;border-radius:24px;
padding:32px 24px;display:flex;flex-direction:column;align-items:center;gap:20px;}
.title-block{display:flex;flex-direction:column;align-items:center;gap:8px;}
.brand-row{display:inline-flex;align-items:center;justify-content:center;gap:10px;}
.shield-icon{width:26px;height:26px;color:#a78bfa!important;filter:drop-shadow(0 0 8px rgba(124,58,237,.65));}
h1{font-size:30px;font-weight:700;color:#fff!important;}
.subtitle{font-size:14px;color:#8b859c!important;max-width:260px;line-height:1.4;}
.status-badge{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:34px;
background:rgba(255,255,255,.03)!important;border:1px solid rgba(167,139,250,.18);padding:7px 16px;
border-radius:99px;font-size:13px;font-weight:500;color:#f4f2f8!important;}
.loader-dots{display:inline-flex;align-items:center;gap:4px;}
.loader-dots span{width:6px;height:6px;border-radius:50%;background:#a78bfa!important;animation:dotPulse 1.2s infinite ease-in-out;}
.loader-dots span:nth-child(2){animation-delay:.2s}
.loader-dots span:nth-child(3){animation-delay:.4s}
@keyframes dotPulse{0%,80%,100%{transform:scale(.65);opacity:.4}40%{transform:scale(1.15);opacity:1}}
.dot-online{display:none;width:8px;height:8px;border-radius:50%;background:#10b981!important;box-shadow:0 0 10px rgba(16,185,129,.8);}
.terminal{width:100%;background:#0a0812;border:1px solid rgba(167,139,250,.15);border-radius:14px;
padding:14px 16px;text-align:left;font-family:"JetBrains Mono","Consolas",monospace;font-size:12.5px;
line-height:1.6;color:#c4b5fd;min-height:88px;white-space:pre-wrap;word-break:break-all;user-select:text;}
.terminal .label{color:#6b6685}
.terminal .val{color:#e9e4f5}
.terminal .ok{color:#10b981}
.connect-btn,.another-btn{width:100%;background:#7c3aed!important;color:#fff!important;border:none;cursor:pointer;
font-family:inherit;font-size:16px;font-weight:600;padding:15px 24px;border-radius:16px;
box-shadow:0 8px 24px rgba(124,58,237,.35);transition:all .2s ease;display:flex;align-items:center;justify-content:center;}
.another-btn{display:none;background:rgba(124,58,237,.15)!important;border:1px solid rgba(167,139,250,.35);}
.another-btn.show{display:flex}
.connect-btn:hover,.another-btn:hover{background:#6d28d9!important;transform:translateY(-1px)}
.connect-btn:active,.another-btn:active{transform:scale(.97)}
.connect-btn.disabled{opacity:.45;pointer-events:none;box-shadow:none}
</style>
</head>
<body>
<div class="glow-card">
  <div class="card-inner">
    <div class="title-block">
      <div class="brand-row">
        <svg class="shield-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          <path d="m9 12 2 2 4-4"/>
        </svg>
        <h1>ZhukovProxy</h1>
      </div>
      <p class="subtitle">ИИ-подбор прокси для Telegram</p>
    </div>
    <div class="status-badge">
      <div class="loader-dots" id="loaderDots"><span></span><span></span><span></span></div>
      <span class="dot-online" id="onlineDot"></span>
      <span id="statusText">Загрузка</span>
    </div>
    <div class="terminal" id="terminal"></div>
    <button type="button" id="connectBtn" class="connect-btn disabled">Подключить</button>
    <button type="button" id="anotherBtn" class="another-btn">Найти другой сервер</button>
  </div>
</div>
<script>
const terminal=document.getElementById('terminal');
const btn=document.getElementById('connectBtn');
const anotherBtn=document.getElementById('anotherBtn');
const loaderDots=document.getElementById('loaderDots');
const onlineDot=document.getElementById('onlineDot');
const statusText=document.getElementById('statusText');

let pool=[]; let idx=0; let current=null; let typing=false;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

function clearTerminal(){terminal.innerHTML='';}
function addLine(prefix,value,cls='val'){
  const d=document.createElement('div');
  d.innerHTML=`<span class="label">${prefix}</span> <span class="${cls}">${value}</span>`;
  terminal.appendChild(d);
}
async function typeLine(prefix,value,delay=14){
  return new Promise(res=>{
    const d=document.createElement('div');
    d.innerHTML=`<span class="label">${prefix}</span> <span class="val"></span>`;
    terminal.appendChild(d);
    const span=d.querySelector('.val'); let i=0;
    const t=setInterval(()=>{ span.textContent+=value[i++]; if(i>=value.length){clearInterval(t);res();} },delay);
  });
}

async function loadPool(){
  loaderDots.style.display='inline-flex';
  onlineDot.style.display='none';
  statusText.textContent='Загрузка';
  btn.classList.add('disabled');
  anotherBtn.classList.remove('show');
  clearTerminal();
  addLine('источник →','servers.json','val');
  try{
    const r=await fetch('servers.json?t='+Date.now(),{cache:'no-store'});
    if(!r.ok) throw new Error('HTTP '+r.status);
    const data=await r.json();
    pool=(data.servers||[]).filter(x=>x.server&&x.port&&x.secret);
    addLine('найдено →',pool.length+' живых прокси','ok');
    if(data.updated) addLine('обновлено →',data.updated,'val');
  }catch(e){
    addLine('ошибка →',String(e),'val');
    pool=[];
  }
  idx=0;
  await sleep(400);
  await pickNext();
}

async function pickNext(){
  if(typing||!pool.length){
    if(!pool.length){
      statusText.textContent='Пусто';
      loaderDots.style.display='none';
      onlineDot.style.display='none';
    }
    return;
  }
  typing=true;
  btn.classList.add('disabled');
  anotherBtn.classList.remove('show');
  loaderDots.style.display='inline-flex';
  onlineDot.style.display='none';
  statusText.textContent='Анализ';
  clearTerminal();

  current=pool[idx%pool.length]; idx++;

  await typeLine('server:',current.server,16);
  await typeLine('port:  ',String(current.port),16);
  await typeLine('secret:',current.secret,7);
  await sleep(100);
  addLine('', '✓ прокси готов','ok');

  loaderDots.style.display='none';
  onlineDot.style.display='inline-block';
  statusText.textContent='Готово';
  btn.classList.remove('disabled');
  anotherBtn.classList.add('show');
  typing=false;
}

function buildUrl(i){
  return `tg://proxy?server=${encodeURIComponent(i.server)}&port=${i.port}&secret=${encodeURIComponent(i.secret)}`;
}

btn.addEventListener('click',()=>{ if(current) window.location.href=buildUrl(current); });
anotherBtn.addEventListener('click',()=>{ pickNext(); });

loadPool();
</script>
</body>
</html>
