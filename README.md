# BILLIONAIRE CITY

A starter project for an online business and career simulation game. Players start with limited funds, perform work, build businesses, hire employees, and grow their empires.

> **Current stage:** playable browser-based prototype with a Node.js API and local JSON persistence. This is not yet the finished 3D open-world game, a production multiplayer service, or a deployed global economy.

## Features in this prototype

- Create a local player profile.
- Create and own businesses.
- Trucking: browse sample freight loads, accept a load, and complete the delivery.
- Tire shop: progress through inspection, removal, installation, balancing, and job completion.
- Clothing brand: create products, add stock, and sell inventory.
- View player cash, reputation, businesses, and activity.
- REST API with input validation and automated tests.
- Browser dashboard served by the same Node.js server.

## Requirements

- Node.js 20 or newer
- npm (included with Node.js)
- A modern browser

## Run locally

1. Download or clone this repository.
2. Open a terminal in the project folder.
3. Install dependencies (there are currently no third-party runtime dependencies):

   ```bash
   npm install
   ```

4. Start the server:

   ```bash
   npm start
   ```

5. Open [http://localhost:3000](http://localhost:3000).

The first run creates `data/game-state.json`. This is local prototype storage. Do not use this JSON file store for a public production server with multiple concurrent users.

## Run tests

In a second terminal:

```bash
npm test
```

Check JavaScript syntax:

```bash
npm run check
```

## API overview

All endpoints return JSON. The browser interface uses these endpoints automatically.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Server health |
| GET | `/api/state` | Current prototype state |
| POST | `/api/players` | Create a player |
| POST | `/api/businesses` | Create a business |
| GET | `/api/loads` | List available freight loads |
| POST | `/api/loads/:id/accept` | Accept a freight load |
| POST | `/api/loads/:id/complete` | Complete an accepted delivery |
| POST | `/api/tire-jobs` | Create a tire service job |
| POST | `/api/tire-jobs/:id/step` | Complete the next tire-service step |
| POST | `/api/products` | Add clothing product inventory |
| POST | `/api/products/:id/sell` | Sell product units |

### Example: create a player

```bash
curl -X POST http://localhost:3000/api/players \
  -H "Content-Type: application/json" \
  -d '{"displayName":"RoadKing"}'
```

### Example: create a trucking business

Use the `id` returned when creating your player:

```bash
curl -X POST http://localhost:3000/api/businesses \
  -H "Content-Type: application/json" \
  -d '{"ownerId":"PLAYER_ID","name":"RoadKing Logistics","type":"trucking","city":"Dallas, TX"}'
```

Supported business types currently include `trucking`, `tire_shop`, and `clothing_brand`.

## Important game economy notes

- Completing a task is what earns the associated work payment.
- Business ownership alone does not create unlimited money.
- Freight loads are sample game data, not real-world freight listings.
- Product sales are simulated; no real payments or shipments occur.
- The current prototype has no authentication, anti-cheat, secure multiplayer authority, or real-money transactions. Do not expose it publicly as-is.

## GitHub upload

See [GITHUB_SETUP.md](GITHUB_SETUP.md) for step-by-step instructions to create a GitHub repository and upload this project.

## Planned development

1. Authentication, player identity, and secure database.
2. Server-authoritative multiplayer sessions and anti-cheat protections.
3. More hands-on career loops: tax preparation, mechanic work, restaurants, construction, retail, real estate, and more.
4. 3D client in Unreal Engine with character movement, vehicles, shops, and city environments.
5. Global map and region-based world simulation.
6. Hosting, monitoring, backups, and platform-specific builds.


## World population and social play

- The global counter shows **Players joined** (all player profiles ever created on this game server) and **Online now** (players sending a heartbeat within the last 45 seconds).
- Players can search for another player by exact display name and send friend requests.
- Players can accept or decline friend requests.
- Business owners can invite accepted friends to become co-owners. Invitees must accept before they are added to the business ownership list.
- Co-owners can perform supported business activities for their jointly owned business.
- The current browser remembers the local player ID on that device so the prototype can reload the same profile.

## Important multiplayer limitation

These social features are a **single-server prototype**, not a production-ready global multiplayer service. The online count is held in server memory and resets when the server restarts; the all-time joined count is stored in the local JSON save. The current project has no account authentication, verified identity, moderation, rate limiting, secure authorization, database transactions, or horizontally scaled presence service. Do not expose it publicly as a real multiplayer game until those systems are added. For production, use authenticated accounts, a transactional database, a shared presence store (such as Redis), and server-side authorization for every player/business action.
