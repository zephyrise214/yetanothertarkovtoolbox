// Attach zone outlines as `poly` on matching data/quest-zones.js points from raw json.tarkov.dev tasks.
// Usage: node tools/merge-quest-outlines.cjs tasks.json [--write]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const input = process.argv[2];
if (!input || input.startsWith('--')) throw new Error('Provide the raw json.tarkov.dev tasks JSON file.');
const raw = JSON.parse(fs.readFileSync(input, 'utf8'));
const tasks = raw?.data?.tasks;
if (!tasks || typeof tasks !== 'object') throw new Error('Expected data.tasks.');
const context = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'data/quest-zones.js'), 'utf8'), context);
const zones = context.QUEST_ZONES;
const MAP_IDS = {
  '55f2d3fd4bdc2d5f408b4567': 'factory',
  '59fc81d786f774390775787e': 'factory',
  '56f40101d2720b2a4d8b45d6': 'customs',
  '5704e3c2d2720bac5b8b4567': 'woods',
  '5704e4dad2720bb55b8b4567': 'lighthouse',
  '5704e554d2720bac5b8b456e': 'shoreline',
  '5704e5fad2720bc05b8b4567': 'reserve',
  '5714dbc024597771384a510d': 'interchange',
  '5714dc692459777137212e12': 'streets-of-tarkov',
  '5b0fc42d86f7744a585f9105': 'the-lab',
  '6a294a5b5eb5f9a1700417b7': 'the-lab',
  '653e6760052c01c1c805532f': 'ground-zero',
  '65b8d6f5cdde2479cb2a3125': 'ground-zero',
  '65cc8f81a9aac3e77d0cfd3e': 'terminal',
  '6733700029c367a3d40b02af': 'the-labyrinth',
  '69af492a4819ea4ba10a69c5': 'icebreaker'
};
const round = n => Math.round(n * 100) / 100;
let tasksChanged = 0, objectivesChanged = 0, pointsChanged = 0, unmatched = 0;
for (const [taskId, byObj] of Object.entries(zones)) {
  const task = tasks[taskId];
  if (!task) continue;
  const rawZones = [];
  for (const objective of task.objectives ?? []) {
    for (const zone of objective.zones ?? []) {
      const m = MAP_IDS[zone.map];
      if (!m || !Array.isArray(zone.outline) || zone.outline.length < 3) continue;
      if (!zone.position || !Number.isFinite(zone.position.x) || !Number.isFinite(zone.position.z)) continue;
      rawZones.push({m, x: zone.position.x, z: zone.position.z, poly: zone.outline.map(v => [round(v.x), round(v.z)])});
    }
  }
  let taskChanged = false;
  for (const pts of Object.values(byObj)) {
    let objChanged = false;
    for (const p of pts) {
      if (p.kind === 'possible') continue;
      let best = null, bestDist = Infinity;
      for (const rz of rawZones) {
        if (rz.m !== p.m) continue;
        const d = Math.hypot(rz.x - p.x, rz.z - p.z);
        if (d < 0.1 && d < bestDist) { best = rz; bestDist = d; }
      }
      if (!best) { unmatched++; continue; }
      const next = JSON.stringify(best.poly);
      if (JSON.stringify(p.poly) !== next) { p.poly = best.poly; pointsChanged++; objChanged = true; }
    }
    if (objChanged) { objectivesChanged++; taskChanged = true; }
  }
  if (taskChanged) tasksChanged++;
}
console.log(JSON.stringify({tasks: tasksChanged, objectives: objectivesChanged, points: pointsChanged, unmatched, written: process.argv.includes('--write')}));
if (process.argv.includes('--write')) {
  fs.writeFileSync(path.join(root, 'data/quest-zones.js'), 'var QUEST_ZONES = ' + JSON.stringify(zones) + ';\n', 'utf8');
}
