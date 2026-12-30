// Attach floor layer ids as `f` on data/quest-zones.js points using raw tarkov.dev task heights and tarkov-dev map layer extents.
// Usage: node tools/merge-quest-floors.cjs tasks.json tarkov-dev-maps.json [--write]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const [input, mapsInput] = process.argv.slice(2);
if (!input || input.startsWith('--') || !mapsInput || mapsInput.startsWith('--')) throw new Error('Provide tasks.json (json.tarkov.dev/regular/tasks) and maps.json (tarkov-dev src/data/maps.json).');
const raw = JSON.parse(fs.readFileSync(input, 'utf8'));
const tasks = raw?.data?.tasks;
if (!tasks || typeof tasks !== 'object') throw new Error('Expected data.tasks.');
const tdGroups = JSON.parse(fs.readFileSync(mapsInput, 'utf8'));
const tdMaps = new Map();
for (const group of tdGroups ?? []) {
  for (const m of group.maps ?? []) {
    if (m.projection === 'interactive') tdMaps.set(m.key, m);
  }
}
const cfgCtx = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'data/maps-config.js'), 'utf8'), cfgCtx);
const localByKey = new Map(cfgCtx.Tt.maps.map(m => [m.key, m]));
const multiKeys = new Set(cfgCtx.Tt.maps.filter(m => Array.isArray(m.layers) && m.layers.length).map(m => m.key));
const zCtx = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'data/quest-zones.js'), 'utf8'), zCtx);
const zones = zCtx.QUEST_ZONES;
const dCtx = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'data/quest-data.js'), 'utf8'), dCtx);
const localTasks = new Map((dCtx.e?.tasks ?? []).map(t => [t.id, t]));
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
// Manual floor decisions for points listed in quest-floor-review.md: task id -> map key -> floor layer id (or array).
const OVERRIDES = {
  '64f3176921045e77405d63b5': { 'streets-of-tarkov': 'Ground_Level' },
  '608a768d82e40b3c727fd17d': { reserve: 'Ground_Level' },
  '63966fd9ea19ac7ed845db30': { reserve: 'Ground_Level' },
  '6afff81825e7cd0e1237ed7f': { customs: 'Ground_Level', shoreline: 'Ground_Level' }
};
function markerCandidates(task, m, x, z) {
  const out = [];
  if (!task) return out;
  for (const objective of task.objectives ?? []) {
    for (const zone of objective.zones ?? []) {
      if (MAP_IDS[zone.map] !== m || !zone.position) continue;
      if (Math.hypot(zone.position.x - x, zone.position.z - z) >= 0.1) continue;
      out.push({ top: zone.top ?? zone.position.y, bottom: zone.bottom ?? zone.position.y, x: zone.position.x, z: zone.position.z });
    }
    for (const loc of objective.possibleLocations ?? []) {
      if (MAP_IDS[loc.map] !== m) continue;
      for (const pos of loc.positions ?? []) {
        if (Math.hypot(pos.x - x, pos.z - z) >= 0.1) continue;
        out.push({ top: pos.y, bottom: pos.y, x: pos.x, z: pos.z });
      }
    }
  }
  return out;
}
function inBounds(bounds, x, z) {
  const [[x0, z0], [x1, z1]] = bounds;
  return x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && z >= Math.min(z0, z1) && z <= Math.max(z0, z1);
}
function classify(td, lm, c) {
  const hits = [];
  for (const layer of td.layers ?? []) {
    if (!layer.extents) continue;
    for (const extent of layer.extents) {
      if (!(c.top >= extent.height[0] && c.bottom < extent.height[1])) continue;
      if (extent.bounds && !extent.bounds.some(b => inBounds(b, c.x, c.z))) continue;
      hits.push(layer);
      break;
    }
  }
  if (hits.length) {
    const localIds = (lm.layers ?? []).map(l => l.id);
    const missing = hits.filter(h => !h.svgLayer || !localIds.includes(h.svgLayer));
    if (missing.length) return { status: 'review', reason: '本地无对应图层：' + missing.map(h => h.name).join('、') };
    const floors = [...new Set(hits.map(h => h.svgLayer))];
    return { status: 'ok', floors, names: hits.map(h => h.name).join(' / ') };
  }
  const range = td.heightRange ?? [-Infinity, Infinity];
  if (c.top >= range[0] && c.bottom < range[1]) return { status: 'ok', floors: [lm.ground], names: '地面层' };
  return { status: 'review', reason: '高度超出所有楼层范围' };
}
let assigned = 0, multiFloor = 0, review = 0, changed = 0;
const reviewItems = [];
for (const [taskId, byObj] of Object.entries(zones)) {
  const task = tasks[taskId];
  for (const [objKey, pts] of Object.entries(byObj)) {
    for (const p of pts) {
      if (!multiKeys.has(p.m)) continue;
      const lm = localByKey.get(p.m);
      const td = tdMaps.get(p.m);
      const prev = p.f;
      const cands = markerCandidates(task, p.m, p.x, p.z);
      const override = OVERRIDES[taskId]?.[p.m];
      let result;
      if (override) {
        result = { status: 'ok', floors: Array.isArray(override) ? override : [override], names: '人工指定' };
      } else if (!cands.length) {
        result = { status: 'review', reason: task ? '未匹配到带高度的原始目标（x/z 对不上，或原始数据无此位置）' : '本地任务库里没有原始任务数据' };
      } else {
        const results = cands.map(c => classify(td, lm, c));
        const sigs = new Set(results.map(r => r.status === 'ok' ? 'ok:' + r.floors.slice().sort().join(',') : 'review:' + r.reason));
        if (sigs.size === 1) result = results[0];
        else {
          const labels = [...new Set(results.map(r => r.status === 'ok' ? '楼层 ' + r.names : r.reason))];
          result = { status: 'review', reason: '多个原始目标指向不同结果：' + labels.join(' / ') };
        }
      }
      if (result.status === 'ok') {
        assigned++;
        if (result.floors.length > 1) multiFloor++;
        const next = result.floors.length === 1 ? result.floors[0] : result.floors;
        if (JSON.stringify(prev) !== JSON.stringify(next)) {
          p.f = next;
          changed++;
        }
      } else {
        review++;
        if (prev !== undefined) {
          delete p.f;
          changed++;
        }
        const lt = localTasks.get(taskId);
        reviewItems.push({
          map: p.m, mapZh: lm.zh, taskId,
          taskZh: lt?.zh ?? taskId,
          obj: +objKey + 1,
          objText: lt?.obj?.[+objKey]?.[0] ?? '',
          x: p.x, z: p.z,
          kind: p.kind === 'possible' ? '可能位置' : '确定点',
          hasPoly: Array.isArray(p.poly) && p.poly.length >= 3,
          reason: result.reason
        });
      }
    }
  }
}
const summary = { maps: multiKeys.size, assigned, multiFloor, review, changed, written: process.argv.includes('--write') };
console.log(JSON.stringify(summary));
if (process.argv.includes('--write')) {
  fs.writeFileSync(path.join(root, 'data/quest-zones.js'), 'var QUEST_ZONES = ' + JSON.stringify(zones) + ';\n', 'utf8');
  const order = [...multiKeys];
  const mapOrder = new Map(order.map((k, i) => [k, i]));
  reviewItems.sort((a, b) => (mapOrder.get(a.map) ?? 99) - (mapOrder.get(b.map) ?? 99) || a.taskId.localeCompare(b.taskId) || a.obj - b.obj || a.x - b.x);
  const reasonCount = new Map();
  for (const r of reviewItems) reasonCount.set(r.reason, (reasonCount.get(r.reason) ?? 0) + 1);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const lines = [
    '# 任务标点 / 区域楼层待判断清单',
    '',
    `- 生成日期：${today}（数据源：\`data/quest-zones.js\` + 原始 \`json.tarkov.dev/regular/tasks\` + tarkov-dev \`src/data/maps.json\` 楼层高度范围）`,
    '- 说明：以下多楼层地图上的点没有自动绑定楼层（未写入 `f`），目前在地图上所有楼层都会显示，等待人工判断所属楼层。',
    `- 合计：**${reviewItems.length} 个点**；按原因：${[...reasonCount].map(([k, v]) => `${k} ${v}`).join('；')}`,
    ''
  ];
  for (const key of order) {
    const list = reviewItems.filter(r => r.map === key);
    if (!list.length) continue;
    lines.push(`## ${list[0].mapZh}（${list.length} 个）`, '', '| 任务 | 目标 | 坐标 X / Z | 类型 | 原因 | 任务 ID |', '|---|---|---|---|---|---|');
    for (const r of list) {
      const obj = (r.objText || '').replace(/\|/g, '\\|');
      lines.push(`| ${r.taskZh} | #${r.obj}${obj ? ' ' + obj : ''} | ${r.x} / ${r.z} | ${r.kind}${r.hasPoly ? '（含区域）' : ''} | ${r.reason.replace(/\|/g, '\\|')} | \`${r.taskId}\` |`);
    }
    lines.push('');
  }
  fs.writeFileSync(path.join(root, 'quest-floor-review.md'), lines.join('\n'), 'utf8');
}
