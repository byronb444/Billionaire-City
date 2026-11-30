/**
 * BILLIONAIRE CITY — In-memory store
 * Simple persistent-ready data layer for the prototype.
 * Later this can be swapped for Redis / PostgreSQL without changing game logic.
 */

const store = {
  players: new Map(),
  businesses: new Map(),
  loads: new Map(),
  jobs: new Map(),          // active jobs (deliveries, repairs, sales, etc.)
  transactions: [],         // simple ledger
};

let _idCounter = 0;
function createId(prefix = '') {
  _idCounter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return prefix ? `${prefix}_${_idCounter}_${rand}` : `${_idCounter}_${rand}`;
}

/* ───────────────────── Players ───────────────────── */

function createPlayer({ displayName, startingCash = 5000, city = 'Dallas, TX' }) {
  if (!displayName || displayName.trim().length < 2) {
    throw new Error('displayName must be at least 2 characters');
  }

  const player = {
    id: createId('plr'),
    displayName: displayName.trim(),
    cash: startingCash,
    netWorth: startingCash,
    city,
    experience: 0,
    reputation: 50,
    level: 1, // Street Hustler
    businesses: [],
    createdAt: new Date().toISOString(),
    stats: {
      deliveriesCompleted: 0,
      repairsCompleted: 0,
      salesCompleted: 0,
      taxReturnsFiled: 0,
    },
  };

  store.players.set(player.id, player);
  return player;
}

function getPlayer(id) {
  return store.players.get(id) || null;
}

function updatePlayer(id, updates) {
  const player = store.players.get(id);
  if (!player) return null;
  Object.assign(player, updates);
  // Recalculate net worth from cash + business values (simplified)
  player.netWorth = player.cash + player.businesses.reduce((sum, bid) => {
    const b = store.businesses.get(bid);
    return sum + (b ? b.value : 0);
  }, 0);
  return player;
}

function listPlayers() {
  return Array.from(store.players.values());
}

/* ───────────────────── Businesses ───────────────────── */

/**
 * Business types from the original BILLIONAIRE CITY concept.
 * Categories: Legitimate / Underground (fictional mechanics) / Corporate
 * Interactive careers currently fully playable: trucking, tire_shop, clothing, tax_firm
 */
