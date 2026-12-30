// 覆盖表管线第 1 步：../../data/quest-data.js（var e）→ dataset.json
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', '..', 'data', 'quest-data.js');
const s = fs.readFileSync(SRC, 'utf8');
const i = s.indexOf('var e = {');
if (i < 0) { console.error('未找到 var e 声明:', SRC); process.exit(1); }
const start = s.indexOf('{', i);
const end = s.lastIndexOf('};');
const e = eval('(' + s.slice(start, end + 1) + ')');
const out = {
  meta: e.meta,
  tasks: e.tasks.map(t => ({ id: t.id, zh: t.zh, en: t.en, trader: t.trader, prereq: t.prereq, unlocks: t.unlocks, hint: t.hint || '', faction: t.faction, pve: t.pve, arena: t.arena }))
};
fs.writeFileSync(path.join(__dirname, 'dataset.json'), JSON.stringify(out));
console.log('tasks', out.tasks.length);
const hintTasks = out.tasks.filter(t => /任意/.test(t.hint));
console.log('hint 任意 tasks', hintTasks.length);
console.log('sample hints', [...new Set(hintTasks.map(t => t.hint))].slice(0, 8));
console.log('prereq nonempty', out.tasks.filter(t => t.prereq.length).length, 'unlocks nonempty', out.tasks.filter(t => (t.unlocks || []).length).length);
console.log('factions', [...new Set(out.tasks.map(t => t.faction))]);
console.log('ids sample', out.tasks.slice(0, 3).map(t => t.id + ':' + t.zh));
