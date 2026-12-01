// Builds docs/img/<name>.svg from loadtest/results/<name>-<N>vus.json
// Run: node loadtest/chart.js before
const fs = require('fs');
const name = process.argv[2] || 'before';
const runs = fs.readdirSync('loadtest/results')
  .filter((f) => f.startsWith(name + '-')).map((f) => JSON.parse(fs.readFileSync('loadtest/results/' + f, 'utf8')))
  .sort((a, b) => a.vus - b.vus);
const W = 720, H = 420, L = 70, B = 340, T = 95, plotH = B - T;
const max = Math.max(...runs.map((r) => r.p95Ms));
const top = Math.ceil((max * 1.08) / 5000) * 5000;
const y = (v) => B - (v / top) * plotH;
const groupW = (W - L - 40) / runs.length;
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Segoe UI, Arial, sans-serif">`;
s += `<rect width="${W}" height="${H}" fill="#ffffff"/>`;
s += `<text x="${L}" y="30" font-size="18" font-weight="600" fill="#1f2328">Product search, ${name} the fix: response time vs users at once</text>`;
s += `<text x="${L}" y="52" font-size="13" fill="#59636e">1,000,000 products · k6, 30 s per step · GET /products/search?q=&lt;word&gt;&amp;page=&lt;1–500&gt;</text>`;
for (let t = 0; t <= top; t += 5000) {
  s += `<line x1="${L}" x2="${W - 30}" y1="${y(t)}" y2="${y(t)}" stroke="#d1d9e0"/>`;
  s += `<text x="${L - 8}" y="${y(t) + 4}" font-size="12" text-anchor="end" fill="#59636e">${t / 1000} s</text>`;
}
runs.forEach((r, i) => {
  const x0 = L + i * groupW + groupW * 0.2, bw = groupW * 0.28;
  [[r.medMs, '#4c78a8', 'median'], [r.p95Ms, '#e45756', 'p95']].forEach(([v, c], k) => {
    const x = x0 + k * (bw + 6);
    s += `<rect x="${x}" y="${y(v)}" width="${bw}" height="${B - y(v)}" fill="${c}" rx="2"/>`;
    s += `<text x="${x + bw / 2}" y="${y(v) - 6}" font-size="12" text-anchor="middle" fill="#1f2328">${(v / 1000).toFixed(1)} s</text>`;
  });
  const cx = x0 + bw + 3;
  s += `<text x="${cx}" y="${B + 20}" font-size="13" text-anchor="middle" fill="#1f2328" font-weight="600">${r.vus} user${r.vus > 1 ? 's' : ''}</text>`;
  s += `<text x="${cx}" y="${B + 37}" font-size="12" text-anchor="middle" fill="#59636e">${r.rps.toFixed(1)} req/s · ${(r.failedRate * 100).toFixed(0)}% failed</text>`;
});
s += `<rect x="${L}" y="64" width="12" height="12" fill="#4c78a8"/><text x="${L + 18}" y="75" font-size="12" fill="#1f2328">median</text>`;
s += `<rect x="${L + 80}" y="64" width="12" height="12" fill="#e45756"/><text x="${L + 98}" y="75" font-size="12" fill="#1f2328">p95</text>`;
s += `</svg>`;
fs.writeFileSync(`docs/img/topic1-${name}.svg`, s);
console.log('wrote docs/img/topic1-' + name + '.svg');
