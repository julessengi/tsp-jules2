export const defaults = () => ({
  version: 1,
  observations: [],
  simulations: [],
  trades: [],
  settings: { capital: 1000, riskPercent: 1, dailyLossPercent: 3, maxWeeklySessions: 4, suspended: false },
  audit: []
});

export function inputError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}
export function number(value, label, { min = 0, max = 1e12, allowZero = false } = {}) {
  const n = typeof value === 'number' ? value : Number(value);
  if (value === '' || value == null || !Number.isFinite(n) || (allowZero ? n < min : n <= min) || n > max) {
    throw inputError(`${label} doit être un nombre valide entre ${allowZero ? min : 'plus de ' + min} et ${max}.`);
  }
  return n;
}
export function symbol(value) {
  const s = String(value ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9._-]{2,30}$/.test(s)) throw inputError('Instrument invalide (2 à 30 caractères).');
  return s;
}
export function date(value) {
  const d = value ? new Date(value) : new Date();
  if (!Number.isFinite(d.getTime()) || d.getTime() > Date.now() + 60_000) throw inputError('Date invalide ou future.');
  return d.toISOString();
}
export function direction(value) {
  if (value !== 'LONG' && value !== 'SHORT') throw inputError('Direction LONG ou SHORT requise.');
  return value;
}
export function observation(body) {
  return {
    id: crypto.randomUUID(),
    instrument: symbol(body.instrument),
    price: number(body.price, 'Prix'),
    source: String(body.source ?? 'manuel').trim().slice(0, 80) || 'manuel',
    observedAt: date(body.observedAt),
    createdAt: new Date().toISOString()
  };
}
export function weeklySessionCount(trades, at = new Date()) {
  const current = new Date(at);
  const day = (current.getUTCDay() + 6) % 7;
  const start = Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), current.getUTCDate() - day);
  return new Set(trades.filter(t => Date.parse(t.closedAt) >= start && Date.parse(t.closedAt) <= current.getTime())
    .map(t => t.closedAt.slice(0, 10))).size;
}
export function riskPlan(body, settings, trades = []) {
  const capital = number(body.capital ?? settings.capital, 'Capital');
  const entry = number(body.entry, 'Entrée');
  const stop = number(body.stop, 'Stop');
  if (entry === stop) throw inputError('Le stop doit être distinct du prix d’entrée.');
  const riskPercent = number(body.riskPercent ?? settings.riskPercent, 'Risque %', { max: 5 });
  const unitRisk = Math.abs(entry - stop);
  const budget = capital * riskPercent / 100;
  const recentLoss = trades.filter(t => t.pnl < 0 && t.closedAt.slice(0, 10) === new Date().toISOString().slice(0, 10))
    .reduce((sum, t) => sum - t.pnl, 0);
  const dailyLimit = capital * settings.dailyLossPercent / 100;
  const sessions = weeklySessionCount(trades);
  const reasons = [];
  if (settings.suspended) reasons.push('Suspension manuelle active');
  if (recentLoss >= dailyLimit) reasons.push('Limite de perte quotidienne atteinte');
  if (sessions >= settings.maxWeeklySessions) reasons.push('Limite de sessions hebdomadaires atteinte');
  return { capital, entry, stop, riskPercent, budget, unitRisk, maxQuantity: Math.floor((budget / unitRisk) * 10000) / 10000,
    dailyLoss: recentLoss, dailyLimit, weeklySessions: sessions, maxWeeklySessions: settings.maxWeeklySessions,
    status: reasons.length ? 'SUSPENDED' : 'WITHIN_BUDGET', reasons };
}
export function riskGate(state) {
  const { capital, dailyLossPercent, maxWeeklySessions, suspended } = state.settings;
  const today = new Date().toISOString().slice(0, 10);
  const loss = state.trades.filter(t => t.pnl < 0 && t.closedAt.slice(0, 10) === today)
    .reduce((sum, t) => sum - t.pnl, 0);
  const reasons = [];
  if (suspended) reasons.push('Suspension manuelle active');
  if (loss >= capital * dailyLossPercent / 100) reasons.push('Limite de perte quotidienne atteinte');
  if (weeklySessionCount(state.trades) >= maxWeeklySessions) reasons.push('Limite de sessions hebdomadaires atteinte');
  return reasons;
}
export function simulate(body, state) {
  const instrument = symbol(body.instrument);
  const side = direction(body.direction);
  const quantity = number(body.quantity, 'Quantité', { max: 1e6 });
  const reasons = riskGate(state);
  if (reasons.length) throw inputError('Relecture suspendue : ' + reasons.join(' · '));
  const rows = state.observations.filter(o => o.instrument === instrument).sort((a,b) => a.observedAt.localeCompare(b.observedAt)).slice(-2);
  if (rows.length < 2 || rows[0].observedAt === rows[1].observedAt) throw inputError('Deux observations datées distinctes sont nécessaires.');
  const [first, last] = rows;
  return { id: crypto.randomUUID(), instrument, direction: side, quantity,
    firstObservationId: first.id, lastObservationId: last.id, firstPrice: first.price, lastPrice: last.price,
    hypotheticalPnl: Math.round((side === 'LONG' ? 1 : -1) * quantity * (last.price - first.price) * 100) / 100,
    status: 'HISTORICAL_ONLY', createdAt: new Date().toISOString() };
}
export function trade(body) {
  const side = direction(body.direction);
  const entry = number(body.entry, 'Entrée');
  const exit = number(body.exit, 'Sortie');
  const quantity = number(body.quantity, 'Quantité');
  const fees = number(body.fees ?? 0, 'Frais', { min: 0, allowZero: true });
  return { id: crypto.randomUUID(), instrument: symbol(body.instrument), direction: side, entry, exit, quantity, fees,
    pnl: Math.round(((side === 'LONG' ? 1 : -1) * (exit - entry) * quantity - fees) * 100) / 100,
    note: String(body.note ?? '').trim().slice(0, 1000), closedAt: date(body.closedAt), createdAt: new Date().toISOString() };
}
export function summary(state) {
  const pnl = state.trades.reduce((sum, t) => sum + t.pnl, 0);
  return { observations: state.observations.length, simulations: state.simulations.length, trades: state.trades.length,
    pnl: Math.round(pnl * 100) / 100, wins: state.trades.filter(t => t.pnl > 0).length,
    weeklySessions: weeklySessionCount(state.trades), suspended: state.settings.suspended };
}
