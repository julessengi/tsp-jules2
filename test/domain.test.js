import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, observation, riskGate, riskPlan, simulate, trade, weeklySessionCount } from '../src/domain.js';

test('two dated observations produce a retrospective result with traceable ids', () => {
  const state = defaults();
  state.observations = [
    observation({ instrument:'v50', price: 100, observedAt:'2026-01-01T10:00:00Z' }),
    observation({ instrument:'V50', price: 103, observedAt:'2026-01-01T10:03:00Z' })
  ];
  const result = simulate({ instrument:'v50', direction:'LONG', quantity:2 }, state);
  assert.equal(result.hypotheticalPnl, 6);
  assert.deepEqual([result.firstObservationId, result.lastObservationId], state.observations.map(o => o.id));
  assert.equal(result.status, 'HISTORICAL_ONLY');
});
test('invalid prices, repeated timestamps and live-like requests are rejected', () => {
  assert.throws(() => observation({ instrument:'V50', price:-1 }), /Prix/);
  const state = defaults();
  state.observations = [observation({ instrument:'V50', price:10, observedAt:'2026-01-01' }), observation({ instrument:'V50', price:11, observedAt:'2026-01-01' })];
  assert.throws(() => simulate({ instrument:'V50', direction:'LONG', quantity:1 }, state), /distinctes/);
  assert.throws(() => simulate({ instrument:'V50', direction:'BUY', quantity:1 }, state), /LONG ou SHORT/);
});
test('manual suspension and daily loss block replays', () => {
  const state = defaults();
  state.settings.suspended = true;
  assert.match(riskGate(state).join(' '), /manuelle/);
  state.settings.suspended = false;
  state.trades = [trade({ instrument:'V50', direction:'LONG', entry:100, exit:50, quantity:1 })];
  assert.match(riskGate(state).join(' '), /quotidienne/);
});
test('risk budget and journal PnL are reproducible', () => {
  const t = trade({ instrument:'V50', direction:'SHORT', entry:120, exit:115, quantity:2, fees:1 });
  assert.equal(t.pnl, 9);
  const result = riskPlan({ capital:1000, entry:100, stop:98, riskPercent:1 }, defaults().settings);
  assert.equal(result.budget, 10);
  assert.equal(result.maxQuantity, 5);
  assert.equal(result.status, 'WITHIN_BUDGET');
  assert.throws(() => riskPlan({ entry:100, stop:100 }, defaults().settings), /distinct/);
});
test('weekly session count uses unique journal dates', () => {
  const at = new Date('2026-10-01T12:00:00Z');
  const trades = ['2026-09-28T10:00:00Z','2026-09-28T11:00:00Z','2026-09-30T11:00:00Z']
    .map(closedAt => ({ closedAt }));
  assert.equal(weeklySessionCount(trades, at), 2);
});
