// 覆盖表管线第 2 步：dataset.json → task_pages/<id>.html（抓取 eftarkov 详情页，已有缓存跳过）
const fs = require('fs');
const path = require('path');
const d = require('./dataset.json');
const ids = d.tasks.map(t => t.id);
const dir = path.join(__dirname, 'task_pages');
const todo = ids.filter(id => !fs.existsSync(path.join(dir, id + '.html')) || fs.statSync(path.join(dir, id + '.html')).size < 5000);
fs.mkdirSync(dir, { recursive: true });
console.log('to fetch', todo.length, 'of', ids.length);
let done = 0, fail = 0, idx = 0;
const CONC = 8;
async function worker() {
  while (idx < todo.length) {
    const id = todo[idx++];
    const file = path.join(dir, id + '.html');
    let ok = false;
    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 30000);
        const r = await fetch('https://www.eftarkov.com/task/' + id, { signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
        clearTimeout(t);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const html = await r.text();
        fs.writeFileSync(file, html);
        ok = true;
      } catch (e) {
        await new Promise(r => setTimeout(r, 800 * (attempt + 1)));
      }
    }
    if (ok) done++; else { fail++; console.log('FAIL', id); }
    if ((done + fail) % 25 === 0) console.log('progress', done + fail, '/', todo.length, 'fail', fail);
  }
}
(async () => {
  await Promise.all(Array.from({ length: CONC }, worker));
  console.log('DONE ok', done, 'fail', fail);
})();
