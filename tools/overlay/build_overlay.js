// 覆盖表管线第 4 步：dataset.json + task_pages/ + tree_task_edges.json → ../../data/tree-overlay.js
const fs=require('fs'),path=require('path');
const d=require('./dataset.json');
const byId=new Map(d.tasks.map(t=>[t.id,t]));
const idset=new Set(d.tasks.map(t=>t.id));
const {parseDetail}=require('./parse_detail.js');

const preP=new Map(), preA=new Map(), unlP=new Map(), unlA=new Map(), poolCards=new Map();
const poolStatuses={};
const statusOf=inner=>{const m=(inner||'').match(/\((完成任务|接受任务|完成解锁|接受解锁|冲突任务)\)/);return m?m[1]:'?'};
for(const t of d.tasks){
  const html=fs.readFileSync(path.join(__dirname,'task_pages',t.id+'.html'),'utf8');
  const cards=parseDetail(html);
  const pp=new Set(), pa=new Set(), up=new Set(), ua=new Set(), pc=[];
  for(const c of cards){
    const title=c.title.trim();
    if(title==='前置任务'){
      for(const l of c.links){ if(!idset.has(l.id)) continue; const st=statusOf(l.inner);
        if(st==='完成任务') pp.add(l.id); else if(st==='接受任务') pa.add(l.id); else console.log('UNEXPECTED pre status', t.zh, st, l.id); }
    } else if(title==='解锁任务'){
      for(const l of c.links){ if(!idset.has(l.id)) continue; const st=statusOf(l.inner);
        if(st==='完成解锁') up.add(l.id); else if(st==='接受解锁') ua.add(l.id); else console.log('UNEXPECTED unl status', t.zh, st, l.id); }
    } else if(/^前置任务 ·/.test(title)){
      const mm=title.match(/任意\s*(\d+)\s*个\s*(LL\d+)/);
      for(const l of c.links){ const st=statusOf(l.inner); poolStatuses[st]=(poolStatuses[st]||0)+1; }
      pc.push({n:mm?+mm[1]:null,ll:mm?mm[2]:'',pool:c.links.map(l=>l.id).filter(x=>idset.has(x))});
    }
  }
  preP.set(t.id,pp); preA.set(t.id,pa); unlP.set(t.id,up); unlA.set(t.id,ua); poolCards.set(t.id,pc);
}
console.log('pool link statuses', poolStatuses);
const Cmp=new Set(), Acp=new Set();
for(const [id,s] of preP) for(const a of s) Cmp.add(a+'>'+id);
for(const [id,s] of unlP) for(const b of s) Cmp.add(id+'>'+b);
for(const [id,s] of preA) for(const a of s) Acp.add(a+'>'+id);
for(const [id,s] of unlA) for(const b of s) Acp.add(id+'>'+b);
const zh=id=>(byId.get(id)||{}).zh||id;
const show=s=>{const[a,b]=s.split('>');return zh(a)+' -> '+zh(b);};
console.log('complete relations', Cmp.size, 'accept relations', Acp.size);
const both=[...Cmp].filter(s=>Acp.has(s));
console.log('in both:', both.length, both.map(show));
console.log('accept list:', [...Acp].map(show));

const edges=require('./tree_task_edges.json');
const allR=new Set([...Cmp,...Acp]);
const resolved=[], dropped=[];
for(const e of edges){
  const a=e.from_task_id, b=e.to_task_id;
  if(Cmp.has(a+'>'+b)||Cmp.has(b+'>'+a)||Acp.has(a+'>'+b)||Acp.has(b+'>'+a)) continue;
  let fixed=null, dir=null;
  const ta=byId.get(a), tb=byId.get(b);
  for(const s of allR){ const [x,y]=s.split('>'); const tx=byId.get(x), ty=byId.get(y);
    if(tx.zh===ta.zh&&ty.zh===tb.zh&&tx.trader===ta.trader&&ty.trader===tb.trader){fixed=s;dir='fwd';break;}
    if(tx.zh===tb.zh&&ty.zh===ta.zh&&tx.trader===tb.trader&&ty.trader===ta.trader){fixed=s;dir='rev';break;}
  }
  if(fixed){ const set=Cmp.has(fixed)?Cmp:Acp; const rel=dir==='fwd'?a+'>'+b:b+'>'+a; if(set.has(rel)) continue; set.add(rel); resolved.push(rel+' (by '+fixed+')'); }
  else dropped.push(a+'>'+b);
}
console.log('undetermined resolved:', resolved.map(s=>show(s.split(' ')[0])+' '+s.split(' ').slice(1).join(' ')));
console.log('undetermined dropped:', dropped.map(show));
console.log('after tree: complete', Cmp.size, 'accept', Acp.size);

const overlay={};
const ensure=id=>(overlay[id]||(overlay[id]={p:[],pa:[],a:[]}));
for(const s of Cmp){const[a,b]=s.split('>'); ensure(b).p.push(a);}
for(const s of Acp){const[a,b]=s.split('>'); ensure(b).pa.push(a);}
for(const [id,cards] of poolCards){
  if(!cards.length) continue;
  const t=byId.get(id); const hint=t.hint||'';
  const bm=hint.match(/BEAR[：:]\s*完成\s*任意\s*(\d+)/), um=hint.match(/USEC[：:]\s*完成\s*任意\s*(\d+)/);
  const split=bm&&um&&+bm[1]!==+um[1];
  const groups=new Map();
  for(const c of cards){ let f; if(split){f=c.n===+bm[1]?'BEAR':c.n===+um[1]?'USEC':undefined;} const key=c.n+'|'+(f||''); const g=groups.get(key)||{n:c.n,ll:c.ll||'',pool:new Set(),f}; c.pool.forEach(x=>g.pool.add(x)); groups.set(key,g); }
  ensure(id).a=[...groups.values()].map(g=>{const o={n:g.n,ll:g.ll||'',pool:[...g.pool].sort()}; if(g.f)o.f=g.f; return o;});
}
const out={};
for(const id of Object.keys(overlay).sort()){ const v=overlay[id]; v.p=[...new Set(v.p)].sort(); v.pa=[...new Set(v.pa)].sort().filter(x=>!v.p.includes(x)); if(v.p.length||v.pa.length||v.a.length) out[id]=v; }
const outFile=path.join(__dirname,'..','..','data','tree-overlay.js');
fs.writeFileSync(outFile,'var TREE_OVERLAY='+JSON.stringify(out)+';\n');
console.log('overlay tasks', Object.keys(out).length, 'tasks w/ complete prereq', Object.values(out).filter(v=>v.p.length).length, 'tasks w/ accept prereq', Object.values(out).filter(v=>v.pa.length).length, 'tasks w/ pool', Object.values(out).filter(v=>v.a.length).length);
console.log('输出:', outFile, fs.statSync(outFile).size, 'bytes');
