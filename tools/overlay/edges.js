// 覆盖表管线第 3 步：eftarkov 任务树页 → tree_task_edges.json（页面缓存在 task-tree.html，缺失时自动抓取）
const fs = require('fs');
const path = require('path');
const PAGE = path.join(__dirname, 'task-tree.html');

async function getHtml() {
  if (fs.existsSync(PAGE)) return fs.readFileSync(PAGE, 'utf8');
  const r = await fetch('https://www.eftarkov.com/task-tree', { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const html = await r.text();
  fs.writeFileSync(PAGE, html);
  return html;
}

(async () => {
  const html = await getHtml();
  const m = html.match(/window\.TASK_TREE_EDGES=(\[[\s\S]*?\]);/);
  if (!m) { console.log('no match'); process.exit(1); }
  const edges = JSON.parse(m[1]);
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, 'dataset.json'), 'utf8'));
  const ids = new Set(d.tasks.map(t => t.id));
  const tt = edges.filter(e => /^[0-9a-f]{24}$/.test(e.from_task_id) && /^[0-9a-f]{24}$/.test(e.to_task_id));
  console.log('edges total', edges.length, 'task-task', tt.length, 'types', [...new Set(edges.map(e => e.relation_type))]);
  const inOur = tt.filter(e => ids.has(e.from_task_id) && ids.has(e.to_task_id));
  console.log('task-task both in our 544:', inOur.length, 'targets', new Set(inOur.map(e => e.to_task_id)).size, 'sources', new Set(inOur.map(e => e.from_task_id)).size);
  fs.writeFileSync(path.join(__dirname, 'tree_task_edges.json'), JSON.stringify(inOur));
  const byId = new Map(d.tasks.map(t => [t.id, t]));
  for (const id of ['6a884d69d35a46046d0e808a', '5bc479e586f7747f376c7da3', '596760e186f7741e11214d58', '67a0972e77dd677f600804bd']) {
    const ins = inOur.filter(e => e.to_task_id === id).map(e => (byId.get(e.from_task_id) || {}).zh + '(' + e.from_task_id + ')');
    const outs = inOur.filter(e => e.from_task_id === id).map(e => (byId.get(e.to_task_id) || {}).zh + '(' + e.to_task_id + ')');
    console.log('\n', byId.get(id).zh, id, '| IN:', ins, '| OUT:', outs);
  }
  const hints = d.tasks.filter(t => /任意/.test(t.hint));
  const hintWithIn = hints.filter(t => inOur.some(e => e.to_task_id === t.id));
  console.log('\nhint tasks', hints.length, 'with tree in-edge', hintWithIn.length, hintWithIn.map(t => t.zh));
})();
