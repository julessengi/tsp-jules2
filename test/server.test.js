import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('local API: access control, persistence, replay, export and health', async t => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'tsp-jules2-'));
  const port = 31000 + Math.floor(Math.random() * 20000);
  const base = `http://127.0.0.1:${port}`;
  const process = spawn(globalThis.process.execPath, ['src/server.js'], {
    cwd: path.resolve(import.meta.dirname, '..'),
    env: { ...globalThis.process.env, TSP_DATA_DIR: directory, TSP_PORT: String(port) },
    stdio: 'ignore'
  });
  t.after(async () => { process.kill(); await rm(directory, { recursive:true, force:true }); });
  let ready = false;
  for (let i=0;i<80;i++) {
    if (process.exitCode !== null) break;
    try { const r = await fetch(base + '/health'); if (r.ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 75));
  }
  assert.equal(ready, true, 'server must become healthy');
  const html = await (await fetch(base)).text();
  const token = html.match(/name="tsp-token" content="([a-f0-9]{64})"/)?.[1];
  assert.ok(token);
  assert.equal((await fetch(base+'/api/state')).status, 401);
  const request = async (url, body) => fetch(base+url, { method:'POST',
    headers:{ 'x-tsp-token':token,'Content-Type':'application/json' }, body:JSON.stringify(body) });
  assert.equal((await request('/api/observations',{ instrument:'V50',price:100,observedAt:'2026-09-29T10:00:00Z' })).status,201);
  assert.equal((await request('/api/observations',{ instrument:'V50',price:104,observedAt:'2026-09-29T10:03:00Z' })).status,201);
  const replay = await request('/api/simulations',{ instrument:'V50',direction:'LONG',quantity:2 });
  assert.equal(replay.status, 201);
  assert.equal((await replay.json()).hypotheticalPnl,8);
  const state = await (await fetch(base+'/api/state',{headers:{'x-tsp-token':token}})).json();
  assert.equal(state.summary.observations,2);
  assert.equal(state.summary.simulations,1);
  assert.equal((await request('/api/observations',{instrument:'V50',price:-3})).status,400);
  const origin = await fetch(base+'/api/settings',{method:'POST',headers:{'x-tsp-token':token,'Origin':'https://bad.example','Content-Type':'application/json'},body:'{}'});
  assert.equal(origin.status,403);
  assert.equal((await fetch(base+'/api/export',{headers:{'x-tsp-token':token}})).status,200);
});
