/**
 * BILLIONAIRE CITY — Express API Server
 * v0.2.0 Prototype
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const game = require('./game');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

/* ───────────── Health / Info ───────────── */

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/api', (req, res) => {
  res.json(game.getGameInfo());
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, status: 'online', timestamp: new Date().toISOString() });
});

/* ───────────── Players ───────────── */

app.post('/api/players', (req, res) => {
  try {
    const { displayName, startingCash, city } = req.body;
    const player = game.createPlayer({ displayName, startingCash, city });
    res.status(201).json(player);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/players', (req, res) => {
  res.json(game.listPlayers());
});

app.get('/api/players/:id', (req, res) => {
  const player = game.getPlayer(req.params.id);
  if (!player) return res.status(404).json({ error: 'Player not found' });
  res.json(player);
});

app.get('/api/players/:id/dashboard', (req, res) => {
  try {
    const dashboard = game.getDashboard(req.params.id);
    res.json(dashboard);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

/* ───────────── Businesses ───────────── */

app.get('/api/business-types', (req, res) => {
  res.json(game.BUSINESS_TYPES);
});

app.post('/api/businesses', (req, res) => {
  try {
    const { ownerId, name, type, city } = req.body;
    const business = game.createBusiness({ ownerId, name, type, city });
    res.status(201).json(business);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/businesses', (req, res) => {
  const ownerId = req.query.ownerId || null;
  res.json(game.listBusinesses(ownerId));
});

app.get('/api/businesses/:id', (req, res) => {
  const biz = game.getBusiness(req.params.id);
  if (!biz) return res.status(404).json({ error: 'Business not found' });
  res.json(biz);
});

/* ───────────── Trucking ───────────── */

app.get('/api/loads', (req, res) => {
  res.json(game.getAvailableLoads());
});

app.post('/api/loads/generate', (req, res) => {
  const count = Math.min(Number(req.body.count) || 8, 25);
  const loads = game.generateLoads(count);
  res.json({ generated: loads.length, loads });
});

app.post('/api/loads/:id/accept', (req, res) => {
  try {
    const { playerId } = req.body;
    const load = game.acceptLoad(req.params.id, playerId);
    res.json(load);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/loads/:id/complete', (req, res) => {
  try {
    const { playerId } = req.body;
    const result = game.completeLoad(req.params.id, playerId);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/* ───────────── Tire Shop ───────────── */

app.post('/api/jobs/tire', (req, res) => {
  try {
    const { playerId, serviceType } = req.body;
    const job = game.createTireJob(playerId, serviceType);
    res.status(201).json(job);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/jobs/:id/complete', (req, res) => {
  try {
    const result = game.completeTireJob(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/* ───────────── Clothing ───────────── */

app.post('/api/clothing/sell', (req, res) => {
  try {
    const { playerId, item, quantity } = req.body;
    const result = game.sellClothing(playerId, item, quantity || 1);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/clothing/restock', (req, res) => {
  try {
    const { playerId, item, quantity } = req.body;
    const result = game.restockClothing(playerId, item, quantity || 10);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/* ───────────── Tax Firm ───────────── */

app.post('/api/tax/file', (req, res) => {
  try {
    const { playerId } = req.body;
    const result = game.fileTaxReturn(playerId);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/* ───────────── Start ───────────── */

game.seed();

app.listen(PORT, () => {
  console.log(`\n🏙️  BILLIONAIRE CITY API listening on http://localhost:${PORT}`);
  console.log(`   Game UI  → http://localhost:${PORT}`);
  console.log(`   API info → http://localhost:${PORT}/api`);
  console.log(`   Health   → http://localhost:${PORT}/api/health\n`);
});
