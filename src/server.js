import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createStore } from './store.js';
import { inputError, number, observation, riskPlan, simulate, summary, trade } from './domain.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const directory = path.resolve(root, process.env.TSP_DATA_DIR || '.local');
const host = process.env.TSP_HOST || '127.0.0.1';
const port = Number(process.env.TSP_PORT || 3000);
if (!['127.0.0.1', '::1'].includes(host) && !(host === '0.0.0.0' && process.env.TSP_DOCKER === '1')) throw new Error('TSP_HOST doit rester local.');
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Port invalide.');
const origin = `http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}`;
const token = randomBytes(32).toString('hex');
const store = createStore(directory);
await store.init();
const assets = {
  '/': ['public/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['public/app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['public/style.css', 'text/css; charset=utf-8']
};
function send(res, status, body, type = 'application/json; charset=utf-8') {
  const value = type.startsWith('application/json') ? JSON.stringify(body) : body;
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'" });
  res.end(value);
}
async function bodyOf(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 64_000) throw inputError('Corps de requête trop volumineux.');
  }
  try { return JSON.parse(text || '{}'); } catch { throw inputError('JSON invalide.'); }
}
function authorized(req) {
  const received = String(req.headers['x-tsp-token'] || '');
  const a = Buffer.from(token);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}
function audit(state, action, details = {}) {
  state.audit.unshift({ id: crypto.randomUUID(), action, details, at: new Date().toISOString() });
  state.audit = state.audit.slice(0, 5000);
}
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    if (req.method === 'GET' && assets[url.pathname]) {
      let data = await readFile(path.join(root, assets[url.pathname][0]), 'utf8');
      if (url.pathname === '/') data = data.replace('__TSP_TOKEN__', token);
      return send(res, 200, data, assets[url.pathname][1]);
    }
    if (url.pathname === '/health' && req.method === 'GET') return send(res, 200, { status: 'ok', mode: 'LOCAL_SIMULATION' });
    if (!url.pathname.startsWith('/api/')) return send(res, 404, { error: 'Route inconnue' });
    if (!authorized(req)) return send(res, 401, { error: 'Accès local refusé. Rechargez la page.' });
    if (req.method !== 'GET') {
      const origin = req.headers.origin;
      if (origin && origin !== `http://127.0.0.1:${port}` && origin !== `http://localhost:${port}`) return send(res, 403, { error: 'Origine refusée.' });
    }
    const state = store.snapshot();
    if (req.method === 'GET' && url.pathname === '/api/state') return send(res, 200, { ...state, summary: summary(state) });
    if (req.method === 'GET' && url.pathname === '/api/export') {
      res.setHeader('Content-Disposition', 'attachment; filename="tsp-jules2-backup.json"');
      return send(res, 200, state);
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'Méthode non autorisée' });
    const body = await bodyOf(req);
    if (url.pathname === '/api/observations') {
      const item = observation(body);
      await store.mutate(next => { next.observations.unshift(item); audit(next, 'OBSERVATION_ADDED', { id: item.id }); });
      return send(res, 201, item);
    }
    if (url.pathname === '/api/simulations') {
      const item = simulate(body, state);
      await store.mutate(next => { next.simulations.unshift(item); audit(next, 'REPLAY_CREATED', { id: item.id, observationIds: [item.firstObservationId, item.lastObservationId] }); });
      return send(res, 201, item);
    }
    if (url.pathname === '/api/trades') {
      const item = trade(body);
      await store.mutate(next => { next.trades.unshift(item); audit(next, 'TRADE_LOGGED', { id: item.id }); });
      return send(res, 201, item);
    }
    if (url.pathname === '/api/risk') return send(res, 200, riskPlan(body, state.settings, state.trades));
    if (url.pathname === '/api/settings') {
      const settings = {
        capital: number(body.capital, 'Capital'),
        riskPercent: number(body.riskPercent, 'Risque %', { max: 5 }),
        dailyLossPercent: number(body.dailyLossPercent, 'Perte quotidienne %', { max: 20 }),
        maxWeeklySessions: number(body.maxWeeklySessions, 'Sessions', { max: 7 }),
        suspended: body.suspended === true
      };
      if (!Number.isInteger(settings.maxWeeklySessions)) throw inputError('Les sessions doivent être entières.');
      await store.mutate(next => { next.settings = settings; audit(next, 'SETTINGS_UPDATED', { suspended: settings.suspended }); });
      return send(res, 200, settings);
    }
    return send(res, 404, { error: 'Route inconnue' });
  } catch (error) {
    if (error.status !== 400) console.error(error);
    return send(res, error.status || 500, { error: error.status ? error.message : 'Erreur interne.' });
  }
});
server.listen(port, host, () => console.log(`TSP-JULES2 prêt sur http://${host}:${port} — données: ${store.file}`));
