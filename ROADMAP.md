# BILLIONAIRE CITY — Product & Engineering Roadmap

This roadmap separates working prototype systems from future systems so the game can grow without pretending that a static website already has a shared online world.

## Current build: Phase 2 — Geographic travel foundation

Implemented in this repository:
- Third-person 3D city prototype with desktop keyboard and mobile joystick controls.
- Local player profile, cash, XP, property/vehicle marketplace, and local save.
- OpenStreetMap map tiles with attribution.
- Place/address lookup through Nominatim.
- Driving route line, road mileage, and route-duration estimate through OSRM.
- Optional device geolocation as a trip origin (only after the player taps the location button and grants permission).
- Fuel-cost estimate, travel completion, current in-game location, XP reward, and local journey history.

## Phase 3 — Connected regional world

1. **World geography layer**
   - Convert map coordinates into a consistent world-coordinate system.
   - Load city districts and road corridors in streaming chunks around the player.
   - Build collision, sidewalks, intersections, parking, and building footprints from appropriately licensed geographic data.
   - Keep a clear separation between map coordinates, rendered game coordinates, and route-provider coordinates.

2. **Driving simulation**
   - Connect owned vehicles to route destinations.
   - Add vehicle classes, fuel tanks, refueling stations, wear, repairs, insurance, registration, parking, and traffic rules.
   - Add route alternatives, closures, toll estimates, and live traffic only after selecting a provider that supports those services and its license/usage terms.
   - Support walking and cycling routing; add transit, marine, and flight routing with separate providers and mode-appropriate rules.

3. **Life simulation**
   - Needs and wellbeing: energy, hunger, hygiene, health, stress, and sleep.
   - Daily calendar, day/night, weather, seasons, and events.
   - Housing interiors, furniture, storage, utilities, rent/mortgage, and property upkeep.
   - Careers with skill progression, interviews, schedules, promotions, and realistic task loops.
   - Shopping, restaurants, schools, clinics, recreation, and public services.

4. **Economy and ownership**
   - Bank accounts, credit, loans, interest, taxes, recurring expenses, and audited transaction history.
   - Property listings, zoning, land development, construction timelines, rental tenants, and maintenance.
   - Businesses with inventory, suppliers, payroll, employee scheduling, customer demand, marketing, and operating costs.
   - Vehicle/boat/aircraft ownership with storage, maintenance, and access rules.
   - Player-created companies and contracts with transparent ownership shares and dispute resolution.

5. **Living city simulation**
   - Pedestrian and vehicle AI with schedules and destination logic.
   - Emergency services, incidents, dispatch, roadworks, public events, and neighborhood reputation.
   - NPC relationships, friendships, family systems, social activities, and community organizations.
   - Dynamic demand and prices influenced by neighborhood, time, weather, and events.

## Phase 4 — Persistent multiplayer

A shared world requires a real backend; GitHub Pages can host the front-end but cannot securely provide authoritative player accounts, shared money, or simultaneous world state.

Recommended architecture:
- **Client:** Three.js/WebGL front end, mobile-first controls, map and route adapters.
- **Authentication:** managed identity provider with secure sessions and account recovery.
- **Game API:** server-authoritative actions for money, purchases, ownership, inventory, jobs, and player state.
- **Database:** relational records for players, assets, businesses, ownership shares, transactions, and world events.
- **Realtime:** WebSocket or managed realtime channels for nearby players, friends, chat, and shared activities.
- **World services:** region/instance servers, interest management, anti-cheat validation, rate limits, moderation, backups, and observability.

Core multiplayer features:
- Global active-player count based on authenticated sessions, not a client-side counter.
- Friends, parties, player profiles, messaging, and privacy/block controls.
- Co-owned businesses with defined shares, permissions, payroll, and transaction logs.
- Player-to-player sales, leases, contracts, and secure escrow-like transaction handling.
- Persistent events and economy updates so the world continues consistently between sessions.

## Technical and product guardrails

- Never trust client-side cash, prices, inventory, or ownership in multiplayer; validate every transaction on the server.
- Use real-world map data under its provider's terms and preserve required attribution.
- Public demo geocoding/routing services are prototype dependencies, not production infrastructure. Before launch, select providers, caching, quotas, and a privacy policy appropriate to expected traffic.
- Do not send a player's precise location to a server unless the player explicitly chooses a location-based feature and the product explains why it is needed.
- Use fictional in-game purchase prices unless the game is intentionally integrating real listings; do not imply that a game asset is an actual property, vehicle, or investment listing.
- Prioritize performance on mid-range phones: level of detail, instanced props, occlusion, chunk streaming, texture budgets, and scalable crowd density.
