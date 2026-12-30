// Add the remaining raw json.tarkov.dev zones that had no local point to matching objectives in data/quest-zones.js.
// Usage: node tools/merge-extra-quest-zones.cjs tasks.json [--write]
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
// raw objective index -> local objective index, hand-checked against local objective text.
// 无主货物 (675c03d1f7da9792a405549a): its 4 optional visit zones are duplicates of existing crate points.
// 蛋卷冰淇淋 (59675d6c86f7740a842fc482): local noMap task, intentionally skipped.
const RULES = {
  '657315e4a6af4ab4b50f3459': {0: 0, 1: 0},
  '59689ee586f7740d1570bbd5': {2: 1},
  '6572e876dc0d635f633a5714': {1: 0, 2: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0},
  '684009026ceedc792c09b2a7': {1: 0, 3: 1},
  '67a096577e86e067eb045733': {1: 1},
  '673f4e956f1b89c7bc0f56ef': {1: 0},
  '596b43fb86f77457ca186186': {2: 1},
  '64f5aac4b63b74469b6c14c2': {1: 1},
  '6089736efa70fc097863b8f6': {1: 0},
  '5ede55112c95834b583f052a': {0: 0},
  '66aba85403e0ee3101042877': {3: 2},
  '66058ccf06ef1d50a60c1f48': {0: 0},
  '5967530a86f77462ba22226b': {1: 0},
  '63966fbeea19ac7ed845db2e': {0: 0},
  '5969f9e986f7741dde183a50': {1: 0, 2: 0},
  '5967725e86f774601a446662': {1: 0},
  '67e993b1ac26bf29380a320b': {0: 0},
  '5979f9ba86f7740f6c3fe9f2': {1: 0}
};
const round = n => Math.round(n * 100) / 100;
let added = 0, attached = 0, skippedDup = 0;
for (const [taskId, rules] of Object.entries(RULES)) {
  const task = tasks[taskId];
  const byObj = zones[taskId];
  if (!task || !byObj) { console.log('missing task', taskId); continue; }
  for (const [rawIndex, localIndex] of Object.entries(rules)) {
    const objective = task.objectives?.[+rawIndex];
    if (!objective) continue;
    const seen = new Set();
    for (const zone of objective.zones ?? []) {
      const m = MAP_IDS[zone.map];
      if (!m || !Array.isArray(zone.outline) || zone.outline.length < 3) continue;
      if (!zone.position || !Number.isFinite(zone.position.x) || !Number.isFinite(zone.position.z)) continue;
      const x = round(zone.position.x), z = round(zone.position.z);
      const key = `${m}|${x}|${z}`;
      if (seen.has(key)) { skippedDup++; continue; }
      seen.add(key);
      const poly = zone.outline.map(v => [round(v.x), round(v.z)]);
      const pts = zones[taskId][localIndex] ??= [];
      const exact = pts.find(p => p.m === m && Math.hypot(p.x - x, p.z - z) < 0.1);
      if (exact) { skippedDup++; continue; }
      const nearPossible = pts.filter(p => p.m === m && p.kind === 'possible')
        .map(p => ({p, d: Math.hypot(p.x - x, p.z - z)}))
        .filter(o => o.d <= 5)
        .sort((a, b) => a.d - b.d)[0];
      if (nearPossible) {
        if (nearPossible.p.poly) {
          if (JSON.stringify(nearPossible.p.poly) === JSON.stringify(poly)) skippedDup++;
          else pts.push({m, x, z, poly}), added++;
        } else {
          nearPossible.p.poly = poly;
          attached++;
        }
      } else {
        pts.push({m, x, z, poly});
        added++;
      }
    }
  }
}
console.log(JSON.stringify({added, attached, skippedDup, written: process.argv.includes('--write')}));
if (process.argv.includes('--write')) {
  fs.writeFileSync(path.join(root, 'data/quest-zones.js'), 'var QUEST_ZONES = ' + JSON.stringify(zones) + ';\n', 'utf8');
}
