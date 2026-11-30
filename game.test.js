import test from "node:test";
import assert from "node:assert/strict";
import {
  createPlayer, createBusiness, acceptLoad, completeLoad,
  createTireJob, advanceTireJob, addProduct, sellProduct
} from "../src/game.js";
import { emptyState } from "../src/store.js";

test("player can be created with starting cash", () => {
  const state = emptyState();
  const player = createPlayer(state, "RoadKing");
  assert.equal(player.cash, 25000);
  assert.equal(state.players.length, 1);
});

test("player can create a trucking company and earn from a completed load", () => {
  const state = emptyState();
  const player = createPlayer(state, "Hauler");
  createBusiness(state, { ownerId: player.id, name: "Hauler Logistics", type: "trucking", city: "Dallas" });
  acceptLoad(state, "load-dal-hou", player.id);
  const result = completeLoad(state, "load-dal-hou", player.id);
  assert.equal(result.payout, 2400);
  assert.equal(player.cash, 15400);
});

test("tire shop pays only after all service steps", () => {
  const state = emptyState();
  const player = createPlayer(state, "Wrench");
  const shop = createBusiness(state, { ownerId: player.id, name: "Wrench Tires", type: "tire_shop", city: "Dallas" });
  const job = createTireJob(state, { businessId: shop.id });
  for (let i = 0; i < 4; i++) assert.equal(advanceTireJob(state, job.id, player.id).completed, false);
  const final = advanceTireJob(state, job.id, player.id);
  assert.equal(final.completed, true);
  assert.equal(shop.balance, 450);
});

test("clothing inventory sale reduces stock and adds business revenue", () => {
  const state = emptyState();
  const player = createPlayer(state, "Designer");
  const brand = createBusiness(state, { ownerId: player.id, name: "City Threads", type: "clothing_brand", city: "Dallas" });
  const product = addProduct(state, { businessId: brand.id, ownerId: player.id, name: "Logo Tee", price: 40, quantity: 5 });
  const sale = sellProduct(state, product.id, 2);
  assert.equal(sale.revenue, 80);
  assert.equal(product.quantity, 3);
  assert.equal(brand.balance, 80);
});

test("cannot complete a freight load without accepting it", () => {
  const state = emptyState();
  const player = createPlayer(state, "NoLoad");
  assert.throws(() => completeLoad(state, "load-dal-hou", player.id), /accept this load/i);
});

test("friend requests can be accepted and friends can become business co-owners", async () => {
  const { sendFriendRequest, respondFriendRequest, inviteBusinessPartner, respondBusinessInvite } = await import("../src/game.js");
  const state = emptyState();
  const founder = createPlayer(state, "Founder");
  const partner = createPlayer(state, "Partner");
  const shop = createBusiness(state, { ownerId: founder.id, name: "City Tire Group", type: "tire_shop", city: "Dallas" });
  const request = sendFriendRequest(state, founder.id, partner.id);
  respondFriendRequest(state, request.id, partner.id, true);
  const invite = inviteBusinessPartner(state, shop.id, founder.id, partner.id);
  respondBusinessInvite(state, invite.id, partner.id, true);
  assert.deepEqual(shop.ownerIds, [founder.id, partner.id]);
  const jointJob = createTireJob(state, { businessId: shop.id, customerName: "Partner customer" });
  for (let i = 0; i < 5; i++) advanceTireJob(state, jointJob.id, partner.id);
  assert.equal(shop.balance, 450);
  assert.equal(state.totalJoins, 2);
});
