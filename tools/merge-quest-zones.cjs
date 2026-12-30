// Merge missing objective coordinates from a normalized Tarkov.dev task snapshot.
// Usage: node tools/merge-quest-zones.cjs snapshot.json [--write]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const input = process.argv[2];
if (!input || input.startsWith('--')) throw new Error('Provide a normalized task snapshot JSON file.');
const snapshot = JSON.parse(fs.readFileSync(input, 'utf8'));
if (!Array.isArray(snapshot.tasks)) throw new Error('Expected snapshot.tasks.');
const context = {};
for (const file of ['data/quest-data.js', 'data/maps-config.js', 'data/quest-zones.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
}
const maps = new Set(context.Tt.maps.map(m => m.key));
const source = new Map(snapshot.tasks.map(t => [t.id, t]));
const zones = context.QUEST_ZONES;
const normalize = s => String(s ?? '').normalize('NFKC').replace(/\s+/g, '').replace(/[。.!！]+$/, '');
let tasks = 0, objectives = 0, points = 0;
for (const task of context.e.tasks) {
  const original = source.get(task.id);
  if (!Array.isArray(original?.objectives)) continue;
  let changed = false;
  for (const [index, objective] of task.obj.entries()) {
    const matches = original.objectives.filter(o => normalize(o.text) === normalize(objective[0]));
    if (matches.length !== 1) continue;
    const existing = zones[task.id]?.[index] ?? [];
    const direct = existing.length ? [] : (matches[0].zones ?? []).filter(z =>
      maps.has(z.m) && Array.isArray(z.p) && Number.isFinite(z.p[0]) && Number.isFinite(z.p[2])
    ).map(z => ({m: z.m, x: z.p[0], z: z.p[2]}));
    const possible = (matches[0].pl ?? []).flatMap(z =>
      maps.has(z.m) && Array.isArray(z.p) ? z.p.filter(p =>
        Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[2])
      ).map(p => ({m: z.m, x: p[0], z: p[2], kind: 'possible'})) : []
    );
    const marks = [...direct];
    for (const p of possible) {
      if (![...existing, ...marks].some(q => q.m === p.m && Math.hypot(q.x - p.x, q.z - p.z) < 0.2)) marks.push(p);
    }
    const unique = [...new Map(marks.map(m => [JSON.stringify(m), m])).values()];
    if (!unique.length) continue;
    (zones[task.id] ??= {})[index] = [...existing, ...unique];
    changed = true;
    objectives++;
    points += unique.length;
  }
  if (changed) tasks++;
}
console.log(JSON.stringify({tasks, objectives, points, written: process.argv.includes('--write')}));
if (process.argv.includes('--write')) {
  fs.writeFileSync(path.join(root, 'data/quest-zones.js'), 'var QUEST_ZONES = ' + JSON.stringify(zones) + ';\n', 'utf8');
}
