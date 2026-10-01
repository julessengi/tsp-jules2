const token = document.querySelector('meta[name="tsp-token"]').content;
const $ = selector => document.querySelector(selector);
const money = value => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value);
const when = value => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const empty = label => `<div class="empty">${label}</div>`;
let current = null;
async function api(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { 'x-tsp-token': token, ...(options.body ? { 'Content-Type':'application/json' } : {}), ...options.headers } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'La requête a échoué.');
  return data;
}
function notice(message, error = false) {
  const el = $('#notice');
  el.className = error ? 'error-notice' : 'success-notice';
  el.textContent = message;
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => { el.textContent = ''; el.className = ''; }, 5500);
}
function jump(name) {
  document.querySelectorAll('.view').forEach(el => el.classList.toggle('active', el.id === name));
  document.querySelectorAll('.nav').forEach(el => el.classList.toggle('active', el.dataset.view === name));
  $('#crumb').textContent = document.querySelector(`.nav[data-view="${name}"]`)?.textContent.trim() || 'Vue d’ensemble';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
document.querySelectorAll('[data-view]').forEach(el => el.addEventListener('click', () => jump(el.dataset.view)));
document.querySelectorAll('[data-jump]').forEach(el => el.addEventListener('click', () => jump(el.dataset.jump)));
$('#today').textContent = new Intl.DateTimeFormat('fr-FR', { dateStyle:'long' }).format(new Date());
function render() {
  if (!current) return;
  const s = current, settings = s.settings;
  $('#m-observations').textContent = s.summary.observations;
  $('#m-simulations').textContent = s.summary.simulations;
  $('#m-trades').textContent = s.summary.trades;
  $('#m-pnl').textContent = money(s.summary.pnl);
  $('#m-pnl').className = s.summary.pnl < 0 ? 'negative' : s.summary.pnl > 0 ? 'positive' : '';
  $('#risk-budget').textContent = money(settings.capital * settings.riskPercent / 100);
  $('#daily-budget').textContent = money(settings.capital * settings.dailyLossPercent / 100);
  $('#weekly-count').textContent = `${s.summary.weeklySessions} / ${settings.maxWeeklySessions}`;
  $('#risk-badge').textContent = settings.suspended ? 'Suspendu' : 'Actif';
  $('#risk-badge').className = 'tag' + (settings.suspended ? ' warn' : '');
  $('#recent-observations').innerHTML = s.observations.slice(0, 4).map(o => `<div class="row"><div><b>${escapeHtml(o.instrument)}</b><small>${when(o.observedAt)} · ${escapeHtml(o.source)}</small></div><div class="row-right"><b>${money(o.price)}</b><small>prix saisi</small></div></div>`).join('') || empty('Aucune observation enregistrée.');
  $('#obs-count').textContent = `${s.observations.length} élément(s)`;
  $('#observation-table').innerHTML = s.observations.map(o => `<tr><td><b>${escapeHtml(o.instrument)}</b></td><td>${money(o.price)}</td><td>${escapeHtml(o.source)}</td><td>${when(o.observedAt)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Aucune observation.</td></tr>';
  $('#trade-count').textContent = `${s.trades.length} entrée(s)`;
  $('#trade-table').innerHTML = s.trades.map(t => `<tr title="${escapeHtml(t.note)}"><td>${when(t.closedAt)}</td><td><b>${escapeHtml(t.instrument)}</b></td><td>${t.direction}</td><td class="${t.pnl >= 0 ? 'positive' : 'negative'}">${money(t.pnl)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Aucune opération consignée.</td></tr>';
  $('#simulation-list').innerHTML = s.simulations.slice(0, 5).map(x => `<div class="row"><div><b>${escapeHtml(x.instrument)} · ${x.direction}</b><small>${when(x.createdAt)}</small></div><b class="${x.hypotheticalPnl >= 0 ? 'positive' : 'negative'}">${money(x.hypotheticalPnl)}</b></div>`).join('') || empty('Aucune relecture.');
  for (const [key, value] of Object.entries(settings)) {
    const input = $('#settings-form').elements.namedItem(key);
    if (input) input.type === 'checkbox' ? input.checked = value : input.value = value;
  }
  $('#risk-form').elements.namedItem('capital').value = settings.capital;
  $('#risk-form').elements.namedItem('riskPercent').value = settings.riskPercent;
  if (s.simulations[0]) showSimulation(s.simulations[0]);
}
function showSimulation(x) {
  $('#simulation-result').innerHTML = `<div class="result-box"><small>Variation hypothétique · ${escapeHtml(x.instrument)}</small><strong class="${x.hypotheticalPnl >= 0 ? 'positive' : 'negative'}">${money(x.hypotheticalPnl)}</strong><div class="fact"><span>Direction / quantité</span><b>${x.direction} / ${money(x.quantity)}</b></div><div class="fact"><span>Premier prix</span><b>${money(x.firstPrice)}</b></div><div class="fact"><span>Dernier prix</span><b>${money(x.lastPrice)}</b></div></div><p class="footnote">Relecture de deux observations fournies par l’utilisateur. Aucun ordre exécuté.</p>`;
}
function showRisk(x) {
  $('#risk-status').textContent = x.status === 'SUSPENDED' ? 'Suspendu' : 'Dans le budget';
  $('#risk-status').className = 'tag' + (x.status === 'SUSPENDED' ? ' warn' : '');
  $('#risk-result').innerHTML = `<div class="result-box"><small>Taille théorique maximale</small><strong>${money(x.maxQuantity)} unité(s)</strong><div class="fact"><span>Budget par position</span><b>${money(x.budget)}</b></div><div class="fact"><span>Risque par unité</span><b>${money(x.unitRisk)}</b></div><div class="fact"><span>Perte du jour / limite</span><b>${money(x.dailyLoss)} / ${money(x.dailyLimit)}</b></div><div class="fact"><span>Jours de trading cette semaine</span><b>${x.weeklySessions} / ${x.maxWeeklySessions}</b></div></div>${x.reasons.length ? '<p class="error-notice">'+x.reasons.map(escapeHtml).join(' · ')+'</p>' : ''}`;
}
async function refresh() { current = await api('/api/state'); render(); }
function formObject(form) {
  const result = Object.fromEntries(new FormData(form));
  for (const key of ['price','quantity','entry','exit','fees','capital','riskPercent','dailyLossPercent','maxWeeklySessions','stop']) if (key in result) result[key] = Number(result[key]);
  for (const key of ['observedAt','closedAt']) if (result[key]) result[key] = new Date(result[key]).toISOString(); else delete result[key];
  if (form.id === 'settings-form') result.suspended = form.elements.namedItem('suspended').checked;
  return result;
}
function bindForm(id, endpoint, success, callback) {
  const form = document.getElementById(id);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const result = await api(endpoint, { method:'POST', body:JSON.stringify(formObject(form)) });
      if (callback) callback(result);
      if (id !== 'settings-form' && id !== 'risk-form') form.reset();
      await refresh();
      notice(success);
    } catch (error) { notice(error.message, true); }
    finally { button.disabled = false; }
  });
}
bindForm('observation-form','/api/observations','Observation enregistrée.');
bindForm('simulation-form','/api/simulations','Relecture enregistrée.',showSimulation);
bindForm('trade-form','/api/trades','Journal mis à jour.');
bindForm('risk-form','/api/risk','Budget calculé.',showRisk);
bindForm('settings-form','/api/settings','Paramètres enregistrés.');
$('#export-button').addEventListener('click', async () => {
  try {
    const state = await api('/api/export');
    const href = URL.createObjectURL(new Blob([JSON.stringify(state,null,2)], { type:'application/json' }));
    const link = document.createElement('a'); link.href = href; link.download = 'tsp-jules2-backup.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    notice('Sauvegarde téléchargée. Conservez-la en lieu sûr.');
  } catch(error) { notice(error.message, true); }
});
refresh().catch(error => notice('Impossible de charger les données : ' + error.message, true));