const BUSINESS_TYPES = {
  // ── Legitimate ──────────────────────────────────────────────
  restaurant: {
    name: 'Restaurant / Franchise',
    category: 'legitimate',
    baseCost: 25000,
    description: 'Cook, serve, manage staff and expand locations into a franchise empire.',
    icon: '🍔',
    interactive: false,
  },
  car_dealership: {
    name: 'Car Dealership',
    category: 'legitimate',
    baseCost: 75000,
    description: 'Buy inventory, negotiate sales, close deals on new and used vehicles.',
    icon: '🚗',
    interactive: false,
  },
  real_estate: {
    name: 'Real Estate Company',
    category: 'legitimate',
    baseCost: 20000,
    description: 'Show properties, close deals, manage rentals and build a portfolio.',
    icon: '🏠',
    interactive: false,
  },
  construction: {
    name: 'Construction Company',
    category: 'legitimate',
    baseCost: 45000,
    description: 'Bid on projects, operate machinery, manage crews and complete builds.',
    icon: '🏗️',
    interactive: false,
  },
  retail: {
    name: 'Retail Store',
    category: 'legitimate',
    baseCost: 15000,
    description: 'Stock shelves, manage inventory, serve customers and grow the brand.',
    icon: '🛒',
    interactive: false,
  },
  nightclub: {
    name: 'Nightclub / Entertainment',
    category: 'legitimate',
    baseCost: 60000,
    description: 'Book talent, run events, manage VIP service and nightlife operations.',
    icon: '🎤',
    interactive: false,
  },
  trucking: {
    name: 'Transportation & Logistics',
    category: 'legitimate',
    baseCost: 15000,
    description: 'Haul freight across the country. Find loads, deliver on time, build a fleet.',
    icon: '🚛',
    interactive: true,
  },
  tire_shop: {
    name: 'Tire Shop / Automotive Service',
    category: 'legitimate',
    baseCost: 8000,
    description: 'Change tires, repair punctures, balance & align, sell premium rubber.',
    icon: '🛞',
    interactive: true,
  },
  clothing: {
    name: 'Clothing Brand / Fashion',
    category: 'legitimate',
    baseCost: 12000,
    description: 'Design, manufacture/stock and sell clothing. Build a fashion empire.',
    icon: '👕',
    interactive: true,
  },
  tax_firm: {
    name: 'Tax Preparation & Accounting Firm',
    category: 'legitimate',
    baseCost: 10000,
    description: 'Process client returns, build a client base, open more offices.',
    icon: '📋',
    interactive: true,
  },

  // ── Underground (fictional game mechanics only) ─────────────
  drug_empire: {
    name: 'Fictional Drug Empire',
    category: 'underground',
    baseCost: 35000,
    description: 'High-risk fictional underground network. Police heat, rivals, big payouts.',
    icon: '💊',
    interactive: false,
    risk: 'high',
  },
  black_market: {
    name: 'Black-Market Trading',
    category: 'underground',
    baseCost: 22000,
    description: 'Trade restricted fictional goods on the underground market.',
    icon: '🕶️',
    interactive: false,
    risk: 'high',
  },
  smuggling: {
    name: 'Smuggling Operations',
    category: 'underground',
    baseCost: 40000,
    description: 'Move high-value fictional cargo across borders while avoiding detection.',
    icon: '📦',
    interactive: false,
    risk: 'high',
  },
  illegal_gambling: {
    name: 'Illegal Gambling',
    category: 'underground',
    baseCost: 28000,
    description: 'Run underground games and betting operations (fictional mechanics).',
    icon: '🎲',
    interactive: false,
    risk: 'medium',
  },
  underground_club: {
    name: 'Underground Club',
    category: 'underground',
    baseCost: 50000,
    description: 'Exclusive after-hours venue with high-risk, high-reward nightlife.',
    icon: '🕳️',
    interactive: false,
    risk: 'medium',
  },
  stolen_goods: {
    name: 'Stolen Goods Operations',
    category: 'underground',
    baseCost: 18000,
    description: 'Fence and move hot merchandise through fictional networks.',
    icon: '🔑',
    interactive: false,
    risk: 'high',
  },
  organized_crime: {
    name: 'Organized Crime Network',
    category: 'underground',
    baseCost: 100000,
    description: 'Build influence, control territory and manage a fictional criminal organization.',
    icon: '🕴️',
    interactive: false,
    risk: 'extreme',
  },

  // ── Corporate Empires ───────────────────────────────────────
  bank: {
    name: 'Bank',
    category: 'corporate',
    baseCost: 250000,
    description: 'Accept deposits, issue loans, manage capital and grow financial power.',
    icon: '🏦',
    interactive: false,
  },
  investment_firm: {
    name: 'Investment Firm',
    category: 'corporate',
    baseCost: 150000,
    description: 'Manage portfolios, make deals and generate returns for clients and yourself.',
    icon: '📈',
    interactive: false,
  },
  tech_company: {
    name: 'Technology Company',
    category: 'corporate',
    baseCost: 120000,
    description: 'Build products, hire talent, raise capital and scale a tech empire.',
    icon: '💻',
    interactive: false,
  },
  entertainment_corp: {
    name: 'Entertainment Corporation',
    category: 'corporate',
    baseCost: 180000,
    description: 'Produce content, manage talent and dominate media markets.',
    icon: '🎬',
    interactive: false,
  },
  private_security: {
    name: 'Private Security Company',
    category: 'corporate',
    baseCost: 90000,
    description: 'Protect assets, provide executive protection and win corporate contracts.',
    icon: '🛡️',
    interactive: false,
  },
  international_corp: {
    name: 'International Corporation',
    category: 'corporate',
    baseCost: 500000,
    description: 'Operate across borders, acquire subsidiaries and control global markets.',
    icon: '🌐',
    interactive: false,
  },
};

