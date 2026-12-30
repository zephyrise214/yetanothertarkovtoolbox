// story-panel.js — 剧情面板
"use strict";
var STORY_ICON=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H17l3 3v13.5A1.5 1.5 0 0 1 18.5 21h-12A1.5 1.5 0 0 1 5 19.5z"/><path d="M8.5 8.5h6"/><path d="M8.5 12h6"/><path d="M8.5 15.5h4"/></svg>`;
function storyPanel(e){
var open=!1,cur=null;
var btn=M(`button`,{class:`icon-btn always`,id:`open-story`,type:`button`,"aria-label":`主线剧情`},M(`span`,{class:`kico`,html:STORY_ICON}),M(`span`,{class:`txt`,text:`剧情`})),
veil=M(`div`,{class:`drawer-veil`,"data-open":`false`}),
ttl=M(`div`,{class:`ttl`}),
close=M(`button`,{class:`drawer-close`,type:`button`,"aria-label":`关闭主线剧情`,text:`×`}),
body=M(`div`,{class:`drawer-body storybody`}),
panel=M(`section`,{class:`drawer storypanel`,"data-open":`false`,role:`dialog`,"aria-modal":`true`,"aria-label":`主线剧情`},M(`div`,{class:`drawer-head`},ttl,close),body);
function stats(){var d=0,t=0;for(const s of STORY){t+=s.o.length;for(var o of s.o)if(e.story()[o.id])d++}return{d,t}}
function stateOf(d,t){return d<=0?`未开始`:d>=t?`已完成`:`进行中`}
function pct(d,t){return t?Math.round(d/t*100):0}
function itemText(it){
  var n=it[0],c=it[1],k=it[2];
  return k===2?`钥匙 · ${n}`:`${n} ×${(c||1).toLocaleString(`zh-CN`)}`;
}
function objRow(s,o,now){
  var done=!!e.story()[o.id];
  var row=M(`div`,{class:`so-row${done?` is-done`:``}${now?` is-now`:``}`,role:`button`,tabindex:`0`,"aria-pressed":done?`true`:`false`});
  var meta=M(`div`,{class:`so-meta`});
  var hasMeta=!1;
  if(o.mp)for(var m of o.mp){meta.append(M(`span`,{class:`so-chip so-map`,text:`${m[0]} · ${m[1]}`,title:`目标位置：${m[0]} ${m[1]}`}));hasMeta=!0}
  if(o.it)for(var it of o.it){meta.append(M(`span`,{class:`so-chip so-item k${it[2]}`,text:itemText(it)}));hasMeta=!0}
  var head=M(`div`,{class:`so-head`},M(`span`,{class:`so-title`,text:o.t}),now?M(`span`,{class:`so-now`,text:`当前`}):null);
  var ahead=s.o.slice(0,s.o.indexOf(o)+1).some(x=>!e.story()[x.id]);
  if(ahead){
    var fill=M(`button`,{class:`so-fill`,type:`button`,title:`把第 1 到第 ${o.n} 个目标一起标记完成`,text:`勾到此`});
    fill.addEventListener(`click`,ev=>{ev.stopPropagation();e.mark(s.o.slice(0,s.o.indexOf(o)+1).map(x=>x.id));render()});
    head.append(fill);
  }
  var main=M(`div`,{class:`so-main`},head,hasMeta?meta:null);
  row.append(M(`span`,{class:`so-check`,html:done?Cn:``}),M(`span`,{class:`so-idx`,text:String(o.n)}),main);
  if(o.h)row.append(M(`div`,{class:`so-hint`,text:o.h}));
  var toggle=()=>{e.toggle(o.id);render()};
  row.addEventListener(`click`,toggle);
  row.addEventListener(`keydown`,ev=>{
    if(ev.key===`Enter`||ev.key===` `){ev.preventDefault();toggle();return}
    if(ev.key===`ArrowDown`||ev.key===`ArrowUp`){
      ev.preventDefault();
      var list=row.closest(`.so-list`);if(!list)return;
      var rows=[...list.querySelectorAll(`.so-row`)];
      var next=rows[rows.indexOf(row)+(ev.key===`ArrowDown`?1:-1)];
      if(next)next.focus();
    }
  });
  return row;
}
function storyDetail(s){
  var d=0;for(var o of s.o)if(e.story()[o.id])d++;
  var t=s.o.length,now=!1;
  var frag=document.createDocumentFragment();
  frag.append(M(`button`,{class:`btn ghost story-back`,type:`button`,text:`← 全部剧情`,onclick:()=>{cur=null;render()}}));
  if(s.d)frag.append(M(`p`,{class:`story-desc`,text:s.d}));
  if(s.u&&s.u.length){
    var ul=M(`div`,{class:`story-unlock`},M(`span`,{class:`su-label`,text:`解锁条件`}));
    for(var u of s.u)ul.append(M(`div`,{class:`su-item`,text:u}));
    frag.append(ul);
  }
  frag.append(M(`div`,{class:`keyprog storyprog`},M(`div`,{class:`keyprog-bar`},M(`i`,{style:`width:${pct(d,t)}%`})),M(`span`,{text:`已完成 ${d} / ${t} 个目标`})));
  var list=M(`div`,{class:`so-list`});
  for(var o of s.o){
    var isNow=!now&&!e.story()[o.id];
    if(isNow)now=!0;
    list.append(objRow(s,o,isNow));
  }
  frag.append(list);
  frag.append(M(`div`,{class:`story-foot`,text:`进度保存在本机；日志只能识别任务，剧情目标需要手动勾选。↑/↓ 切换目标，空格勾选，行内「勾到此」可一次补齐前面的步骤。`}));
  return frag;
}
function storyList(){
  var frag=document.createDocumentFragment();
  frag.append(M(`p`,{class:`story-desc`,text:`共 ${STORY.length} 条主线剧情。按顺序逐条勾选目标，进度会随任务进度一起备份。`}));
  for(const s of STORY){
    var d=0;for(var o of s.o)if(e.story()[o.id])d++;
    var t=s.o.length;
    var card=M(`button`,{class:`story-card`,type:`button`},
      M(`div`,{class:`sc-top`},M(`span`,{class:`sc-name`,text:s.zh}),M(`span`,{class:`sc-en`,text:s.en})),
      M(`div`,{class:`sc-bar`},M(`i`,{style:`width:${pct(d,t)}%`})),
      M(`div`,{class:`sc-meta`},M(`span`,{class:`sc-count`,text:`${d} / ${t} 目标`}),M(`span`,{class:`sc-state s-${stateOf(d,t)}`,text:stateOf(d,t)})));
    card.addEventListener(`click`,()=>{cur=s.id;render();body.scrollTop=0});
    frag.append(card);
  }
  return frag;
}
function render(){
  var st=stats(),s=cur?STORY.find(x=>x.id===cur):null;
  if(s){ttl.replaceChildren(M(`h2`,{text:s.zh}),M(`div`,{class:`en`,text:s.en}))}
  else{ttl.replaceChildren(M(`h2`,{text:`主线剧情`}),M(`div`,{class:`en`,text:`已完成 ${st.d} / ${st.t} 个目标`}))}
  body.replaceChildren(s?storyDetail(s):storyList());
  body.scrollTop=0;
}
function setOpen(v){
  if(v&&e.beforeOpen)e.beforeOpen();
  open=v;panel.dataset.open=v?`true`:`false`;veil.dataset.open=v?`true`:`false`;
  btn.setAttribute(`aria-pressed`,v?`true`:`false`);
  if(v){render();body.scrollTop=0}
}
btn.addEventListener(`click`,()=>setOpen(!open));
close.addEventListener(`click`,()=>setOpen(!1));
veil.addEventListener(`click`,()=>setOpen(!1));
document.addEventListener(`keydown`,ev=>{if(open&&ev.key===`Escape`){ev.stopPropagation();setOpen(!1)}});
render();
return{button:btn,nodes:[veil,panel],open:()=>setOpen(!0),close:()=>setOpen(!1),isOpen:()=>open,refresh:render,back:()=>{cur=null;render()}};
}
