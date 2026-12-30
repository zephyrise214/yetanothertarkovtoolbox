// profile.js — 我的档案：等级与商人好感
"use strict";
var PROFILE_LL=[0,1,3,4,5,6,7],profileSum=B(`span`,{class:`profile-sum`}),
profileLvInput=B(`input`,{class:`profile-lv`,type:`number`,min:`1`,max:`99`,step:`1`,inputmode:`numeric`,"aria-label":`玩家等级`}),
profileDec=B(`button`,{class:`profile-step`,type:`button`,"aria-label":`等级减一`,text:`−`}),
profileInc=B(`button`,{class:`profile-step`,type:`button`,"aria-label":`等级加一`,text:`+`}),
profileLLBtns=new Map(),profileLLHost=B(`div`,{class:`profile-lls`});
for(let t of PROFILE_LL){let r=new Map(),i=B(`span`,{class:`ll-seg`,role:`group`,"aria-label":`${l[t]??t} 好感等级`});for(let n of[1,2,3,4]){let a=B(`button`,{type:`button`,text:String(n),"aria-label":`${l[t]??t} LL${n}`});a.addEventListener(`click`,()=>{setTraderLL(V,t,n),$()}),r.set(n,a),i.append(a)}profileLLBtns.set(t,r),profileLLHost.append(B(`div`,{class:`ll-cell`},B(`span`,{class:`ll-name`,text:l[t]??String(t)}),i))}
profileDec.addEventListener(`click`,()=>{setPlayerLevel(V,V.level-1),$()}),profileInc.addEventListener(`click`,()=>{setPlayerLevel(V,V.level+1),$()}),profileLvInput.addEventListener(`change`,()=>{setPlayerLevel(V,profileLvInput.value),$()}),profileLvInput.addEventListener(`keydown`,e=>{e.key===`Enter`&&profileLvInput.blur()});
var profileBox=B(`details`,{class:`profile-box`},B(`summary`,{class:`profile-head`},B(`span`,{class:`profile-title`,text:`我的档案`}),profileSum,B(`span`,{class:`profile-chev`,"aria-hidden":`true`,text:`▾`})),B(`div`,{class:`profile-body`},B(`div`,{class:`profile-line`},B(`span`,{class:`flabel profile-lab`,text:`等级`}),profileDec,profileLvInput,profileInc,B(`span`,{class:`profile-tip`,text:`任务要求 Lv N+ 时使用`})),B(`div`,{class:`profile-line profile-line-ll`},B(`span`,{class:`flabel profile-lab`,text:`好感`}),profileLLHost)));
window.innerWidth>700&&(profileBox.open=!0);
var renderProfile=()=>{let e=V.level||1,t=PROFILE_LL.map(e=>V.traderLL&&V.traderLL[e]||1),n=t.every(e=>e===t[0]);profileSum.textContent=`Lv ${e} · 好感 ${n?`全 LL${t[0]}`:[...PROFILE_LL.map((e,n)=>t[n]!==1?`${l[e]??e} LL${t[n]}`:``).filter(Boolean),...t.includes(1)?[`其余 LL1`]:[]].join(` / `)}`,profileLvInput.value=String(e);for(let[e,n]of profileLLBtns)for(let[t,r]of n)r.setAttribute(`aria-pressed`,(V.traderLL&&V.traderLL[e]||1)===t?`true`:`false`)};
renderProfile();
