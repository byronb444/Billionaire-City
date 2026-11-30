/**
 * BILLIONAIRE CITY — Frontend
 */

const API = '';
let player = null;
let businessTypes = {};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

function money(n) {
  return '$' + Math.round(n).toLocaleString();
}

function toast(msg, type = 'success') {
  const el = $('#toast');
  el.textContent = msg;
  el.className = `toast ${type}`;
  setTimeout(() => el.classList.add('hidden'), 2800);
}

async function api(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

/* ─── Player ─── */

async function createPlayer() {
  const displayName = $('#displayName').value.trim();
  const city = $('#startCity').value;
  if (!displayName) return toast('Enter a display name', 'error');

  try {
    player = await api('/api/players', {
      method: 'POST',
      body: JSON.stringify({ displayName, city }),
    });
    localStorage.setItem('bc_player_id', player.id);
    showDashboard();
    toast(`Welcome, ${player.displayName}!`);
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function loadPlayer(id) {
  try {
    player = await api(`/api/players/${id}`);
    showDashboard();
  } catch {
    localStorage.removeItem('bc_player_id');
  }
}

function showDashboard() {
  $('#welcome').classList.add('hidden');
  $('#dashboard').classList.remove('hidden');
  $('#player-badge').classList.remove('hidden');
  refreshDashboard();
}

async function refreshDashboard() {
  if (!player) return;
  try {
    const dash = await api(`/api/players/${player.id}/dashboard`);
    player = { ...player, ...dash.player };

    $('#badge-name').textContent = player.displayName;
    $('#badge-cash').textContent = money(player.cash);
    $('#stat-networth').textContent = money(player.netWorth);
    $('#stat-cash').textContent = money(player.cash);
    $('#stat-level').textContent = player.level?.title || 'Street Hustler';
    $('#stat-rep').textContent = Math.round(player.reputation);
    $('#stat-xp').textContent = player.experience.toLocaleString();

    renderBusinesses(dash.businesses || []);
    renderActivity(dash.recentTransactions || []);
  } catch (err) {
    console.error(err);
  }
}

/* ─── Businesses ─── */

async function loadBusinessTypes() {
  businessTypes = await api('/api/business-types');
  const sel = $('#biz-type');
  sel.innerHTML = '';

  const groups = { legitimate: 'Legitimate', underground: 'Underground (Fictional)', corporate: 'Corporate' };
  for (const [cat, label] of Object.entries(groups)) {
    const optgroup = document.createElement('optgroup');
    optgroup.label = label;
    Object.entries(businessTypes)
      .filter(([, def]) => def.category === cat)
      .forEach(([key, def]) => {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = `${def.icon} ${def.name} — ${money(def.baseCost)}`;
        optgroup.appendChild(opt);
      });
    sel.appendChild(optgroup);
  }
  updateBizCost();
}

function updateBizCost() {
  const type = $('#biz-type').value;
  const def = businessTypes[type];
  if (def) {
    $('#biz-cost').textContent = `${def.description} · Startup cost: ${money(def.baseCost)}`;
  }
}

function renderBusinesses(list) {
  const el = $('#biz-list');
  if (!list.length) {
    el.innerHTML = `<p class="muted">No businesses yet. Start one to begin earning.</p>`;
    return;
  }
  el.innerHTML = list.map(b => {
    const def = businessTypes[b.type] || {};
    return `
      <div class="card">
        <div class="icon">${def.icon || '🏢'}</div>
        <div class="name">${b.name}</div>
        <div class="meta">${def.name || b.type} · ${b.city}</div>
        <div class="value-line">Value ${money(b.value)} · Revenue ${money(b.stats?.revenue || 0)}</div>
      </div>`;
  }).join('');
}

async function createBusiness() {
  const name = $('#biz-name').value.trim();
  const type = $('#biz-type').value;
  try {
    const biz = await api('/api/businesses', {
      method: 'POST',
      body: JSON.stringify({ ownerId: player.id, name, type }),
    });
    toast(`Opened ${biz.name}!`);
    $('#create-biz-form').classList.add('hidden');
    $('#biz-name').value = '';
    await refreshDashboard();
  } catch (err) {
    toast(err.message, 'error');
  }
}

/* ─── Trucking ─── */

async function loadLoads() {
  const loads = await api('/api/loads');
  const el = $('#loads-list');
  if (!loads.length) {
    el.innerHTML = `<p class="muted">No loads available. Click Refresh Loads.</p>`;
    return;
  }
  el.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Origin</th><th>Destination</th><th>Cargo</th><th>Miles</th><th>Pay</th><th></th>
        </tr>
      </thead>
      <tbody>
        ${loads.map(l => `
          <tr>
            <td>${l.origin}</td>
            <td>${l.destination}</td>
            <td>${l.cargo}</td>
            <td>${l.distance}</td>
            <td style="color:var(--cash)">${money(l.pay)}</td>
            <td class="actions">
              <button class="btn secondary" style="padding:0.3rem 0.6rem;font-size:0.8rem"
                onclick="acceptAndComplete('${l.id}')">Accept & Deliver</button>
            </td>
          </tr>`).join('')}
      </tbody>
    </table>`;
}

async function acceptAndComplete(loadId) {
  try {
    await api(`/api/loads/${loadId}/accept`, {
      method: 'POST',
      body: JSON.stringify({ playerId: player.id }),
    });
    const result = await api(`/api/loads/${loadId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ playerId: player.id }),
    });
    toast(`Delivered! +${money(result.payout)}`);
    await refreshDashboard();
    await loadLoads();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function refreshLoads() {
  try {
    await api('/api/loads/generate', {
      method: 'POST',
      body: JSON.stringify({ count: 10 }),
    });
    await loadLoads();
    toast('New loads posted');
  } catch (err) {
    toast(err.message, 'error');
  }
}

/* ─── Tire Shop ─── */

async function doTireService(serviceType) {
  try {
    const job = await api('/api/jobs/tire', {
      method: 'POST',
      body: JSON.stringify({ playerId: player.id, serviceType }),
    });
    const result = await api(`/api/jobs/${job.id}/complete`, { method: 'POST' });
    const box = $('#tire-result');
    box.classList.remove('hidden');
    box.classList.add('success');
    box.innerHTML = `Completed <strong>${job.serviceName}</strong> · Earned <strong>${money(result.payout)}</strong>`;
    toast(`+${money(result.payout)} from tire service`);
    await refreshDashboard();
  } catch (err) {
    toast(err.message, 'error');
  }
}

/* ─── Clothing ─── */

async function sellClothing() {
  const item = $('#cloth-item').value;
  const quantity = Number($('#cloth-qty').value) || 1;
  try {
    const result = await api('/api/clothing/sell', {
      method: 'POST',
      body: JSON.stringify({ playerId: player.id, item, quantity }),
    });
    const box = $('#cloth-result');
    box.classList.remove('hidden');
    box.innerHTML = `Sold ${result.quantity} ${result.item} · +${money(result.revenue)} · Remaining: ${result.remaining}`;
    toast(`Sold! +${money(result.revenue)}`);
    await refreshDashboard();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function restockClothing() {
  const item = $('#cloth-item').value;
  const quantity = Number($('#cloth-qty').value) || 10;
  try {
    const result = await api('/api/clothing/restock', {
      method: 'POST',
      body: JSON.stringify({ playerId: player.id, item, quantity }),
    });
    const box = $('#cloth-result');
    box.classList.remove('hidden');
    box.innerHTML = `Restocked ${result.quantity} ${result.item} for ${money(result.cost)}. Inventory: ${JSON.stringify(result.inventory)}`;
    toast('Inventory restocked');
    await refreshDashboard();
  } catch (err) {
    toast(err.message, 'error');
  }
}

/* ─── Tax ─── */

async function fileTax() {
  try {
    const result = await api('/api/tax/file', {
      method: 'POST',
      body: JSON.stringify({ playerId: player.id }),
    });
    const box = $('#tax-result');
    box.classList.remove('hidden');
    box.innerHTML = `Filed <strong>${result.client.name}</strong> · Earned <strong>${money(result.payout)}</strong>`;
    toast(`+${money(result.payout)} tax fee`);
    await refreshDashboard();
  } catch (err) {
    toast(err.message, 'error');
  }
}

/* ─── Activity ─── */

function renderActivity(txns) {
  const el = $('#activity-list');
  if (!txns.length) {
    el.innerHTML = `<p class="muted">No activity yet.</p>`;
    return;
  }
  el.innerHTML = txns.map(t => `
    <div class="activity-item">
      <span>${t.description}</span>
      <span class="amount">+${money(t.amount)}</span>
    </div>`).join('');
}

/* ─── Tabs ─── */

function setupTabs() {
  $$('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      $$('.tab').forEach(t => t.classList.remove('active'));
      $$('.tab-panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      $(`#tab-${tab.dataset.tab}`).classList.add('active');

      if (tab.dataset.tab === 'trucking') loadLoads();
      if (tab.dataset.tab === 'activity') refreshDashboard();
    });
  });
}

/* ─── Init ─── */

document.addEventListener('DOMContentLoaded', async () => {
  setupTabs();
  await loadBusinessTypes();

  $('#btn-create').addEventListener('click', createPlayer);
  $('#displayName').addEventListener('keydown', e => e.key === 'Enter' && createPlayer());

  $('#btn-open-create-biz').addEventListener('click', () => {
    $('#create-biz-form').classList.toggle('hidden');
  });
  $('#btn-cancel-biz').addEventListener('click', () => $('#create-biz-form').classList.add('hidden'));
  $('#btn-create-biz').addEventListener('click', createBusiness);
  $('#biz-type').addEventListener('change', updateBizCost);

  $('#btn-refresh-loads').addEventListener('click', refreshLoads);

  $$('.service-btn').forEach(btn => {
    btn.addEventListener('click', () => doTireService(btn.dataset.service));
  });

  $('#btn-sell-cloth').addEventListener('click', sellClothing);
  $('#btn-restock-cloth').addEventListener('click', restockClothing);
  $('#btn-file-tax').addEventListener('click', fileTax);

  const saved = localStorage.getItem('bc_player_id');
  if (saved) await loadPlayer(saved);
});
