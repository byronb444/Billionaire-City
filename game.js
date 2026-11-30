import { randomUUID } from "node:crypto";

export const STARTING_CASH = 25000;

export const BUSINESS_TYPES = {
  trucking: { label: "Trucking company", cost: 12000 },
  tire_shop: { label: "Tire shop", cost: 8000 },
  clothing_brand: { label: "Clothing brand", cost: 5000 }
};

export const TIRE_STEPS = [
  "Inspect the customer's tires",
  "Remove the old tire",
  "Install the replacement tire",
  "Balance the wheel",
  "Finish the service and collect payment"
];

export const SAMPLE_LOADS = [
  { id: "load-dal-hou", origin: "Dallas, TX", destination: "Houston, TX", cargo: "Electronics", miles: 240, payout: 2400 },
  { id: "load-aus-okc", origin: "Austin, TX", destination: "Oklahoma City, OK", cargo: "Retail goods", miles: 390, payout: 3150 },
  { id: "load-dal-den", origin: "Dallas, TX", destination: "Denver, CO", cargo: "Industrial supplies", miles: 790, payout: 6200 }
];

export function createPlayer(state, displayName) {
  const name = String(displayName ?? "").trim();
  if (name.length < 2 || name.length > 24) throw new Error("Display name must be 2–24 characters.");
  const player = {
    id: randomUUID(),
    displayName: name,
    cash: STARTING_CASH,
    reputation: 0,
    experience: 0,
    createdAt: new Date().toISOString()
  };
  state.players.push(player);
  state.activity.unshift({ id: randomUUID(), message: `${name} joined BILLIONAIRE CITY.`, at: new Date().toISOString() });
  return player;
}

export function createBusiness(state, { ownerId, name, type, city }) {
  const owner = state.players.find(p => p.id === ownerId);
  if (!owner) throw new Error("Player not found.");
  const config = BUSINESS_TYPES[type];
  if (!config) throw new Error("Unsupported business type.");
  const businessName = String(name ?? "").trim();
  if (businessName.length < 2 || businessName.length > 48) throw new Error("Business name must be 2–48 characters.");
  if (owner.cash < config.cost) throw new Error(`You need $${config.cost.toLocaleString()} to start this business.`);
  owner.cash -= config.cost;
  const business = {
    id: randomUUID(),
    ownerId,
    name: businessName,
    type,
    city: String(city ?? "Your city").trim().slice(0, 60),
    balance: 0,
    reputation: 0,
    createdAt: new Date().toISOString()
  };
  state.businesses.push(business);
  state.activity.unshift({ id: randomUUID(), message: `${businessName} opened in ${business.city}.`, at: new Date().toISOString() });
  return business;
}

export function acceptLoad(state, loadId, playerId) {
  const player = state.players.find(p => p.id === playerId);
  if (!player) throw new Error("Player not found.");
  const load = SAMPLE_LOADS.find(l => l.id === loadId);
  if (!load) throw new Error("Load not found.");
  const existing = state.acceptedLoads.find(l => l.loadId === loadId && l.status === "in_progress");
  if (existing) throw new Error("This load has already been accepted.");
  const accepted = { id: randomUUID(), loadId, playerId, status: "in_progress", acceptedAt: new Date().toISOString() };
  state.acceptedLoads.push(accepted);
  return { ...accepted, load };
}

export function completeLoad(state, loadId, playerId) {
  const accepted = state.acceptedLoads.find(l => l.loadId === loadId && l.playerId === playerId && l.status === "in_progress");
  if (!accepted) throw new Error("You must accept this load before completing it.");
  const player = state.players.find(p => p.id === playerId);
  const load = SAMPLE_LOADS.find(l => l.id === loadId);
  if (!player || !load) throw new Error("Player or load not found.");
  accepted.status = "completed";
  accepted.completedAt = new Date().toISOString();
  player.cash += load.payout;
  player.experience += Math.max(10, Math.round(load.miles / 10));
  player.reputation += 2;
  state.activity.unshift({ id: randomUUID(), message: `${player.displayName} delivered ${load.cargo} from ${load.origin} to ${load.destination} and earned $${load.payout.toLocaleString()}.`, at: new Date().toISOString() });
  return { payout: load.payout, player };
}

export function createTireJob(state, { businessId, customerName = "Walk-in customer" }) {
  const business = state.businesses.find(b => b.id === businessId && b.type === "tire_shop");
  if (!business) throw new Error("Tire shop not found.");
  const job = { id: randomUUID(), businessId, customerName: String(customerName).slice(0, 48), step: 0, status: "in_progress", createdAt: new Date().toISOString() };
  state.tireJobs.push(job);
  return job;
}

export function advanceTireJob(state, jobId, playerId) {
  const job = state.tireJobs.find(j => j.id === jobId && j.status === "in_progress");
  if (!job) throw new Error("Active tire job not found.");
  const business = state.businesses.find(b => b.id === job.businessId);
  if (!business || business.ownerId !== playerId) throw new Error("Only the shop owner can perform this prototype job.");
  job.step += 1;
  if (job.step >= TIRE_STEPS.length) {
    job.status = "completed";
    const payout = 450;
    business.balance += payout;
    const owner = state.players.find(p => p.id === playerId);
    owner.experience += 8;
    owner.reputation += 1;
    state.activity.unshift({ id: randomUUID(), message: `${business.name} completed a tire service and earned $${payout}.`, at: new Date().toISOString() });
    return { job, completed: true, payout };
  }
  return { job, completed: false, nextStep: TIRE_STEPS[job.step] };
}

export function addProduct(state, { businessId, ownerId, name, price, quantity }) {
  const business = state.businesses.find(b => b.id === businessId && b.type === "clothing_brand" && b.ownerId === ownerId);
  if (!business) throw new Error("Clothing brand not found or not owned by this player.");
  const productName = String(name ?? "").trim();
  const unitPrice = Number(price);
  const stock = Number(quantity);
  if (productName.length < 2 || productName.length > 48) throw new Error("Product name must be 2–48 characters.");
  if (!Number.isFinite(unitPrice) || unitPrice < 1 || unitPrice > 100000) throw new Error("Price must be between $1 and $100,000.");
  if (!Number.isInteger(stock) || stock < 1 || stock > 10000) throw new Error("Quantity must be a whole number between 1 and 10,000.");
  const product = { id: randomUUID(), businessId, name: productName, price: unitPrice, quantity: stock, sold: 0 };
  state.products.push(product);
  return product;
}

export function sellProduct(state, productId, quantity = 1) {
  const product = state.products.find(p => p.id === productId);
  const units = Number(quantity);
  if (!product) throw new Error("Product not found.");
  if (!Number.isInteger(units) || units < 1 || units > product.quantity) throw new Error("Requested quantity is unavailable.");
  product.quantity -= units;
  product.sold += units;
  const revenue = product.price * units;
  const business = state.businesses.find(b => b.id === product.businessId);
  business.balance += revenue;
  state.activity.unshift({ id: randomUUID(), message: `${units} × ${product.name} sold for $${revenue.toLocaleString()}.`, at: new Date().toISOString() });
  return { product, revenue, business };
}
