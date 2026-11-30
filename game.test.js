/**
 * BILLIONAIRE CITY — Automated Tests
 * Run with: npm test
 */

const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const game = require('../src/game');

describe('BILLIONAIRE CITY Core', () => {
  let player;

  before(() => {
    // Fresh seed for tests
    game.seed();
  });

  it('creates a player with starting cash', () => {
    player = game.createPlayer({ displayName: 'TestHustler', city: 'Dallas, TX' });
    assert.ok(player.id);
    assert.equal(player.displayName, 'TestHustler');
    assert.equal(player.cash, 5000);
    assert.equal(player.netWorth, 5000);
  });

  it('rejects short display names', () => {
    assert.throws(() => game.createPlayer({ displayName: 'A' }), /at least 2/);
  });

  it('lists all business types from original concept', () => {
    const types = game.BUSINESS_TYPES;
    assert.ok(types.trucking);
    assert.ok(types.restaurant);
    assert.ok(types.car_dealership);
    assert.ok(types.construction);
    assert.ok(types.drug_empire, 'underground types present');
    assert.ok(types.bank, 'corporate types present');
    assert.ok(types.international_corp);
    assert.equal(types.trucking.category, 'legitimate');
    assert.equal(types.drug_empire.category, 'underground');
    assert.equal(types.bank.category, 'corporate');
  });

  it('creates a trucking business and completes a delivery', () => {
    // Give player enough cash
    game.updatePlayer(player.id, { cash: 20000 });
    const biz = game.createBusiness({
      ownerId: player.id,
      name: 'Test Logistics',
      type: 'trucking',
      city: 'Dallas, TX',
    });
    assert.equal(biz.type, 'trucking');
    assert.ok(biz.id);

    const loads = game.getAvailableLoads();
    assert.ok(loads.length > 0, 'loads should exist after seed');

    const load = loads[0];
    game.acceptLoad(load.id, player.id);
    const result = game.completeLoad(load.id, player.id);

    assert.equal(result.load.status, 'completed');
    assert.ok(result.payout > 0);
    assert.ok(result.player.cash > 5000);
    assert.ok(result.player.stats.deliveriesCompleted >= 1);
  });

  it('performs tire shop service', () => {
    game.updatePlayer(player.id, { cash: 15000 });
    game.createBusiness({
      ownerId: player.id,
      name: 'Quick Tires',
      type: 'tire_shop',
    });

    const job = game.createTireJob(player.id, 'tire_change');
    assert.equal(job.serviceName, 'Full Tire Change (4)');
    const result = game.completeTireJob(job.id);
    assert.equal(result.payout, 280);
    assert.ok(result.player.stats.repairsCompleted >= 1);
  });

  it('sells clothing and files a tax return', () => {
    game.updatePlayer(player.id, { cash: 30000 });
    game.createBusiness({ ownerId: player.id, name: 'StreetWear Co', type: 'clothing' });
    game.createBusiness({ ownerId: player.id, name: 'Precision Tax', type: 'tax_firm' });

    const sale = game.sellClothing(player.id, 'shirts', 2);
    assert.equal(sale.revenue, 90);
    assert.equal(sale.remaining, 48);

    const tax = game.fileTaxReturn(player.id);
    assert.ok(tax.payout > 0);
    assert.ok(tax.player.stats.taxReturnsFiled >= 1);
  });

  it('returns a full dashboard', () => {
    const dash = game.getDashboard(player.id);
    assert.ok(dash.player);
    assert.ok(dash.businesses.length >= 1);
    assert.ok(dash.totals.businessesOwned >= 1);
    assert.ok(Array.isArray(dash.recentTransactions));
  });
});