function createBusiness({ ownerId, name, type, city }) {
  const player = getPlayer(ownerId);
  if (!player) throw new Error('Player not found');

  const def = BUSINESS_TYPES[type];
  if (!def) throw new Error(`Unknown business type: ${type}`);

  if (player.cash < def.baseCost) {
    throw new Error(`Insufficient funds. Need $${def.baseCost.toLocaleString()}, have $${player.cash.toLocaleString()}`);
  }

  const business = {
    id: createId('biz'),
    ownerId,
    name: name.trim() || `${player.displayName}'s ${def.name}`,
    type,
    city: city || player.city,
    value: def.baseCost,
    cashFlow: 0,
    employees: [],
    inventory: type === 'clothing' ? { shirts: 50, pants: 30, jackets: 15 } : {},
    reputation: 50,
    createdAt: new Date().toISOString(),
    stats: {
      jobsCompleted: 0,
      revenue: 0,
    },
  };

  // Deduct cost
  player.cash -= def.baseCost;
  player.businesses.push(business.id);
  updatePlayer(player.id, {}); // recalculate net worth

  store.businesses.set(business.id, business);
  return business;
}

function getBusiness(id) {
  return store.businesses.get(id) || null;
}

function listBusinesses(ownerId = null) {
  const all = Array.from(store.businesses.values());
  return ownerId ? all.filter(b => b.ownerId === ownerId) : all;
}

/* ───────────────────── Trucking Loads ───────────────────── */

const CITIES = [
  'Dallas, TX', 'Houston, TX', 'Atlanta, GA', 'Miami, FL',
  'Chicago, IL', 'New York, NY', 'Los Angeles, CA', 'Phoenix, AZ',
  'Denver, CO', 'Seattle, WA', 'Nashville, TN', 'Charlotte, NC',
];

const CARGO_TYPES = [
  { name: 'Electronics', basePay: 2.8 },
  { name: 'Retail Merchandise', basePay: 2.2 },
  { name: 'Industrial Equipment', basePay: 3.5 },
  { name: 'Perishable Goods', basePay: 3.0 },
  { name: 'Automotive Parts', basePay: 2.6 },
  { name: 'Building Materials', basePay: 2.4 },
  { name: 'Furniture', basePay: 2.1 },
  { name: 'Medical Supplies', basePay: 4.0 },
];

function generateLoads(count = 12) {
  const loads = [];
  for (let i = 0; i < count; i++) {
    const origin = CITIES[Math.floor(Math.random() * CITIES.length)];
    let destination;
    do {
      destination = CITIES[Math.floor(Math.random() * CITIES.length)];
    } while (destination === origin);

    const cargo = CARGO_TYPES[Math.floor(Math.random() * CARGO_TYPES.length)];
    const distance = 150 + Math.floor(Math.random() * 900); // 150–1050 miles
    const pay = Math.round(distance * cargo.basePay * (0.9 + Math.random() * 0.3));

    const load = {
      id: createId('load'),
      origin,
      destination,
      cargo: cargo.name,
      distance,
      pay,
      status: 'available', // available | accepted | completed | expired
      acceptedBy: null,
      acceptedAt: null,
      completedAt: null,
      createdAt: new Date().toISOString(),
    };

    store.loads.set(load.id, load);
    loads.push(load);
  }
  return loads;
}

function getAvailableLoads() {
  return Array.from(store.loads.values()).filter(l => l.status === 'available');
}

function acceptLoad(loadId, playerId) {
  const load = store.loads.get(loadId);
  const player = getPlayer(playerId);
  if (!load) throw new Error('Load not found');
  if (!player) throw new Error('Player not found');
  if (load.status !== 'available') throw new Error('Load is no longer available');

  // Player must own a trucking business
  const truckingBiz = listBusinesses(playerId).find(b => b.type === 'trucking');
  if (!truckingBiz) throw new Error('You need a trucking company to accept loads');

  load.status = 'accepted';
  load.acceptedBy = playerId;
  load.acceptedAt = new Date().toISOString();

  return load;
}

function completeLoad(loadId, playerId) {
  const load = store.loads.get(loadId);
  const player = getPlayer(playerId);
  if (!load) throw new Error('Load not found');
  if (!player) throw new Error('Player not found');
  if (load.status !== 'accepted' || load.acceptedBy !== playerId) {
    throw new Error('You have not accepted this load');
  }

  load.status = 'completed';
  load.completedAt = new Date().toISOString();

  // Pay the player
  player.cash += load.pay;
  player.experience += Math.floor(load.distance / 50);
  player.stats.deliveriesCompleted += 1;
  player.reputation = Math.min(100, player.reputation + 1);

  // Credit the business
  const biz = listBusinesses(playerId).find(b => b.type === 'trucking');
  if (biz) {
    biz.stats.jobsCompleted += 1;
    biz.stats.revenue += load.pay;
    biz.cashFlow += load.pay;
    biz.value += Math.floor(load.pay * 0.15); // business grows
  }

  updatePlayer(playerId, {});
  addTransaction({
    playerId,
    type: 'delivery_payout',
    amount: load.pay,
    description: `Delivery ${load.origin} → ${load.destination} (${load.cargo})`,
  });

  return { load, player, payout: load.pay };
}

