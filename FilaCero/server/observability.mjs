import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const routes = new Set([
  '/api/health', '/api/meta', '/api/register', '/api/me', '/api/triage',
  '/api/turns', '/api/turns/mine', '/api/admin/turns', '/api/admin/verify-qr'
]);
const methods = new Set(['GET', 'HEAD', 'POST', 'PATCH']);
const totals = new Map();

export function monitor(req, res, pathname) {
  const route = routes.has(pathname) ? pathname
    : /^\/api\/admin\/turns\/[a-f0-9-]{36}$/.test(pathname) ? '/api/admin/turns/:id'
    : pathname.startsWith('/api/') ? 'api_other' : 'static';
  const method = methods.has(req.method) ? req.method : 'OTHER';
  const traceId = randomUUID();
  const started = performance.now();
  res.setHeader('X-Trace-Id', traceId);
  res.once('finish', () => {
    const status = res.statusCode;
    const durationMs = Number((performance.now() - started).toFixed(3));
    const key = JSON.stringify([method, route, status]);
    const metric = totals.get(key) ?? { method, route, status, count: 0, durationMsSum: 0 };
    metric.count++;
    metric.durationMsSum += durationMs;
    totals.set(key, metric);
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(), event: 'http.request',
      traceId, span: 'http.server', method, route, status, durationMs
    }));
  });
}

export function metrics() {
  return { requests: [...totals.values()] };
}
