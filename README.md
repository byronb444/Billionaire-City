# BILLIONAIRE CITY — Global Open-World Life Simulator (Phase 3 prototype)

A mobile- and desktop-friendly browser prototype that builds on Phase 2. It combines a compact 3D city sandbox with a global place finder, real-world road-route planning, local life simulation, careers, business ownership, banking/credit education, social/partnership drafts, and a learning academy.

> **Honest scope:** this is a playable local prototype, not a finished AAA game or live global multiplayer service. GitHub Pages hosts static files only. The prototype saves to the current browser/device. It does not create real online accounts, connect players, share money, or report a verified global population.

## Run it

1. Download and extract this ZIP.
2. Upload the **contents** of the `billionaire-city` folder to the root of a GitHub repository (so `index.html` is at the repository root).
3. In GitHub, open **Settings → Pages**.
4. Select **Deploy from a branch**, choose `main` and `/(root)`, then save.
5. Open the GitHub Pages URL. You can also run it locally with a static web server.

Internet access is required for the Three.js module, Leaflet map, OpenStreetMap tiles, place search, and routing. No paid hosting is required for this single-player static prototype.

## Current playable systems

- **3D city sandbox:** third-person avatar, desktop WASD/arrow controls, mobile joystick, interact key, vehicles and follow camera.
- **Global location and travel:** search for a city, country, address or landmark; set the player's world location; display OpenStreetMap geography; calculate a driving route, distance, estimated duration and illustrative fuel cost; keep a local trip log.
- **Marketplace and ownership:** homes, land, commercial property, businesses, cars, boats and aircraft as fictional in-game assets.
- **Jobs and progression:** complete job-board shifts to earn game cash and XP.
- **Life and wellbeing:** energy, hunger, hygiene, stress, sleep, meals and recreation.
- **Business center:** launch a sample restaurant, barbershop, trucking, clothing, construction, technology or real-estate company; simulate daily revenue/costs; record owner distributions; create local co-founder share drafts.
- **Bank and credit:** simulated checking/savings transfers, a simplified credit score, loan proceeds and repayments. No real credit pull or bank connection.
- **Social / partnership drafts:** local display-name contacts and ownership-share proposals. These are not online friend requests or legally binding contracts.
- **Billionaire Academy:** lessons covering budgeting, credit, compound interest, business cash flow, real estate, trucking economics, hiring and bookkeeping.
- **Local persistence:** browser local storage saves the current profile and progress on that device/browser.

## Controls

- Desktop: `W A S D` or arrow keys to move; `E` to interact.
- Mobile: on-screen joystick.
- Marketplace: buy assets with game cash.
- Garage: purchase a car, open My Garage, spawn it, then use DRIVE / EXIT.
- Global map: search any supported place, set the player's current location, or plan a road trip.

## Map data, licensing and service limits

- Map tiles and geographic data: OpenStreetMap contributors; attribution is displayed in the map.
- Place lookup: public Nominatim endpoint.
- Road route geometry: public OSRM demo endpoint.
- These public endpoints are for low-volume prototyping and have usage policies and rate limits. They are not a production-scale service or guaranteed SLA. Before public launch, select a compliant provider or self-host, implement caching/quotas, and review each provider's terms.
- This project does **not** scrape Google Street View or repurpose Google imagery. Google Maps/Street View may only be embedded/used within the applicable Google API terms and attribution requirements. For independent game assets, use OpenStreetMap-compatible data and properly licensed/original 3D assets.
- Routes are driving estimates, not live traffic. Fuel prices and MPG are fictional game assumptions.

## Save and privacy

Progress is stored in local storage. It does not automatically sync between devices. Device location is used only after the player taps the location button and grants browser permission. The city search sends the entered search text to the configured geocoding provider. Do not enter sensitive personal information.

## What is not live yet

- Persistent multiplayer, global active-player count, authentication, friends and messaging.
- Cross-device cloud saves and authoritative player inventories/currency.
- Real co-owned companies, player marketplace, shared property, live contracts or escrow.
- NPC crowd simulation at scale, real traffic, complete enterable interiors, full global 3D city streaming, and production vehicle/flight/marine simulation.
- Online dating, marriage, family and parenting. The design specification keeps romance strictly between consenting adults; family/child systems are optional, and children are never romantic participants.

See `docs/GAME_SYSTEMS.md`, `docs/PRODUCTION_ARCHITECTURE.md`, `backend/schema.sql`, and `ROADMAP.md` for the complete feature specification and production path.
