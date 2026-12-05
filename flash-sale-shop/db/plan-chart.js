// Builds docs/img/topic1-reads.svg from the plan outputs in docs/topic1/plan-*.txt
// Run (from flash-sale-shop): node db/plan-chart.js
const fs = require('fs');
const dir = 'docs/topic1';
const runs = fs.readdirSync(dir).filter((f) => /^plan-.*\.txt$/.test(f)).sort().map((f) => {
  const text = fs.readFileSync(`${dir}/${f}`, 'utf8');
  const reads = [...text.matchAll(/logical reads (\d+)/g)].reduce((s, m) => s + Number(m[1]), 0);
  const ms = [...text.matchAll(/Execution Times:\s*CPU time = \d+ ms,\s*elapsed time = (\d+) ms/g)]
    .reduce((s, m) => s + Number(m[1]), 0);
  const ops = ['Clustered Index Scan', 'Index Seek', 'Index Scan', 'Sort', 'Key Lookup']
    .filter((op) => new RegExp(`\|--${op}\(`).test(text) || text.includes(`--${op}(`));
  return { name: f.replace(/^plan-|\.txt$/g, ''), reads, ms, ops };
});
if (runs.length === 0) throw new Error(`no ${dir}/plan-*.txt files yet: run db/plan-search.sql first`);
const W = 760, rowH = 70, L = 170, T = 90, H = T + runs.length * rowH + 30, barMax = W - L - 150;
const maxReads = Math.max(...runs.map((r) => r.reads), 1);
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Segoe UI, Arial, sans-serif">`;
s += `<rect width="${W}" height="${H}" fill="#ffffff"/>`;
s += `<text x="20" y="30" font-size="18" font-weight="600" fill="#1f2328">Product search: pages SQL Server reads (COUNT + page query)</text>`;
s += `<text x="20" y="52" font-size="13" fill="#59636e">1,000,000 products · cold cache · SET STATISTICS IO / TIME / PROFILE · 1 page = 8 KB</text>`;
runs.forEach((r, i) => {
  const y = T + i * rowH, w = Math.max(2, (r.reads / maxReads) * barMax);
  s += `<text x="${L - 10}" y="${y + 20}" font-size="13" text-anchor="end" font-weight="600" fill="#1f2328">${r.name}</text>`;
  s += `<rect x="${L}" y="${y + 6}" width="${w}" height="22" fill="#4c78a8" rx="2"/>`;
  s += `<text x="${L + w + 8}" y="${y + 22}" font-size="12" fill="#1f2328">${r.reads.toLocaleString('en-US')} reads · ${r.ms} ms</text>`;
  s += `<text x="${L}" y="${y + 46}" font-size="12" fill="#59636e">plan: ${r.ops.join(', ') || '(no operator found)'}</text>`;
});
s += `</svg>`;
fs.writeFileSync('docs/img/topic1-reads.svg', s);
console.log('wrote docs/img/topic1-reads.svg'); console.table(runs);
