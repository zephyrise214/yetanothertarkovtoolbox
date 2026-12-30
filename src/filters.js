// filters.js — 筛选与排序控件
"use strict";
// traderBar 由 task-list.js 赋值；先声明以还原原模块的 var 提升（filters 构建时它为 undefined）
var traderBar;
var zn=(e,t,n,r,i)=>{let a=B(`button`,{class:`chip`,type:`button`,"aria-pressed":t?`true`:`false`});if(r){let e=B(`i`,{class:`dot`});e.style.background=r,a.append(e)}return a.append(B(`span`,{text:e})),n!=null&&n!==``&&a.append(B(`span`,{class:`n`,text:n})),a.addEventListener(`click`,i),a
},renderTraderBar=()=>{
let list=ue(V).byTrader.filter(e=>e.total);
traderBar.replaceChildren();
for(let t of list){
  let i=t.index,a=TRADERS[i];
  let muted=!!(H.arenaOnly&&i===ARENA_TIDX);
  let o=B(`button`,{class:`trader-card`,type:`button`,"aria-pressed":!muted&&H.traders.has(i)?`true`:`false`,"data-trader":a.id,title:muted?`已过滤竞技场裁判任务`:l[i]??`?`,disabled:muted?!0:void 0,"aria-disabled":muted?`true`:`false`},
    B(`span`,{class:`tc-name`,text:l[i]??`?`}),
    B(`span`,{class:`tc-portrait`},B(`span`,{class:`tc-ph`,text:(l[i]??`?`).slice(0,1)}),TRADER_IMGS[a.id]?B(`img`,{src:TRADER_IMGS[a.id],alt:l[i]??``,loading:`lazy`,onerror:e=>{e.currentTarget.remove()}}):null,!muted&&H.traders.has(i)?B(`span`,{class:`tc-check`,html:Cn}):null),B(`span`,{class:`seg-n`,text:`${t.done}/${t.total}`}));
  muted||o.addEventListener(`click`,()=>{H.traders.has(i)?H.traders.clear():(H.traders.clear(),H.traders.add(i)),J(),Y()});
  traderBar.append(o);
}
},statusHost=B(`div`,{class:`segmented`,role:`group`,"aria-label":`完成状态`}),
mapChipsHost=B(`div`,{class:`chips`}),
kappaInput=B(`input`,{type:`checkbox`,onchange:e=>{H.kappaOnly=e.target.checked,J(),Y()}}),
kappaLabel=B(`span`,{text:`仅 Kappa 必做`}),
arenaInput=B(`input`,{type:`checkbox`,onchange:e=>{H.arenaOnly=e.target.checked,H.arenaOnly&&H.traders.delete(ARENA_TIDX),J(),Y()}}),
advRow=B(`div`,{class:`adv-row`},B(`label`,{class:`adv-check`},kappaInput,kappaLabel),B(`label`,{class:`adv-check`},arenaInput,B(`span`,{text:`过滤竞技场裁判任务`}))),
sortSelect=B(`select`,{class:`sort`,"aria-label":`排序`}),
filterCount=B(`span`,{class:`tool-n`,style:`display:none`}),
filterToggle=B(`button`,{class:`filter-toggle`,type:`button`,"aria-expanded":`false`},B(`span`,{text:`筛选`}),filterCount),
activeRow=B(`div`,{class:`frow active-row`,style:`display:none`}),
activeBox=B(`div`,{class:`active-chips`}),progressHost=B(`div`,{class:`filter-progress`},B(`span`,{class:`fp-label`,text:`总进度`}),B(`div`,{class:`fp-track`},B(`i`)),B(`span`,{class:`fp-text`})),renderProgress=e=>{let t=e.total?Math.round(e.done/e.total*100):0;progressHost.querySelector(`.fp-track i`).style.width=`${t}%`,progressHost.querySelector(`.fp-text`).textContent=`${g(t,e.done)} · 已完成 ${e.done} / ${e.total}`},
filterPanel=B(`section`,{class:`filter-panel`,"aria-label":`任务筛选`},filterToggle,progressHost,profileBox,B(`div`,{class:`filter-rows`},B(`div`,{class:`frow frow-traders`},B(`span`,{class:`flabel`,text:`商人`}),traderBar),B(`div`,{class:`frow`},B(`span`,{class:`flabel`,text:`地图`}),mapChipsHost),B(`div`,{class:`frow`},B(`span`,{class:`flabel`,text:`状态`}),statusHost),B(`div`,{class:`frow`},B(`span`,{class:`flabel`,text:`高级`}),advRow),B(`div`,{class:`frow`},B(`span`,{class:`flabel`,text:`排序`}),sortSelect),activeRow)),
closePops=()=>{};
for(let[e,t]of[[`default`,`默认排序`],[`map`,`按地图分组`],[`level`,`按等级门槛`],[`reward`,`按经验值`]]){let n=B(`option`,{value:e,text:t});H.sort===e&&(n.selected=!0),sortSelect.append(n)}
sortSelect.addEventListener(`change`,()=>{H.sort=sortSelect.value,saveFilters(),Y()});
filterToggle.addEventListener(`click`,()=>{let e=filterPanel.dataset.open===`true`;filterPanel.dataset.open=e?`false`:`true`,filterToggle.setAttribute(`aria-expanded`,e?`false`:`true`)});
