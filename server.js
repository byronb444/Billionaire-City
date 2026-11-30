import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadState, saveState } from "./store.js";
import {
  BUSINESS_TYPES, SAMPLE_LOADS, TIRE_STEPS, createPlayer, createBusiness,
  acceptLoad, completeLoad, createTireJob, advanceTireJob, addProduct, sellProduct,
  sendFriendRequest, respondFriendRequest, inviteBusinessPartner, respondBusinessInvite
} from "./game.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, "../public");
const PORT = Number(process.env.PORT || 3000);
let state = await loadState();
const presence = new Map();
const PRESENCE_TTL_MS = 45_000;
function onlinePlayers() {
  const now = Date.now();
  for (const [id, seen] of presence) if (now - seen > PRESENCE_TTL_MS) presence.delete(id);
  return [...presence.keys()];
}
function socialView(playerId) {
  const friendIds = state.friendships.filter(f => f.playerA === playerId || f.playerB === playerId).map(f => f.playerA === playerId ? f.playerB : f.playerA);
  return { friends: friendIds.map(id => state.players.find(p => p.id === id)).filter(Boolean), incomingFriendRequests: state.friendRequests.filter(r => r.toId === playerId && r.status === "pending").map(r => ({ ...r, from: state.players.find(p => p.id === r.fromId) })), outgoingFriendRequests: state.friendRequests.filter(r => r.fromId === playerId && r.status === "pending"), incomingBusinessInvites: state.businessInvites.filter(i => i.inviteeId === playerId && i.status === "pending").map(i => ({ ...i, business: state.businesses.find(b => b.id === i.businessId), inviter: state.players.find(p => p.id === i.inviterId) })) };
}

const mime = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml" };

function send(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(payload));
}

async function body(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1_000_000) throw new Error("Request body too large.");
  }
  return raw ? JSON.parse(raw) : {};
}

async function staticFile(pathname, res) {
  const requested = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
  const target = path.resolve(publicDir, requested);
  if (!target.startsWith(publicDir + path.sep) && target !== path.join(publicDir, "index.html")) {
    res.writeHead(403); res.end("Forbidden"); return;
  }
  try {
    const content = await readFile(target);
    res.writeHead(200, { "Content-Type": mime[path.extname(target)] || "application/octet-stream" });
    res.end(content);
  } catch {
    res.writeHead(404); res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const method = req.method || "GET";
  try {
    if (method === "GET" && (url.pathname === "/health" || url.pathname === "/api/health")) {
      return send(res, 200, { ok: true, game: "BILLIONAIRE CITY", version: "0.3.0" });
    }
    if (method === "GET" && url.pathname === "/api/state") {
      const online = onlinePlayers();
      return send(res, 200, { ...state, totalJoins: state.totalJoins ?? state.players.length, onlineCount: online.length, onlinePlayerIds: online, availableLoads: SAMPLE_LOADS, businessTypes: BUSINESS_TYPES, tireSteps: TIRE_STEPS });
    }
    if (method === "POST" && url.pathname === "/api/presence/heartbeat") {
      const { playerId } = await body(req);
      if (!state.players.some(p => p.id === playerId)) throw new Error("Player not found.");
      presence.set(playerId, Date.now());
      return send(res, 200, { onlineCount: onlinePlayers().length, totalJoins: state.totalJoins ?? state.players.length });
    }
    if (method === "GET" && url.pathname === "/api/social") {
      const playerId = url.searchParams.get("playerId");
      if (!state.players.some(p => p.id === playerId)) throw new Error("Player not found.");
      return send(res, 200, socialView(playerId));
    }
    if (method === "POST" && url.pathname === "/api/friends/request") {
      const { fromId, toId } = await body(req); const result = sendFriendRequest(state, fromId, toId); await saveState(state); return send(res, 201, result);
    }
    let socialMatch = url.pathname.match(/^\/api\/friends\/requests\/([^/]+)\/(accept|decline)$/);
    if (method === "POST" && socialMatch) {
      const { playerId } = await body(req); const result = respondFriendRequest(state, socialMatch[1], playerId, socialMatch[2] === "accept"); await saveState(state); return send(res, 200, result);
    }
    if (method === "POST" && url.pathname === "/api/business-invites") {
      const { businessId, inviterId, inviteeId } = await body(req); const result = inviteBusinessPartner(state, businessId, inviterId, inviteeId); await saveState(state); return send(res, 201, result);
    }
    socialMatch = url.pathname.match(/^\/api\/business-invites\/([^/]+)\/(accept|decline)$/);
    if (method === "POST" && socialMatch) {
      const { playerId } = await body(req); const result = respondBusinessInvite(state, socialMatch[1], playerId, socialMatch[2] === "accept"); await saveState(state); return send(res, 200, result);
    }
    if (method === "POST" && url.pathname === "/api/players") {
      const player = createPlayer(state, (await body(req)).displayName);
      await saveState(state);
      return send(res, 201, player);
    }
    if (method === "POST" && url.pathname === "/api/businesses") {
      const business = createBusiness(state, await body(req));
      await saveState(state);
      return send(res, 201, business);
    }
    if (method === "GET" && url.pathname === "/api/loads") {
      const available = SAMPLE_LOADS.filter(load => !state.acceptedLoads.some(a => a.loadId === load.id && a.status === "in_progress"));
      return send(res, 200, available);
    }
    let match = url.pathname.match(/^\/api\/loads\/([^/]+)\/(accept|complete)$/);
    if (method === "POST" && match) {
      const data = await body(req);
      const result = match[2] === "accept" ? acceptLoad(state, match[1], data.playerId) : completeLoad(state, match[1], data.playerId);
      await saveState(state);
      return send(res, 200, result);
    }
    if (method === "POST" && url.pathname === "/api/tire-jobs") {
      const job = createTireJob(state, await body(req));
      await saveState(state);
      return send(res, 201, job);
    }
    match = url.pathname.match(/^\/api\/tire-jobs\/([^/]+)\/step$/);
    if (method === "POST" && match) {
      const result = advanceTireJob(state, match[1], (await body(req)).playerId);
      await saveState(state);
      return send(res, 200, result);
    }
    if (method === "POST" && url.pathname === "/api/products") {
      const product = addProduct(state, await body(req));
      await saveState(state);
      return send(res, 201, product);
    }
    match = url.pathname.match(/^\/api\/products\/([^/]+)\/sell$/);
    if (method === "POST" && match) {
      const result = sellProduct(state, match[1], (await body(req)).quantity ?? 1);
      await saveState(state);
      return send(res, 200, result);
    }
    if (method === "GET") return await staticFile(url.pathname, res);
    return send(res, 404, { error: "Route not found." });
  } catch (error) {
    const status = /not found/i.test(error.message) ? 404 : 400;
    return send(res, status, { error: error.message || "Request failed." });
  }
});

server.listen(PORT, "0.0.0.0", () => console.log(`BILLIONAIRE CITY running at http://localhost:${PORT}`));
