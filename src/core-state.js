// core-state.js — 核心状态、存档、转生，与任务可接判定
"use strict";
var STORY_IDS=new Set;
STORY.forEach(function(s){s.o.forEach(function(o){STORY_IDS.add(o.id)})});
function sanitizeStory(e){var t={};if(!e||typeof e!==`object`)return t;for(var[n,r]of Object.entries(e))r&&STORY_IDS.has(n)&&(t[n]=1);return t}
function sanitizePrestigeLog(e){var t=[];if(Array.isArray(e))for(var n of e)typeof n===`number`&&isFinite(n)&&n>0&&t.push(Math.round(n));return [...new Set(t)].sort((e,t)=>e-t)}
function addPrestigeMoment(e,t){var n=e.prestigeLog||(e.prestigeLog=[]);t=Math.round(t);if(!(t>0)||!isFinite(t))return!1;if(n.some(e=>Math.abs(e-t)<432e5))return!1;return n.push(t),n.sort((e,t)=>e-t),!0}
function prestigeRankOf(e){return e.prestigeRank!=null?e.prestigeRank:Math.min(6,(e.prestigeLog||[]).length)}
function sanitizeLogState(e){var t={};if(!e||typeof e!==`object`)return t;for(var[n,r]of Object.entries(e))typeof r===`number`&&isFinite(r)&&r>=0&&(t[n]=Math.floor(r));return t}
if(typeof QUEST_EXTRAS===`object`){for(let x of QUEST_EXTRAS.tasks||[]){e.tasks.some(t=>t.id===x.id)||e.tasks.push(x)}Object.assign(TREE_OVERLAY,QUEST_EXTRAS.tree||{})}
var a=e,
o=a.tasks,
s=a.traders,
c=a.maps,
l=s.map(e=>e.nick),
u=c.map(e=>e.name),
ARENA_TIDX=s.findIndex(e=>e.id===`竞技场裁判`),
QUEST_HIDDEN=new Set,
UI_DENSITY=`comfortable`,
QUEST_COLORS=[`#b13346`,`#c98a3a`,`#3a8fc9`,`#7a5cc9`,`#3aa47a`,`#c95c8f`,`#a38f29`,`#278691`,`#9b43a3`,`#618235`,`#845133`,`#495aab`],
questColor=i=>{let n=QUEST_COLORS.length;return i<n?QUEST_COLORS[i]:`hsl(${Math.round((i-n)*137.508+12)%360} 55% 40%)`},
QUEST_MARKS=[],
TRADERS=s,
d=[`#9a8866`,`#a15c63`,`#7a7a86`,`#b07b47`,`#4f7d94`,`#54907f`,`#8a6f9e`,`#6b8a4f`,`#c2a14a`,`#5b8fa8`,`#a0533f`],
f=e=>e.maps.map(e=>u[e]??`未知`),
p=e=>e.maps.length?f(e).join(` / `):`不限地图`,
m=e=>{if(!e.maps.length)return`不限地图`;let t=f(e);return t.length===1?t[0]:`${t[0]} +${t.length-1}`},
h=e=>e.toLocaleString(`zh-CN`),
g=(e,t=0)=>e>=100?`100%`:t>0&&e<1?`<1%`:`${Math.round(e)}%`,
_=e=>e?`${e>0?`+`:`−`}${Math.abs(e).toFixed(2)}`:``,
v=`tarkov-quest-tracker/v2`,
y=new Map(o.map(e=>[e.id,e])),
b=()=>({});
(function(){let t=new Map(o.map((e,t)=>[e.id,t]));for(let e of o)e.prereq=[],e.prereqAccept=[],e.unlocks=[],e.prereqAny=[];for(let[n,r]of Object.entries(TREE_OVERLAY)){let i=y.get(n);if(!i)continue;i.prereq=(r.p||[]).map(e=>t.get(e)).filter(e=>e!==undefined),i.prereqAccept=(r.pa||[]).map(e=>t.get(e)).filter(e=>e!==undefined),i.prereqAny=(r.a||[]).map(e=>({n:e.n,ll:e.ll||``,pool:e.pool.map(e=>t.get(e)).filter(e=>e!==undefined),f:e.f}))}o.forEach((e,n)=>{for(let t of[...e.prereq,...e.prereqAccept]){let r=o[t];r&&r.unlocks.push(n)}})})();
var PRESTIGE_RANK=new Map,CN_NUM=`一二三四五六`;
for(let e of o)if(e.zh===`新起点`){let t=/转生任务，([一二三四五六])转/.exec(e.hint||``);t&&PRESTIGE_RANK.set(e.id,CN_NUM.indexOf(t[1])+1)}
var LL_TRADERS=[0,1,3,4,5,6,7];
function defaultTraderLL(){let e={};for(let t of LL_TRADERS)e[t]=1;return e}
function sanitizeTraderLL(e){let t=defaultTraderLL();if(!e||typeof e!=`object`)return t;for(let n of LL_TRADERS){let r=e[n];typeof r==`number`&&r>=1&&(t[n]=Math.min(4,Math.round(r)))}return t}
function x(){let e={level:1,traderLL:defaultTraderLL(),objDone:b(),status:b(),prestigeAt:0,prestigeDismissed:0,keyManual:{},keyLoot:{},keyMode:`pve`,faction:`ANY`,story:{},logState:{},prestigeLog:[],prestigeRank:null,doneSet:new Set,views:[],viewById:new Map};return w(e),O(e),e}
var S=new Set;
for(let e of o)for(let t of e.keys??[])S.add(t.trim());
function C(e){let t={};if(!e||typeof e!=`object`)return t;for(let[n,r]of Object.entries(e))(r===`have`||r===`none`)&&S.has(n)&&(t[n]=r);return t}
function sanitizeKeyLoot(e,t){let n={};for(let r of[t,e])if(r&&typeof r==`object`)for(let[i,a]of Object.entries(r))(a===`loot`||a===`buy`)&&S.has(i)&&(n[i]=a);return n}
function w(e){try{let t=localStorage.getItem(v);if(!t)return;let n=JSON.parse(t);n&&typeof n==`object`&&(typeof n.level==`number`&&n.level>=1&&(e.level=Math.min(99,Math.round(n.level))),n.objDone&&typeof n.objDone==`object`&&(e.objDone=T(n.objDone)),typeof n.prestigeAt==`number`&&n.prestigeAt>0&&(e.prestigeAt=n.prestigeAt),typeof n.prestigeDismissed==`number`&&n.prestigeDismissed>0&&(e.prestigeDismissed=n.prestigeDismissed),e.keyManual=C(n.keyManual),e.keyLoot=sanitizeKeyLoot(n.keyLoot,n.keyManual),e.traderLL=sanitizeTraderLL(n.traderLL),e.story=sanitizeStory(n.story),e.logState=sanitizeLogState(n.logState),e.prestigeLog=sanitizePrestigeLog(n.prestigeLog),e.prestigeRank=typeof n.prestigeRank===`number`&&n.prestigeRank>=0&&n.prestigeRank<=6?Math.round(n.prestigeRank):null,n.keyMode===`all`&&(e.keyMode=`all`),n.status&&typeof n.status==`object`&&(e.status=sanitizeQuestStatus(n.status)),(n.faction===`BEAR`||n.faction===`USEC`)&&(e.faction=n.faction))}catch{}}
function T(e){let t={};for(let[n,r]of Object.entries(e)){if(!Array.isArray(r))continue;let e=y.get(n);if(!e)continue;let i=[...new Set(r.filter(t=>Number.isInteger(t)&&t>=0&&t<e.obj.length))];i.length&&(t[n]=i.sort((e,t)=>e-t))}return t}
function sanitizeQuestStatus(e){let t={};if(!e||typeof e!=`object`)return t;for(let[n,r]of Object.entries(e))(r===`started`||r===`failed`)&&y.has(n)&&(t[n]=r);return t}
function E(e){try{let t={v:2,level:e.level,traderLL:e.traderLL,objDone:e.objDone,status:e.status,exportedAt:new Date().toISOString(),prestigeAt:e.prestigeAt,prestigeDismissed:e.prestigeDismissed,keyManual:e.keyManual,keyLoot:e.keyLoot,keyMode:e.keyMode,faction:e.faction,story:e.story,logState:e.logState,prestigeLog:e.prestigeLog,prestigeRank:e.prestigeRank};localStorage.setItem(v,JSON.stringify(t))}catch{}}
function D(e,t){return t===`ANY`||e.faction===`ANY`||e.faction===t}
function ee(e,t){(t===`ANY`||t===`BEAR`||t===`USEC`)&&(e.faction=t,O(e),E(e))}
function O(e){let t=new Set;for(let[n,r]of Object.entries(e.objDone)){let e=y.get(n);e&&r.length>=e.obj.length&&e.obj.length>0&&t.add(n)}e.doneSet=t;let n=o.filter(t=>D(t,e.faction)).map(n=>k(n,e,t));let r=prestigeRankOf(e)+1;n=n.filter(e=>{let t=PRESTIGE_RANK.get(e.id);return!t||t===r});for(let e of n){let t=PRESTIGE_RANK.get(e.id);t&&(e.zh=`${e.zh} · ${CN_NUM[t-1]}转`)}e.views=n,e.viewById=new Map(n.map(e=>[e.id,e]))}
function acceptedTask(e,t,n){return n.has(e.id)||t.status&&(t.status[e.id]===`started`||t.status[e.id]===`failed`)||(t.objDone[e.id]??[]).length>0}
function k(e,t,n){let r=e.obj.length,i=(t.objDone[e.id]??[]).length,a=r>0&&i>=r,s=e.prereq.filter(e=>{let t=o[e];return t?!n.has(t.id):!1}),pa=(e.prereqAccept||[]).filter(e=>{let r=o[e];return r?!acceptedTask(r,t,n):!1}),g=0;for(let r of e.prereqAny||[]){if(r.f&&t.faction!==`ANY`&&t.faction!==r.f)continue;let i=0;for(let s of r.pool){let r=o[s];r&&D(r,t.faction)&&n.has(r.id)&&i++}i<r.n&&(g+=r.n-i)}let lv=e.lvl>0?e.lvl:0,lo=!lv||(t.level||1)>=lv,ln=e.ll??0,lc=(t.traderLL&&t.traderLL[e.trader])||1,lok=!ln||lc>=ln,q=t.status&&t.status[e.id],u=a?`done`:q===`failed`?`failed`:q===`started`?`started`:s.length===0&&pa.length===0&&g===0&&lo&&lok?`available`:`locked`;return{...e,doneCount:i,total:r,done:a,partial:i>0&&!a,available:u===`available`,started:u===`started`,failed:u===`failed`,status:u,missingPrereq:s.length||g?[...s,...Array(g).fill(-1)]:[],missingAccept:pa,needLevel:lo?0:lv,needLL:lok?0:ln,curLL:lc,mapText:p(e)}}
function A(e,t,n){let r=y.get(t);if(!r||!D(r,e.faction))return;let i=e.objDone[t]?[...e.objDone[t]]:[],a=i.indexOf(n);a>=0?i.splice(a,1):i.push(n),i.length?e.objDone[t]=i.sort((e,t)=>e-t):delete e.objDone[t],O(e),E(e)}
function te(e,t){let n=y.get(t);if(!n)return;let r=e.viewById.get(t);r&&(r.done?delete e.objDone[t]:e.objDone[t]=n.obj.map((e,t)=>t),e.status&&delete e.status[t],O(e),E(e))}
function ne(e,t){let n=[],r=[];for(let i of t){let t=y.get(i);t?D(t,e.faction)&&t.obj.length!==0&&(e.objDone[i]??[]).length!==t.obj.length&&(e.objDone[i]=t.obj.map((e,t)=>t),e.status&&delete e.status[i],n.push(i)):r.push(i)}return n.length&&(O(e),E(e)),{applied:n,unknown:r}}
function markQuestStarted(e,t,n){let a=0,ch=!1,ro=n&&n.length?new Set(n):null;for(let r of t){let t=y.get(r);if(!t||!D(t,e.faction))continue;let i=(e.objDone[r]??[]).length,o=t.obj.length,c=!1;if(ro&&ro.has(r)&&i)delete e.objDone[r],i=0,c=!0;if(o&&i>=o)continue;e.status[r]!==`started`&&(e.status[r]=`started`,c=!0);c&&(a++,ch=!0)}return ch&&(O(e),E(e)),a}
function markQuestFailed(e,t){let n=0;for(let r of t){let t=y.get(r);if(!t||!D(t,e.faction))continue;let i=(e.objDone[r]??[]).length,a=t.obj.length;if(a&&i>=a)continue;e.status[r]!==`failed`&&(e.status[r]=`failed`,n++)}return n&&(O(e),E(e)),n}
function applyPrestigeBoundary(e,t,o,n){t=Math.max(0,Math.round(t)||0);let oq=o||{},nq=n||{},nc=new Set(nq.completed||[]),nt=new Set(nq.taken||[]),nf=new Set(nq.failed||[]);for(let id of oq.completed||[])if(!nc.has(id)&&e.objDone[id]){let r=y.get(id);r&&e.objDone[id].length>=r.obj.length&&delete e.objDone[id]}for(let id of oq.taken||[])if(!nt.has(id)&&e.status&&e.status[id]===`started`)delete e.status[id];for(let id of oq.failed||[])if(!nf.has(id)&&e.status&&e.status[id]===`failed`)delete e.status[id];e.prestigeAt=t,O(e),E(e)}
function re(e,t){e.prestigeAt=Math.max(0,Math.round(t)||0),e.prestigeAt>0&&(e.objDone={},e.level=1,e.traderLL=defaultTraderLL(),e.keyManual={},e.keyLoot={},e.status={},e.story={}),O(e),E(e)}
function ie(e){e.prestigeAt=0,E(e)}
function ae(e,t,n){S.has(t)&&(n===`loot`||n===`buy`?e.keyLoot[t]=n:n===null?delete e.keyManual[t]:e.keyManual[t]=n,E(e))}
function oe(e){let t=Object.keys(e.keyManual).length;return e.keyManual={},E(e),t}
function se(e,t){e.keyMode=t,E(e)}
function setPlayerLevel(e,t){let n=Math.round(Number(t));Number.isFinite(n)&&(n=Math.max(1,Math.min(99,n)),e.level=n,O(e),E(e))}
function setTraderLL(e,t,n){if(LL_TRADERS.includes(t)){let r=Math.round(Number(n));r>=1&&r<=4&&(e.traderLL[t]=r,O(e),E(e))}}
function ce(e){let t={v:2,level:e.level,traderLL:e.traderLL,objDone:e.objDone,status:e.status,exportedAt:new Date().toISOString(),prestigeAt:e.prestigeAt,prestigeDismissed:e.prestigeDismissed,keyManual:e.keyManual,keyLoot:e.keyLoot,keyMode:e.keyMode,faction:e.faction,story:e.story,logState:e.logState,prestigeLog:e.prestigeLog,prestigeRank:e.prestigeRank};return JSON.stringify(t,null,2)}
function le(e,t){let n;try{n=JSON.parse(t)}catch{return{ok:!1,tasks:0,message:`文件不是合法的 JSON`}}if(!n||typeof n!=`object`)return{ok:!1,tasks:0,message:`文件内容不是存档格式`};let r=n;if(!r.objDone||typeof r.objDone!=`object`)return{ok:!1,tasks:0,message:`存档里没有 objDone 字段`};let i=T(r.objDone),a=Object.keys(i).length,o=Object.keys(r.objDone).length-a;return e.objDone=i,e.status=sanitizeQuestStatus(r.status),typeof r.level==`number`&&(e.level=Math.max(1,Math.min(99,Math.round(r.level)))),typeof r.prestigeAt==`number`&&r.prestigeAt>0&&(e.prestigeAt=r.prestigeAt),typeof r.prestigeDismissed==`number`&&r.prestigeDismissed>0&&(e.prestigeDismissed=r.prestigeDismissed),e.keyManual=C(r.keyManual),e.keyLoot=sanitizeKeyLoot(r.keyLoot,r.keyManual),e.traderLL=sanitizeTraderLL(r.traderLL),e.story=sanitizeStory(r.story),e.logState=sanitizeLogState(r.logState),e.prestigeLog=sanitizePrestigeLog(r.prestigeLog),e.prestigeRank=typeof r.prestigeRank===`number`&&r.prestigeRank>=0&&r.prestigeRank<=6?Math.round(r.prestigeRank):null,e.keyMode=r.keyMode===`all`?`all`:`pve`,e.faction=r.faction===`BEAR`||r.faction===`USEC`?r.faction:`ANY`,O(e),E(e),{ok:!0,tasks:a,message:`已导入 ${a} 条任务的进度${o>0?`（${o} 条任务 id 不在当前数据里，已跳过）`:``}`}}
function j(e){e.objDone={},e.level=1,e.traderLL=defaultTraderLL(),e.keyManual={},e.keyLoot={},e.status={},e.story={},O(e),E(e)}
function ue(e){let t=s.map((e,t)=>({index:t,total:0,done:0,open:0})),n=c.map((e,t)=>({index:t,total:0,done:0,open:0})),r=0,i=0,a=0,o=0,l=0,u=0,d=0,f=0;for(let s of e.views){f+=s.total,d+=s.doneCount,s.done&&(r+=1),s.available&&(i+=1),s.kappa&&(a+=1,s.done&&(o+=1)),s.dspt&&(l+=1,s.done&&(u+=1));let e=t[s.trader];e&&(e.total+=1,s.done?e.done+=1:e.open+=1);for(let e of s.maps){let t=n[e];t&&(t.total+=1,s.done?t.done+=1:t.open+=1)}}return{total:e.views.length,done:r,open:e.views.length-r,available:i,kappaTotal:a,kappaDone:o,dsptTotal:l,dsptDone:u,byTrader:t,byMap:n,objectivesDone:d,objectivesTotal:f}}