/* ───────────────────── Tire Shop Jobs ───────────────────── */

function createTireJob(playerId, serviceType = 'tire_change') {
  const player = getPlayer(playerId);
  if (!player) throw new Error('Player not found');

  const biz = listBusinesses(playerId).find(b => b.type === 'tire_shop');
  if (!biz) throw new Error('You need a tire shop to perform tire services');

  const services = {
    tire_change: { name: 'Full Tire Change (4)', pay: 280, xp: 8 },
    puncture_repair: { name: 'Puncture Repair', pay: 65, xp: 3 },
    balance_align: { name: 'Balance & Alignment', pay: 140, xp: 5 },
    premium_upgrade: { name: 'Premium Tire Upgrade', pay: 520, xp: 12 },
  };

  const service = services[serviceType] || services.tire_change;

  const job = {
    id: createId('job'),
    type: 'tire_service',
    serviceType,
    serviceName: service.name,
    playerId,
    businessId: biz.id,
    pay: service.pay,
    xp: service.xp,
    status: 'in_progress',
    createdAt: new Date().toISOString(),
  };

  store.jobs.set(job.id, job);
  return job;
}

function completeTireJob(jobId) {
  const job = store.jobs.get(jobId);
  if (!job || job.type !== 'tire_service') throw new Error('Job not found');
  if (job.status !== 'in_progress') throw new Error('Job already completed');

  const player = getPlayer(job.playerId);
  const biz = getBusiness(job.businessId);

  job.status = 'completed';
  job.completedAt = new Date().toISOString();

  player.cash += job.pay;
  player.experience += job.xp;
  player.stats.repairsCompleted += 1;
  player.reputation = Math.min(100, player.reputation + 0.5);

  if (biz) {
    biz.stats.jobsCompleted += 1;
    biz.stats.revenue += job.pay;
    biz.cashFlow += job.pay;
    biz.value += Math.floor(job.pay * 0.12);
  }

  updatePlayer(player.id, {});
  addTransaction({
    playerId: player.id,
    type: 'tire_service',
    amount: job.pay,
    description: job.serviceName,
  });

  return { job, player, payout: job.pay };
}

/* ───────────────────── Clothing Sales ───────────────────── */

function sellClothing(playerId, item, quantity = 1) {
  const player = getPlayer(playerId);
  if (!player) throw new Error('Player not found');

  const biz = listBusinesses(playerId).find(b => b.type === 'clothing');
  if (!biz) throw new Error('You need a clothing brand to sell clothes');

  const prices = { shirts: 45, pants: 65, jackets: 120 };
  const price = prices[item];
  if (!price) throw new Error('Unknown clothing item');

  if (!biz.inventory[item] || biz.inventory[item] < quantity) {
    throw new Error(`Not enough ${item} in inventory`);
  }

  const revenue = price * quantity;
  biz.inventory[item] -= quantity;
  player.cash += revenue;
  player.stats.salesCompleted += quantity;
  player.experience += quantity * 2;

  biz.stats.jobsCompleted += quantity;
  biz.stats.revenue += revenue;
  biz.cashFlow += revenue;
  biz.value += Math.floor(revenue * 0.1);

  updatePlayer(player.id, {});
  addTransaction({
    playerId: player.id,
    type: 'clothing_sale',
    amount: revenue,
    description: `Sold ${quantity} ${item}`,
  });

  return { item, quantity, revenue, remaining: biz.inventory[item], player };
}

function restockClothing(playerId, item, quantity) {
  const player = getPlayer(playerId);
  const biz = listBusinesses(playerId).find(b => b.type === 'clothing');
  if (!biz) throw new Error('No clothing business');

  const costs = { shirts: 18, pants: 28, jackets: 55 };
  const cost = (costs[item] || 20) * quantity;

  if (player.cash < cost) throw new Error('Insufficient funds to restock');

  player.cash -= cost;
  biz.inventory[item] = (biz.inventory[item] || 0) + quantity;
  updatePlayer(player.id, {});

  return { item, quantity, cost, inventory: biz.inventory };
}

