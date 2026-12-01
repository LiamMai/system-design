// Lab topic 1: product search under load.
// Run: docker run --rm -i -e BASE_URL=http://host.docker.internal:5044 -e VUS=10 -v ${PWD}/loadtest:/scripts grafana/k6:1.3.0 run /scripts/search.js
import http from 'k6/http';
import { check } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5044';
const VUS = Number(__ENV.VUS || 10);
const WORDS = ['Camera', 'Watch', 'Lamp', 'Shoes', 'Speaker', 'Jacket', 'Bottle', 'Keyboard'];

export const options = {
  vus: VUS,
  duration: __ENV.DURATION || '30s',
  summaryTrendStats: ['avg', 'med', 'p(95)', 'max'],
};

export default function () {
  const q = WORDS[Math.floor(Math.random() * WORDS.length)];
  const page = 1 + Math.floor(Math.random() * 500);
  const res = http.get(`${BASE_URL}/products/search?q=${q}&page=${page}`, { timeout: '60s' });
  check(res, { 'status 200': (r) => r.status === 200 });
}

export function handleSummary(data) {
  const d = data.metrics.http_req_duration.values;
  const out = {
    vus: VUS,
    requests: data.metrics.http_reqs.values.count,
    rps: data.metrics.http_reqs.values.rate,
    medMs: d.med, p95Ms: d['p(95)'], maxMs: d.max,
    failedRate: data.metrics.http_req_failed.values.rate,
  };
  return { [`/scripts/results/before-${VUS}vus.json`]: JSON.stringify(out, null, 2), stdout: JSON.stringify(out) + '\n' };
}
