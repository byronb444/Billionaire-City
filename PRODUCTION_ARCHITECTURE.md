# Production Architecture — From GitHub Prototype to Global Game

## Prototype today

The GitHub Pages project is a static browser client using Three.js, Leaflet, OpenStreetMap tiles, Nominatim place lookup and OSRM road routing. It stores progress in local storage. It is appropriate for testing UI, gameplay loops and the learning concept; it is not an authoritative online game server.

## Recommended full-production stack

- **Game client:** Unreal Engine 5 for the realistic AAA/4K target, native PC and mobile builds, scalable rendering, physics, animation and streaming. A Three.js web client can remain a lightweight companion/prototype.
- **Geospatial pipeline:** OpenStreetMap-derived road/building data and properly licensed terrain/building datasets; transform and validate data offline; stream world cells/regions. Maintain attribution and provider-specific compliance.
- **Identity:** managed authentication with secure account recovery, device/session management and optional parental/safety controls where appropriate.
- **Game API:** server-authoritative service for player state, money, purchases, inventory, businesses, property, contracts and progression.
- **Database:** PostgreSQL for durable records; Redis or equivalent for ephemeral presence, matchmaking and hot state; object storage/CDN for assets.
- **Realtime:** WebSockets or a managed realtime service for nearby players, friends, parties and live events; region/instance servers for simulation.
- **Operations:** anti-cheat validation, rate limits, audit trails, backups, telemetry, moderation, reporting, abuse response and disaster recovery.

## Essential authoritative entities

Players, sessions, profiles, wallet accounts, ledger transactions, assets, asset ownership, businesses, business members/shares, payroll, inventory, loans, repayment schedules, properties, vehicles, friends, blocks, reports, world regions and events. Every money/ownership mutation must be transactional and validated by the server.

## Multiplayer transaction rules

- Never accept a client-provided cash balance, asset ownership, price or reward as authoritative.
- Use idempotency keys and database transactions for purchases, transfers and payouts.
- Store a double-entry or append-only financial ledger; calculate balances from validated entries or maintain balances transactionally with reconciliation.
- Co-owner changes require consent from affected parties and server-side permission checks.
- Population count is the number of valid active authenticated sessions under a documented heartbeat/expiry policy.
- Protect chat/social features with privacy settings, age-appropriate design, blocking, reporting and moderation workflows.

## Global-scale reality

GitHub Pages can host this static front-end at no charge within GitHub's published limits. It cannot host a secure authoritative multiplayer backend. Real-time multiplayer, large-scale geospatial services, storage, moderation and traffic may incur ongoing costs. Start with a small regional test, measure cost per concurrent user, then expand. Do not promise a permanently free global multiplayer service.

## Visual target and device performance

Ultra-HD/4K is a target for capable PCs/consoles, not a guarantee on every phone. Use scalable resolution, dynamic resolution, level of detail, instancing, occlusion, texture budgets, streaming, adaptive crowd/traffic density and device quality presets. Prioritize stable frame time and battery/thermal limits on mobile.

## Map and Street View licensing

Do not scrape or bulk-download Google Street View imagery. Use Google Maps Platform only in permitted interactive contexts and follow attribution, caching and display restrictions. For standalone game geometry and textures, use original or appropriately licensed sources; preserve OpenStreetMap attribution and ODbL obligations where applicable.