/* ───────────────────── Tax Firm ───────────────────── */

function fileTaxReturn(playerId) {
  const player = getPlayer(playerId);
  if (!player) throw new Error('Player not found');

  const biz = listBusinesses(playerId).find(b => b.type === 'tax_firm');
  if (!biz) throw new Error('You need a tax firm to file returns');

  // Simulated client complexity
  const complexities = [
    { name: 'Simple W-2', pay: 120, xp: 4 },
    { name: 'Self-Employed Schedule C', pay: 280, xp: 9 },
    { name: 'Small Business 1120-S', pay: 450, xp: 14 },
    { name: 'Multi-State Return', pay: 380, xp: 12 },
    { name: 'Amended Return', pay: 220, xp: 7 },
  ];
  const client = complexities[Math.floor(Math.random() * complexities.length)];

  player.cash += client.pay;
  player.experience += client.xp;
  player.stats.taxReturnsFiled += 1;
  player.reputation = Math.min(100, player.reputation + 0.8);

  biz.stats.jobsCompleted += 1;
  biz.stats.revenue += client.pay;
  biz.cashFlow += client.pay;
  biz.value += Math.floor(client.pay * 0.18);

  updatePlayer(player.id, {});
  addTransaction({
    playerId: player.id,
    type: 'tax_return',
    amount: client.pay,
    description: `Filed ${client.name}`,
  });

  return { client, payout: client.pay, player };
}

/* ───────────────────── Transactions & Dashboard ───────────────────── */

function addTransaction({ playerId, type, amount, description }) {
  store.transactions.push({
    id: createId('txn'),
    playerId,
    type,
    amount,
    description,
    timestamp: new Date().toISOString(),
  });
}

function getPlayerTransactions(playerId, limit = 20) {
  return store.transactions
    .filter(t => t.playerId === playerId)
    .slice(-limit)
    .reverse();
}

function getDashboard(playerId) {
  const player = getPlayer(playerId);
  if (!player) throw new Error('Player not found');

  const businesses = listBusinesses(playerId);
  const totalBusinessValue = businesses.reduce((s, b) => s + b.value, 0);
  const monthlyRevenue = businesses.reduce((s, b) => s + b.cashFlow, 0);

  // Level thresholds from the original concept
  const levels = [
    { level: 1, title: 'Street Hustler', min: 0 },
    { level: 2, title: 'Entrepreneur', min: 100000 },
    { level: 3, title: 'Business Owner', min: 1000000 },
    { level: 4, title: 'Millionaire', min: 10000000 },
    { level: 5, title: 'Mogul', min: 100000000 },
    { level: 6, title: 'Billionaire', min: 1000000000 },
    { level: 7, title: 'Global Tycoon', min: 10000000000 },
  ];

  let currentLevel = levels[0];
  for (const lvl of levels) {
    if (player.netWorth >= lvl.min) currentLevel = lvl;
  }

  return {
    player: {
      id: player.id,
      displayName: player.displayName,
      cash: player.cash,
      netWorth: player.netWorth,
      experience: player.experience,
      reputation: player.reputation,
      city: player.city,
      level: currentLevel,
      stats: player.stats,
    },
    businesses,
    totals: {
      businessesOwned: businesses.length,
      totalBusinessValue,
      estimatedMonthlyRevenue: monthlyRevenue,
    },
    recentTransactions: getPlayerTransactions(playerId, 10),
  };
}

/* ───────────────────── Seed data ───────────────────── */

function seed() {
  // Generate initial loads
  generateLoads(15);
  return {
    players: store.players.size,
    loads: store.loads.size,
    businesses: store.businesses.size,
  };
}

module.exports = {
  store,
  BUSINESS_TYPES,
  createPlayer,
  getPlayer,
  updatePlayer,
  listPlayers,
  createBusiness,
  getBusiness,
  listBusinesses,
  generateLoads,
  getAvailableLoads,
  acceptLoad,
  completeLoad,
  createTireJob,
  completeTireJob,
  sellClothing,
  restockClothing,
  fileTaxReturn,
  getDashboard,
  getPlayerTransactions,
  seed,
};
