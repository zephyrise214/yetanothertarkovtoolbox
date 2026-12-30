// topbar.js — 顶栏与剧情实例
"use strict";
var St=storyPanel({story:()=>V.story,toggle:id=>{V.story[id]?delete V.story[id]:V.story[id]=1,E(V)},mark:ids=>{ids.forEach(id=>{V.story[id]=1}),E(V)},toast:e=>tr(e),beforeOpen:()=>{U.isOpen()&&U.close(),K.isOpen()&&K.close(),En&&Q()}});
var searchToggle=B(`button`,{class:`icon-btn search-toggle`,type:`button`,"aria-label":`搜索任务`,title:`搜索任务`,"aria-expanded":`false`},B(`span`,{class:`kico`,html:wn})),searchClose=B(`button`,{class:`search-close`,type:`button`,text:`取消`}),Rn=B(`header`,{class:`topbar`},B(`div`,{class:`brand`},B(`strong`,{text:`塔科夫小工具箱`}),B(`span`,{text:`TOOLBOX`})),B(`div`,{class:`search`},B(`span`,{html:wn}),W,B(`button`,{class:`clear`,type:`button`,"aria-label":`清空搜索`,text:`×`,onclick:()=>{H.q=``,W.value=``,Y(),W.focus()}})),searchClose,searchToggle,B(`div`,{class:`head-right`},G.button,U.button,St.button,K.button)),setTopSearch=e=>{Rn.classList.toggle(`search-open`,e),searchToggle.setAttribute(`aria-expanded`,e?`true`:`false`),e&&requestAnimationFrame(()=>{W.focus(),W.select()})};
searchToggle.addEventListener(`click`,()=>setTopSearch(!0));
searchClose.addEventListener(`click`,()=>{setTopSearch(!1),searchToggle.focus()});
Rn.append(K.panel);
