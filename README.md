# BILLIONAIRE CITY — Open World Simulator (Phase 2)

A mobile-friendly, browser-playable 3D city-life sandbox. Phase 2 adds real-world map tiles, address/place search, road-network route geometry, road distance and estimated driving time, fuel-cost estimates, opt-in device location, and a saved journey log.

## Play locally

1. Extract the ZIP.
2. Serve the folder from a local web server (recommended) or open `index.html` in a modern browser.
3. Keep an internet connection available: Three.js, Leaflet, map tiles, geocoding, and routing are loaded from public services.
4. Enter a player name and start exploring.

## Controls

- Desktop: `W A S D` or arrow keys to walk; `E` to interact.
- Mobile: use the on-screen joystick.
- Garage: purchase a car, open My Garage, spawn it, then tap DRIVE / EXIT.
- Marketplace: purchase homes, land, commercial properties, businesses, cars, boats, and aircraft.
- Jobs: complete city shifts to earn cash.
- Real-world map: tap the map icon, select an origin and destination or search a place/address, then calculate a road route. You can optionally use your device location as the trip origin after granting browser permission.
- Travel: complete a calculated trip to update your saved in-game location, deduct the estimated fuel expense, award experience, and add the journey to your travel history.

## Real-world map and route data

- Map tiles and geographic data: OpenStreetMap contributors.
- Place search: Nominatim public search endpoint.
- Driving route geometry, road distance, and base route duration: OSRM public demo endpoint.
- Route durations are routing estimates, not live traffic predictions. Fuel costs use a fictional in-game price and estimated MPG, not current pump prices.
- The public OSM/Nominatim/OSRM endpoints have usage policies and rate limits. They are suitable for a low-volume prototype, not a commercial launch or heavy multiplayer traffic. A production release should use a properly hosted/licensed provider, caching, attribution, and compliant request handling.
- The current real-world route planner supports driving. Walking, cycling, public transit, marine navigation, and flight routing are future integrations.

## Publish with GitHub Pages

1. Create a GitHub repository.
2. Upload the contents of this folder (make `index.html` the repository root file).
3. Open **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, then Save.
5. Open the Pages URL GitHub provides.

No paid hosting is required for this static single-player prototype. External map/routing services still require internet access and may impose fair-use limits.

## Important scope notes

- Player progress, current in-game location, and trip history are saved in browser local storage on that device/browser.
- This is a playable prototype, not a production-scale GTA competitor. Character and city visuals are procedurally generated 3D geometry; the supplied city photograph is used on the title screen.
- Marketplace prices and passive income are fictional game-economy values, not real-world offers or financial estimates.
- The road map is geographically real, but it is not yet a seamless, full-scale 3D recreation of every mapped street. The 3D city remains a separate compact game environment.
- Live population counts, friends, shared/co-owned businesses, cloud saves, chat, and persistent multiplayer require a backend, authentication, database, and real-time networking. A static GitHub Pages site cannot securely provide those services by itself.
- Boats and aircraft are purchasable collection assets in this preview; navigable water/flight systems and full interiors are future development tasks.
