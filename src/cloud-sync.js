// cloud-sync.js — 跨网络队友共享：云中继连接、端到端加密、设置分组、多人 02 卡片与同图队友标记
"use strict";
var CLOUD=(function(){
  var LS=`tarkov-quest-tracker/teammate-sync-v1`,
  PALETTE=[`#e05c5c`,`#4fa3e0`,`#57c785`,`#e0a84f`,`#b07cff`,`#e57fc0`,`#5cc9c9`,`#c9d05c`],
  CNAME=[`红`,`蓝`,`绿`,`橙`,`紫`,`粉`,`青`,`黄`],
  ROOM_CHARS=`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`,
  PASS_CHARS=`abcdefghjkmnpqrstuvwxyz23456789`,
  SURFACE=(function(){try{return location.protocol===`https:`&&!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?location.origin:``}catch{return``}})(),
  cfg={enabled:false,server:SURFACE,room:``,pass:``,nick:``,uid:``,color:PALETTE[0],onMap:true},
  S={phase:`off`,msg:``,connected:false,ws:null,key:null,id:``,roomHash:``,members:new Map(),lastQ:``,lastM:``,qTimer:0,mTimer:0,rTimer:0,retryTimer:0,retry:0,gen:0,lastSnap:null,ui:null},
  hasCrypto=!!(typeof crypto!==`undefined`&&crypto.subtle&&typeof TextEncoder===`function`&&typeof TextDecoder===`function`),
  te=new TextEncoder(),td=new TextDecoder();

  function rnd(n){if(typeof crypto!==`undefined`&&crypto.getRandomValues){let a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%n}return Math.floor(Math.random()*n)}
  function pickColor(used){let free=PALETTE.filter(c=>!used||!used.has(c));return free.length?free[rnd(free.length)]:null}
  function genCode(chars,n){let s=``;for(let i=0;i<n;i++)s+=chars[rnd(chars.length)];return s}
  (function(){let saved=false;try{let c=JSON.parse(localStorage.getItem(LS)||`null`);if(c&&typeof c===`object`){for(let k of [`enabled`,`onMap`])if(typeof c[k]===`boolean`)cfg[k]=c[k];for(let k of [`server`,`room`,`pass`,`nick`])if(typeof c[k]===`string`)cfg[k]=c[k];if(typeof c.uid===`string`&&/^[a-f0-9]{8,32}$/.test(c.uid))cfg.uid=c.uid;if(PALETTE.includes(c.color)){cfg.color=c.color;saved=true}}}catch{}if(!cfg.uid)cfg.uid=randId();if(!saved)cfg.color=PALETTE[rnd(PALETTE.length)];if(!cfg.server)cfg.server=SURFACE;saveCfg()})();
  function saveCfg(){try{localStorage.setItem(LS,JSON.stringify(cfg))}catch{}}

  function el(tag,attrs){let e=document.createElement(tag);attrs=attrs||{};for(let k in attrs){let v=attrs[k];if(v==null||v===false)continue;if(k===`class`)e.className=v;else if(k===`text`)e.textContent=v;else if(k===`html`)e.innerHTML=v;else if(k===`style`)e.style.cssText=v;else if(k===`dataset`)for(let d in v)e.dataset[d]=v[d];else if(typeof v===`function`)e.addEventListener(k.replace(/^on/,``),v);else if(v===true)e.setAttribute(k,``);else e.setAttribute(k,String(v))}for(let i=2;i<arguments.length;i++){let c=arguments[i];if(c!=null)e.append(c)}return e}

  function enc(s){return te.encode(s)}
  function b64(buf){let u=new Uint8Array(buf),s=``;for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)}
  function ub64(s){let b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
  async function deriveKey(room,pass){let base=await crypto.subtle.importKey(`raw`,enc(room+`\u0000`+pass),`PBKDF2`,false,[`deriveKey`]);return crypto.subtle.deriveKey({name:`PBKDF2`,salt:enc(`tarkov-toolbox-sync`),iterations:100000,hash:`SHA-256`},base,{name:`AES-GCM`,length:256},false,[`encrypt`,`decrypt`])}
  async function hashRoom(room,pass){let d=await crypto.subtle.digest(`SHA-256`,enc(`room\u0000`+room+`\u0000`+pass));return [...new Uint8Array(d)].slice(0,16).map(x=>x.toString(16).padStart(2,`0`)).join(``)}
  async function seal(key,obj){let iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:`AES-GCM`,iv},key,enc(JSON.stringify(obj)));let out=new Uint8Array(12+ct.byteLength);out.set(iv);out.set(new Uint8Array(ct),12);return b64(out)}
  async function unseal(key,str){let raw=ub64(str),iv=raw.slice(0,12),ct=raw.slice(12),pt=await crypto.subtle.decrypt({name:`AES-GCM`,iv},key,ct);return JSON.parse(td.decode(pt))}
  function randId(){let b=crypto.getRandomValues(new Uint8Array(8));return [...b].map(x=>x.toString(16).padStart(2,`0`)).join(``)}

  function sanitizeObj(o){try{return typeof T===`function`?T(o&&typeof o===`object`?o:{}):{}}catch{return{}}}
  function sanitizeSt(o){try{return typeof sanitizeQuestStatus===`function`?sanitizeQuestStatus(o):{}}catch{return{}}}
  function sanitizeMap(o){
    let live=!!(o&&o.live),mapId=live&&typeof o.mapId===`string`?o.mapId:null,latest=null,trail=[];
    if(live&&o.latest&&typeof o.latest===`object`){let l=o.latest;if(Number.isFinite(l.u)&&Number.isFinite(l.v)&&l.u>=-.2&&l.u<=1.2&&l.v>=-.2&&l.v<=1.2)latest={u:+l.u,v:+l.v,heading:Number.isFinite(l.heading)?+l.heading:null,ts:Number.isFinite(l.ts)?+l.ts:0,x:Number.isFinite(l.x)?+l.x:null,z:Number.isFinite(l.z)?+l.z:null}}
    if(live&&Array.isArray(o.trail))for(let p of o.trail.slice(-12))if(p&&Number.isFinite(p.u)&&Number.isFinite(p.v))trail.push({u:+p.u,v:+p.v,ts:Number.isFinite(p.ts)?+p.ts:0});
    return {live,mapId,latest,trail};
  }
  function mapPayload(snap){
    let live=!!(snap&&snap.live),out={nick:cfg.nick||`队友`,color:cfg.color,mapId:live&&snap.mapId||null,live,latest:null,trail:[]};
    let t=out.mapId?Tt.maps.find(m=>m.key===out.mapId):null;
    if(!t||!snap||!Array.isArray(snap.shots))return out;
    let sh=snap.shots.slice(-12).map(s=>{let p=ct(t,s.x,s.z);return Number.isFinite(p.u)&&Number.isFinite(p.v)?{u:p.u,v:p.v,ts:s.timestamp,s}:null}).filter(Boolean);
    if(!sh.length)return out;
    out.trail=sh.map(x=>({u:x.u,v:x.v,ts:x.ts}));
    let last=sh[sh.length-1],h=lt(t,last.s);
    out.latest={u:last.u,v:last.v,heading:Number.isFinite(h)?h:null,ts:last.ts,x:last.s.x,z:last.s.z};
    return out;
  }

  function ensureNick(){if(!cfg.nick||!cfg.nick.trim()){cfg.nick=`队友-`+String(rnd(1e4)).padStart(4,`0`);saveCfg();if(S.ui&&S.ui.nick)S.ui.nick.value=cfg.nick}return cfg.nick}
  function colorName(c){let i=PALETTE.indexOf(c);return i>=0?CNAME[i]+`色`:c}
  function codeOf(id){return String(id||``).slice(-6).toUpperCase()}
  function syncColorBtn(){if(S.ui&&S.ui.colorBtn&&S.ui.colorBtn.firstChild)S.ui.colorBtn.firstChild.style.background=cfg.color}
  function resolveColor(){
    if(!S.connected||!S.id)return;
    let mine=cfg.color,other=[...S.members.values()].filter(m=>m.color===mine);
    if(!other.length||!other.some(m=>m.id<S.id))return;
    let used=new Set([...S.members.values()].map(m=>m.color).filter(Boolean));
    let nc=pickColor(used);
    if(!nc||nc===mine)return;
    cfg.color=nc;saveCfg();syncColorBtn();
    if(S.connected){S.lastQ=``;S.lastM=``;pushQ();pushM()}
    if(typeof tr===`function`)tr(`颜色与队友重复，已自动换成${colorName(nc)}`);
    scheduleRender();
  }
  function wsSend(o){try{if(S.ws&&S.ws.readyState===1)S.ws.send(JSON.stringify(o))}catch{}}
  function questPayload(){return {nick:cfg.nick||`队友`,color:cfg.color,objDone:V.objDone,status:V.status}}
  function scheduleQ(){if(!S.connected)return;clearTimeout(S.qTimer);S.qTimer=setTimeout(pushQ,350)}
  function scheduleM(){if(!S.connected)return;clearTimeout(S.mTimer);S.mTimer=setTimeout(pushM,400)}
  async function pushQ(){if(!S.connected||!S.key)return;let p=JSON.stringify(questPayload());if(p===S.lastQ)return;S.lastQ=p;let d;try{d=await seal(S.key,JSON.parse(p))}catch{return}if(!S.connected)return;wsSend({t:`q`,id:S.id,d})}
  async function pushM(){if(!S.connected||!S.key)return;let snap=S.lastSnap||G.live.snapshot(),pl=mapPayload(snap),p=JSON.stringify(pl);if(p===S.lastM)return;S.lastM=p;let d;try{d=await seal(S.key,pl)}catch{return}if(!S.connected)return;wsSend({t:`m`,id:S.id,d})}

  function stopSocket(){if(S.ws){let w=S.ws;S.ws=null;try{w.onclose=null;w.close()}catch{}}clearTimeout(S.retryTimer);S.retryTimer=0;S.connected=false}
  function clearMembers(){S.members.clear()}
  function scheduleReconnect(){clearTimeout(S.retryTimer);let d=Math.min(15e3,2e3*Math.pow(1.5,Math.min(S.retry,5)));S.retry++;S.retryTimer=setTimeout(()=>{if(cfg.enabled)connect()},d)}
  async function connect(){
    stopSocket();clearMembers();clearTimeout(S.qTimer);clearTimeout(S.mTimer);S.lastQ=``;S.lastM=``;S.msg=``;
    let gen=++S.gen;
    if(!cfg.enabled){S.phase=`off`;render();refreshView();return}
    ensureNick();
    if(!hasCrypto){S.phase=`error`;S.msg=`当前页面不是安全上下文（需 https 或 localhost），无法端到端加密`;render();refreshView();return}
    let server=cfg.server.trim(),room=cfg.room.trim();
    if(!server||!room){S.phase=`error`;S.msg=`请填写服务器地址和房间码`;render();refreshView();return}
    S.phase=`connecting`;render();
    let key,rh;
    try{key=await deriveKey(room,cfg.pass);rh=await hashRoom(room,cfg.pass)}catch{S.phase=`error`;S.msg=`加密初始化失败`;render();return}
    if(gen!==S.gen||!cfg.enabled)return;
    S.key=key;S.roomHash=rh;
    let base=server.replace(/\/+$/,"").replace(/^http/i,`ws`);
    if(!/^wss?:\/\//i.test(base)){base=base.replace(/^ws/i,``);base=`wss://`+base.replace(/^\/+/,``)}
    let ws;
    try{ws=new WebSocket(base+`/api/ws?room=`+rh)}catch{S.phase=`error`;S.msg=`服务器地址无效`;render();return}
    S.ws=ws;
    ws.onopen=()=>{if(ws!==S.ws)return;S.connected=true;S.retry=0;S.phase=`connected`;S.id=cfg.uid;ws.send(JSON.stringify({t:`hello`,id:S.id,v:2}));S.lastQ=``;S.lastM=``;pushQ();pushM();render();refreshView()};
    ws.onmessage=ev=>{if(ws===S.ws)handleMsg(ev.data)};
    ws.onclose=()=>{if(ws!==S.ws)return;S.ws=null;S.connected=false;clearMembers();refreshView();if(cfg.enabled){S.phase=`retry`;S.msg=``;render();scheduleReconnect()}else{S.phase=`off`;render()}};
    ws.onerror=()=>{};
  }

  function handleMsg(raw){
    let msg;try{msg=JSON.parse(raw)}catch{return}
    if(!msg||typeof msg!==`object`)return;
    if(msg.t===`error`){S.phase=`error`;S.msg=String(msg.msg||`服务器拒绝连接`);stopSocket();render();refreshView();return}
    if(msg.t===`roster`){clearMembers();let arr=Array.isArray(msg.members)?msg.members:[];for(let m of arr){if(!m||typeof m.id!==`string`||m.id===S.id)continue;let cur={id:m.id,nick:`队友`,color:null,q:null,m:null};S.members.set(cur.id,cur);if(typeof m.q===`string`)adopt(cur,m.q,`q`);if(typeof m.m===`string`)adopt(cur,m.m,`m`)}scheduleRender();refreshView();return}
    if(typeof msg.id!==`string`||msg.id===S.id)return;
    if(msg.t===`join`){if(!S.members.has(msg.id)){S.members.set(msg.id,{id:msg.id,nick:`队友`,color:null,q:null,m:null});scheduleRender();refreshView()}return}
    if(msg.t===`leave`){if(S.members.delete(msg.id)){scheduleRender();refreshView()}return}
    if(msg.t===`q`||msg.t===`m`){let cur=S.members.get(msg.id);if(!cur){cur={id:msg.id,nick:`队友`,color:null,q:null,m:null};S.members.set(cur.id,cur);refreshView()}if(typeof msg.d===`string`&&msg.d.length<=300000)adopt(cur,msg.d,msg.t);return}
  }
  async function adopt(cur,d,kind){
    if(!S.key||!d)return;
    let obj;try{obj=await unseal(S.key,d)}catch{return}
    if(!obj||typeof obj!==`object`||!S.members.has(cur.id))return;
    if(typeof obj.nick===`string`&&obj.nick.trim())cur.nick=obj.nick.trim().slice(0,24);
    if(typeof obj.color===`string`&&/^#[0-9a-f]{6}$/i.test(obj.color))cur.color=obj.color;
    if(kind===`q`)cur.q={objDone:sanitizeObj(obj.objDone),status:sanitizeSt(obj.status),ts:Date.now()};
    else if(kind===`m`)cur.m=sanitizeMap(obj);
    resolveColor();
    scheduleRender();refreshView();
  }

  function refreshView(){if(typeof G!==`undefined`&&G.isOpen&&G.isOpen()){try{G.live.emit()}catch{}}}
  function scheduleRender(){clearTimeout(S.rTimer);S.rTimer=setTimeout(render,60)}

  function memberRow(m,q,mp){
    let started=0;if(q&&q.status)for(let k in q.status)if(q.status[k]===`started`)started++;
    let map=mp&&mp.mapId?((Tt.maps.find(x=>x.key===mp.mapId)||{}).zh||mp.mapId):null;
    let meta=mp&&mp.live&&map&&mp.latest?`地图 ${map} · 已定位`:`未在战局`;
    if(q)meta+=` · 进行中 ${started}`;
    return el(`div`,{class:`team-member${m.self?` is-self`:``}`},
      el(`i`,{class:`team-dot`,style:`background:${m.color||PALETTE[0]}`}),
      el(`b`,{text:(m.nick||`队友`)+(m.self?`（你）`:``)}),
      el(`span`,{class:`team-code`,text:`#${codeOf(m.id)}`,title:`个人编码（同一浏览器多个标签页只算 1 人）`}),
      el(`span`,{class:`team-meta`,text:meta}));
  }
  function render(){
    if(!S.ui)return;
    let st=S.phase,label={off:`未开启`,connecting:`连接中…`,connected:`已连接`,retry:`连接断开，重连中…`,error:`出错`}[st]||st;
    if(S.connected)label+=` · 房间内 ${S.members.size+1} 人（含你）`;
    if(S.msg)label+=` · ${S.msg}`;
    S.ui.status.querySelector(`.phase`).textContent=label;
    S.ui.status.dataset.state=st;
    S.ui.startBtn.textContent=S.connected?`重新连接`:`开启共享`;
    S.ui.stopBtn.disabled=!cfg.enabled&&st===`off`;
    if(S.ui.share)S.ui.share.hidden=!String(cfg.room||``).trim();
    syncColorBtn();
    let list=S.ui.members;list.replaceChildren();
    if(st===`connected`||S.members.size){
      list.append(memberRow({id:cfg.uid,nick:cfg.nick||`我`,color:cfg.color,self:true},S.lastSnap?{status:V.status}:{status:V.status},S.lastSnap?mapPayload(S.lastSnap):{mapId:null,latest:null}));
      for(let m of S.members.values())list.append(memberRow(m,m.q,m.m));
    }
  }

  function inviteText(){
    let lines=[`【塔科夫小工具箱 · 队友共享】`],server=(cfg.server||``).trim()||(/^https?:/i.test(location.protocol)?location.origin:``);
    if(server)lines.push(`地址：${server}`);
    lines.push(`房间码：${cfg.room}`);
    if(cfg.pass)lines.push(`口令：${cfg.pass}`);
    lines.push(`打开后进「设置 → 队友共享」，填同样的房间码、口令，填个昵称点「开启共享」就行。`);
    return lines.join(`\n`);
  }
  async function copyInvite(){
    let text=inviteText(),ok=false;
    try{if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(text);ok=true}}catch{}
    if(!ok){try{let ta=document.createElement(`textarea`);ta.value=text;ta.style.cssText=`position:fixed;left:-9999px;top:0;opacity:0`;document.body.append(ta);ta.select();ok=document.execCommand(`copy`);ta.remove()}catch{}}
    if(ok){if(typeof tr===`function`)tr(`已复制邀请信息，发给队友即可`)}else{try{window.prompt(`复制失败，请手动复制下面的邀请信息：`,text)}catch{}}
    return text;
  }
  function buildUI(){
    let body=document.querySelector(`.controls-body`);
    if(!body||S.ui)return;
    let status=el(`div`,{class:`sync-status team-status`,dataset:{state:`off`}},el(`span`,{class:`dot`}),el(`span`,{class:`phase`,text:`未开启`})),
    members=el(`div`,{class:`team-members`}),
    colorBtn=el(`button`,{type:`button`,class:`team-color`,title:`点击更换我的颜色`},el(`i`,{style:`background:${cfg.color}`}));
    let server=el(`input`,{type:`text`,class:`team-input`,placeholder:`https://xxx.workers.dev`,value:cfg.server||``,"aria-label":`服务器地址`,autocomplete:`off`,spellcheck:`false`}),
    room=el(`input`,{type:`text`,class:`team-input`,placeholder:`房间码（队友填一样的）`,value:cfg.room||``,"aria-label":`房间码`,autocomplete:`off`,spellcheck:`false`}),
    pass=el(`input`,{type:`password`,class:`team-input`,placeholder:`口令（可留空，建议设置）`,value:cfg.pass||``,"aria-label":`口令`,autocomplete:`off`}),
    nick=el(`input`,{type:`text`,class:`team-input`,placeholder:`昵称（留空随机生成）`,value:cfg.nick||``,"aria-label":`昵称`,autocomplete:`off`});
    let bind=(k,node)=>{node.addEventListener(`input`,()=>{cfg[k]=node.value;saveCfg();if(k===`nick`&&S.connected){S.lastQ=``;S.lastM=``;scheduleQ();scheduleM()}render()})};
    bind(`server`,server);bind(`room`,room);bind(`pass`,pass);bind(`nick`,nick);
    let roomGen=el(`button`,{type:`button`,class:`btn team-gen`,"data-gen":`room`,text:`随机`,title:`随机生成 6 位房间码（队友填一样的）`,onclick:()=>{room.value=genCode(ROOM_CHARS,6);room.dispatchEvent(new Event(`input`,{bubbles:true}))}}),
    passGen=el(`button`,{type:`button`,class:`btn team-gen`,"data-gen":`pass`,text:`随机`,title:`随机生成 10 位口令（队友填一样的）`,onclick:()=>{pass.value=genCode(PASS_CHARS,10);pass.dispatchEvent(new Event(`input`,{bubbles:true}))}});
    nick.addEventListener(`blur`,()=>{if(!nick.value.trim()){ensureNick();render()}});
    colorBtn.addEventListener(`click`,()=>{cfg.color=PALETTE[(PALETTE.indexOf(cfg.color)+1)%PALETTE.length];syncColorBtn();saveCfg();resolveColor();if(S.connected){S.lastQ=``;S.lastM=``;scheduleQ();scheduleM()}render()});
    let copyBtn=el(`button`,{type:`button`,class:`btn team-copy`,id:`team-copy`,text:`复制邀请`,title:`复制邀请信息（地址 + 房间码 + 口令）`,onclick:copyInvite}),
    share=el(`div`,{class:`team-share`,hidden:true},copyBtn,el(`span`,{class:`team-share-hint`,text:`一次复制地址、房间码与口令，发给队友`})),
    startBtn=el(`button`,{type:`button`,class:`btn primary`,id:`team-start`,text:`开启共享`,onclick:()=>{if(!room.value.trim()){room.value=genCode(ROOM_CHARS,6);room.dispatchEvent(new Event(`input`,{bubbles:true}));if(!pass.value.trim()){pass.value=genCode(PASS_CHARS,10);pass.dispatchEvent(new Event(`input`,{bubbles:true}))}}cfg.enabled=true;saveCfg();connect()}}),
    stopBtn=el(`button`,{type:`button`,class:`btn`,id:`team-stop`,text:`停止共享`,onclick:()=>{cfg.enabled=false;saveCfg();connect()}}),
    group=el(`div`,{class:`fgroup team-group`,id:`top-team-group`},
      el(`h2`,{},el(`span`,{text:`队友共享`}),el(`small`,{class:`fgroup-tag`,text:`跨网络 · 端到端加密`})),
      el(`p`,{class:`backup-note team-note`,text:`开启后，你的实时坐标与任务进度会经端到端加密（房间码 + 口令在本机派生密钥）发给同一房间的队友，同时你也能看到他们；云中继只转发密文，队友数据只展示、不写入你的存档。默认关闭，不影响本地存档。`}),
      el(`div`,{class:`team-form`},
        el(`label`,{class:`team-field`},el(`span`,{text:`服务器`}),server),
        el(`div`,{class:`team-field`},el(`span`,{text:`房间码`}),el(`div`,{class:`team-nickrow`},room,roomGen)),
        el(`div`,{class:`team-field`},el(`span`,{text:`口令`}),el(`div`,{class:`team-nickrow`},pass,passGen)),
        el(`label`,{class:`team-field`},el(`span`,{text:`昵称 / 颜色`}),el(`div`,{class:`team-nickrow`},nick,colorBtn))),
      el(`div`,{class:`backup-actions team-actions`},startBtn,stopBtn),
      status,share,members);
    body.append(group);
    S.ui={status,members,startBtn,stopBtn,nick,colorBtn,share};
    render();
  }

  function marksFor(task,mk,layer){
    let zs=window.QUEST_ZONES&&QUEST_ZONES[task.id];if(!zs)return [];
    let layers=((Tt.maps.find(m=>m.key===mk)||{}).layers||[]).length,out=[];
    for(let k in zs)for(let p of zs[k]){if(p.m!==mk)continue;if(layers&&layer&&p.f&&(Array.isArray(p.f)?!p.f.includes(layer):p.f!==layer))continue;out.push(p)}
    return out;
  }
  function isStarted(q,task){
    if(!q||!q.status||q.status[task.id]!==`started`)return false;
    let arr=q.objDone&&q.objDone[task.id]||[],n=task.obj.length,c=0;
    for(let x of arr)if(Number.isInteger(x)&&x>=0&&x<n)c++;
    return !(n>0&&c>=n);
  }
  function buildMultiPanel(t,layer){
    if(!S.connected||S.members.size<1)return null;
    let mk=t.key,groups=new Map(),owners=[{id:cfg.uid,nick:cfg.nick||`我`,color:cfg.color,self:true,q:{objDone:V.objDone,status:V.status}}];
    for(let m of S.members.values())if(m.q&&m.q.status)owners.push(m);
    for(let m of owners)for(let task of y.values()){
      if(!isStarted(m.q,task))continue;
      let marks=marksFor(task,mk,layer);if(!marks.length)continue;
      let g=groups.get(task.id);
      if(!g){g={task,marks,owners:[]};groups.set(task.id,g)}
      g.owners.push(m);
    }
    if(!groups.size)return null;
    let list=[...groups.values()].sort((a,b)=>a.task.i-b.task.i),common=list.filter(g=>g.owners.length>=2),solo=list.filter(g=>g.owners.length===1);
    let box=el(`div`,{class:`map-quest-side is-multi`}),mineOrder=[];for(let v of V.views){if(v.status!==`started`)continue;let zs=window.QUEST_ZONES&&QUEST_ZONES[v.id];if(!zs)continue;let has=!1;for(let k in zs){if(zs[k].some(p=>p.m===mk)){has=!0;break}}has&&mineOrder.push(v.id)}
    box.dataset.count=String(list.length);
    const countTxt=g=>{let poss=g.marks.filter(p=>p.kind===`possible`).length;return poss?`${g.marks.length} 点（${poss} 可能）`:String(g.marks.length)};
    const ownerChips=gs=>{let w=el(`span`,{class:`mq-owners`});for(let o of gs)w.append(el(`i`,{class:`mq-owner`,title:`${o.nick} #${codeOf(o.id)}${o.self?`（你）`:``}`,style:`background:${o.color||PALETTE[0]}`}));return w};
    const objList=(task,mine)=>{
      let zs=window.QUEST_ZONES&&QUEST_ZONES[task.id];if(!zs)return null;
      let keys=Object.keys(zs).filter(k=>zs[k].some(p=>p.m===mk));if(!keys.length)return null;
      let ul=el(`ul`,{class:`mq-objs`});
      for(let k of keys){
        let txt=(task.obj&&task.obj[+k]&&task.obj[+k][0])||`目标 ${+k+1}`;
        let b=mine?el(`button`,{type:`button`,class:`mq-obj`,"data-qid":task.id,"data-obj":String(+k),title:`${+k+1}. ${txt}（点击在地图上定位）`},el(`span`,{class:`mq-obj-txt`,text:txt})):el(`span`,{class:`mq-obj is-mate`,title:txt},el(`span`,{class:`mq-obj-txt`,text:txt}));
        if(mine)b.addEventListener(`click`,()=>{G&&typeof G.jumpQuest===`function`&&G.jumpQuest(task.id,+k)});
        ul.append(el(`li`,{},b));
      }
      return ul;
    };
    const rowFor=(g,isSolo)=>{
      let task=g.task,zh=task.zh||task.en||task.id,mine=g.owners.some(o=>o.self),off=mine&&QUEST_HIDDEN.has(task.id);
      let dot=mine?questColor(Math.max(0,mineOrder.indexOf(task.id))):(g.owners[0].color||PALETTE[0]);
      let row=el(mine?`button`:`div`,Object.assign({class:`mq-task${mine?``:` is-mate`}${isSolo&&!mine?` is-mate-only`:``}`},mine?{type:`button`,"aria-pressed":off?`false`:`true`,title:off?`点击显示该任务在本图的目标标记`:`点击隐藏该任务在本图的目标标记`}:{title:isSolo?`${g.owners[0].nick} #${codeOf(g.owners[0].id)} 的进行中任务`:`${g.owners.map(o=>o.nick+` #`+codeOf(o.id)).join(`、`)} 都在进行`}),
        el(`i`,{class:`mqs-dot`,style:`background:${dot}`}),
        el(`span`,{class:`mqs-name`,text:zh}),
        isSolo&&!mine?el(`span`,{class:`mq-owner-tag`,style:`color:${g.owners[0].color||PALETTE[0]}`},el(`i`,{style:`background:${g.owners[0].color||PALETTE[0]}`}),g.owners[0].nick):ownerChips(g.owners),
        el(`span`,{class:`mqs-n`,text:countTxt(g)}));
      if(mine)row.addEventListener(`click`,()=>{off?QUEST_HIDDEN.delete(task.id):QUEST_HIDDEN.add(task.id),G.setOpen(!0)});
      let item=el(`div`,{class:`mq-item`},row),ol=objList(task,mine);ol&&item.append(ol);
      return item;
    };
    if(common.length){box.append(el(`div`,{class:`mq-group-title`,text:`共有任务 · ${common.length}`}));common.forEach(g=>box.append(rowFor(g,false)))}
    if(solo.length){box.append(el(`div`,{class:`mq-group-title`,text:`各自任务 · ${solo.length}`}));solo.forEach(g=>box.append(rowFor(g,true)))}
    return box;
  }

  if(window.G&&G.subscribe){
    try{S.lastSnap=G.live.snapshot()}catch{}
    G.subscribe(function(snap){S.lastSnap=snap;if(S.connected)scheduleM()});
  }
  if(typeof window.E===`function`){
    var origE=window.E;
    window.E=function(e){origE(e);if(S.connected)scheduleQ();if(S.ui)render()};
  }
  function init(){if(S.inited)return;S.inited=true;buildUI();if(cfg.enabled)connect()}
  if(document.readyState===`complete`)init();else document.addEventListener(`DOMContentLoaded`,init);

  return {
    get enabled(){return cfg.enabled},
    get connected(){return S.connected},
    multiActive:()=>S.connected&&S.members.size>0,
    memberCount:()=>S.members.size,
    questPanel:function(t,layer){try{return buildMultiPanel(t,layer)}catch{return null}},
    sameMapCount:function(key){let n=0;for(let m of S.members.values())if(m.m&&m.m.live&&m.m.mapId===key&&m.m.latest)n++;return n},
    get onMap(){return cfg.onMap},
    toggleMap:function(){cfg.onMap=!cfg.onMap;saveCfg();refreshView()},
    appendMapMarkers:function(overlay,t,ov){
      if(ov||!cfg.onMap||!t)return;
      let list=[];
      for(let m of S.members.values()){let mp=m.m;if(!mp||!mp.live||mp.mapId!==t.key||!mp.latest)continue;let p=mp.latest;if(!Number.isFinite(p.u)||!Number.isFinite(p.v))continue;list.push({m,p})}
      if(!list.length)return;
      let wrap=el(`div`,{class:`map-teammates`,"aria-label":`同图队友`});
      for(let{m:mem,p}of list){
        let code=codeOf(mem.id);
        let title=`${mem.nick||`队友`} #${code}`+(p.x!=null?` · X ${(+p.x).toFixed(2)} / Z ${(+p.z).toFixed(2)}`:``)+(p.heading!=null?` · 朝向 ${Math.round(p.heading)}°`:``);
        let d=el(`div`,{class:`map-teammate`,title,style:`left:${(p.u*100).toFixed(2)}%;top:${(p.v*100).toFixed(2)}%;--tc:${mem.color||`#fff`}`});
        if(p.heading!=null){let a=el(`span`,{class:`map-teammate-arrow`,html:typeof an===`string`?an:``});a.style.transform=`rotate(${p.heading}deg)`;d.append(a)}
        d.append(el(`span`,{class:`map-teammate-name`,text:`${mem.nick||`队友`} #${code}`}));
        wrap.append(d);
      }
      overlay.append(wrap);
    },
    reconnect:connect
  };
})();
