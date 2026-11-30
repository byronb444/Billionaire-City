const $ = (selector) => document.querySelector(selector);
let state = null;
let player = null;
let activeTireJob = null;
let noticeTimer;

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}
function notify(message) {
  const el = $("#notice");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => el.classList.remove("show"), 3500);
}
function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value || 0);
}
function esc(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
}
function currentPlayer() {
  if (!player) throw new Error("Create a player first.");
  return player;
}
async function refresh() {
  state = await api("/api/state");
  if (player) player = state.players.find(p => p.id === player.id) || player;
  render();
}
function render() {
  if (!state) return;
  const businesses = state.businesses.filter(b => player && b.ownerId === player.id);
  if (player) {
    $("#player-card").innerHTML = `<strong>${esc(player.displayName)}</strong> · ${money(player.cash)} cash · ${player.experience} XP · ${player.reputation} reputation`;
    $("#stats").innerHTML = [
      ["Available cash", money(player.cash)], ["Experience", player.experience + " XP"],
      ["Businesses", businesses.length], ["Reputation", player.reputation]
    ].map(([label,value]) => `<div class="stat"><span>${label}</span><strong>${value}</strong></div>`).join("");
  } else {
    $("#player-card").textContent = "No player created yet.";
    $("#stats").innerHTML = '<div class="empty">Create a player to get started.</div>';
  }
  $("#business-list").innerHTML = businesses.length ? businesses.map(b => `<div class="list-item"><div><strong>${esc(b.name)}</strong><small>${esc(b.type.replaceAll("_"," "))} · ${esc(b.city)}</small></div><strong>${money(b.balance)}</strong></div>`).join("") : '<div class="muted">No businesses yet.</div>';
  $("#activity-list").innerHTML = state.activity.slice(0,6).map(a => `<div class="list-item"><small>${esc(a.message)}</small></div>`).join("") || '<div class="muted">No activity yet.</div>';
  $("#tire-business").innerHTML = businesses.filter(b => b.type === "tire_shop").map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join("");
  $("#clothing-business").innerHTML = businesses.filter(b => b.type === "clothing_brand").map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join("");
  renderLoads();
  renderProducts();
  renderTireJob();
}
function renderLoads() {
  const loads = state.availableLoads || [];
  $("#load-board").innerHTML = loads.map(load => `<div class="list-item"><div><strong>${esc(load.origin)} → ${esc(load.destination)}</strong><small>${esc(load.cargo)} · ${load.miles} miles</small></div><div><strong>${money(load.payout)}</strong><button class="secondary" data-accept-load="${load.id}">Accept load</button></div></div>`).join("") || '<div class="empty">No available loads right now.</div>';
}
function renderProducts() {
  const mine = state.products.filter(p => state.businesses.some(b => b.id === p.businessId && player && b.ownerId === player.id));
  $("#product-list").innerHTML = mine.map(p => `<div class="list-item"><div><strong>${esc(p.name)}</strong><small>${p.quantity} in stock · ${p.sold} sold · ${money(p.price)} each</small></div><button class="secondary" data-sell-product="${p.id}" ${p.quantity < 1 ? "disabled" : ""}>Sell one</button></div>`).join("") || '<div class="empty">No clothing inventory yet.</div>';
}
function renderTireJob() {
  if (!activeTireJob) { $("#tire-workflow").textContent = "No active work order."; return; }
  const steps = state.tireSteps || [];
  $("#tire-workflow").innerHTML = `<strong>Work order for ${esc(activeTireJob.customerName)}</strong>${steps.map((step,i) => `<div class="step ${i < activeTireJob.step ? "done" : i === activeTireJob.step ? "current" : ""}">${i < activeTireJob.step ? "✓" : "○"} ${esc(step)}</div>`).join("")}<p><button id="advance-tire" ${activeTireJob.status === "completed" ? "disabled" : ""}>${activeTireJob.status === "completed" ? "Service completed" : "Complete next step"}</button></p>`;
}
function showTab(tab) {
  document.querySelectorAll(".tab-content").forEach(el => el.classList.toggle("hidden", el.id !== tab));
  document.querySelectorAll(".tab").forEach(el => el.classList.toggle("active", el.dataset.tab === tab));
}
document.addEventListener("click", async event => {
  const tab = event.target.closest("[data-tab]");
  if (tab) showTab(tab.dataset.tab);
  const accept = event.target.closest("[data-accept-load]");
  if (accept) {
    try {
      const p = currentPlayer();
      await api(`/api/loads/${accept.dataset.acceptLoad}/accept`, { method:"POST", body:JSON.stringify({ playerId:p.id }) });
      await api(`/api/loads/${accept.dataset.acceptLoad}/complete`, { method:"POST", body:JSON.stringify({ playerId:p.id }) });
      await refresh(); notify("Delivery completed. Payment added to your player balance.");
    } catch (e) { notify(e.message); }
  }
  const sell = event.target.closest("[data-sell-product]");
  if (sell) {
    try { await api(`/api/products/${sell.dataset.sellProduct}/sell`, {method:"POST",body:JSON.stringify({quantity:1})}); await refresh(); notify("Sale completed."); }
    catch(e) { notify(e.message); }
  }
  if (event.target.id === "advance-tire" && activeTireJob) {
    try {
      const result = await api(`/api/tire-jobs/${activeTireJob.id}/step`, {method:"POST",body:JSON.stringify({playerId:currentPlayer().id})});
      activeTireJob = result.job;
      await refresh();
      if (result.completed) notify(`Tire service completed. Business earned ${money(result.payout)}.`);
    } catch(e) { notify(e.message); }
  }
});
$("#player-form").addEventListener("submit", async event => {
  event.preventDefault();
  try {
    player = await api("/api/players", {method:"POST",body:JSON.stringify({displayName:$("#player-name").value})});
    await refresh(); notify("Player created. Welcome to BILLIONAIRE CITY.");
  } catch(e) { notify(e.message); }
});
$("#business-form").addEventListener("submit", async event => {
  event.preventDefault();
  try {
    await api("/api/businesses", {method:"POST",body:JSON.stringify({ownerId:currentPlayer().id,name:$("#business-name").value,type:$("#business-type").value,city:$("#business-city").value})});
    $("#business-name").value = ""; await refresh(); notify("Business opened. Get to work!");
  } catch(e) { notify(e.message); }
});
$("#create-tire-job").addEventListener("click", async () => {
  try {
    const businessId = $("#tire-business").value;
    if (!businessId) throw new Error("Create a tire shop first.");
    activeTireJob = await api("/api/tire-jobs",{method:"POST",body:JSON.stringify({businessId,customerName:$("#customer-name").value})});
    await refresh(); notify("New tire service order created.");
  } catch(e) { notify(e.message); }
});
$("#product-form").addEventListener("submit", async event => {
  event.preventDefault();
  try {
    const product = await api("/api/products",{method:"POST",body:JSON.stringify({businessId:$("#clothing-business").value,ownerId:currentPlayer().id,name:$("#product-name").value,price:Number($("#product-price").value),quantity:Number($("#product-quantity").value)})});
    await refresh(); notify(`${product.name} added to inventory.`);
  } catch(e) { notify(e.message); }
});
$("#refresh").addEventListener("click", async () => { try { await refresh(); notify("Game data refreshed."); } catch(e) { notify(e.message); } });
refresh().catch(e => notify(e.message));
