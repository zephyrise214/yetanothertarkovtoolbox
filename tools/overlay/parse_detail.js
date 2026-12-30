const fs = require('fs');
function parseDetail(html) {
  const cards = [];
  const parts = html.split('task-relation-card');
  for (let pi = 1; pi < parts.length; pi++) {
    let chunk = parts[pi];
    // stop at the closing of this card roughly: cut at next major section? keep as is; we only pick first title and links
    const tm = chunk.match(/class="text-xs text-stone-500[^"]*"[^>]*>([^<]*)</);
    const title = tm ? tm[1].trim() : '';
    const links = [];
    const re = /<a href="\/task\/([0-9a-f]{24})"[^>]*>([\s\S]*?)<\/a>/g;
    let m;
    while ((m = re.exec(chunk)) !== null) {
      const inner = m[2].replace(/<[^>]+>/g, '|').replace(/\s+/g, ' ').replace(/\|+/g, '|').trim();
      links.push({ id: m[1], inner });
    }
    cards.push({ title, links, rawLen: chunk.length });
  }
  return cards;
}
module.exports = { parseDetail };
if (require.main === module) {
  const f = process.argv[2];
  const html = fs.readFileSync(f, 'utf8');
  const cards = parseDetail(html);
  for (const c of cards) {
    console.log('CARD:', JSON.stringify(c.title), 'links', c.links.length, 'rawLen', c.rawLen);
    console.log('  first links:', c.links.slice(0, 3).map(l => l.id + ' ' + l.inner).join(' ; '));
  }
}
