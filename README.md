# Billionaire City

Open-world 3D business simulator in the browser (Three.js, no build step).

**Learn economics by playing.** Start with $45,000 and a used 2014 Corolla. Study real business concepts at the Academy, buy and run businesses that teach different models (cafe, service, membership, logistics, hospitality…), invest in real estate, customize cars, and grow your net worth toward $1 billion.

## What you learn
- Cash flow, P&L, unit economics, pricing, marketing (CAC / LTV)
- Hiring, operations, inventory, taxes, competition, risk
- How different business models actually make (or lose) money
- Real estate: NOI, cap rates, upgrades that raise value

Each business includes a short lesson tip. Academy courses include full lessons + quizzes.

## Run locally
    python3 -m http.server 8000
Open http://localhost:8000. Push to a GitHub repo and enable Pages (root) to host it.

## Controls
WASD/arrows move or drive · Shift run · Space jump/handbrake · E interact · H horn · Tab/M phone · drag to look · wheel zoom. Touch: joystick + buttons.

## Saves
Settings → copy the save code; paste it on the title screen to continue.

Vehicle prices are simulated in-game values.

## Credits
- Car models: "Realistic Cars" by vinish.dev, https://vinish.dev/free-3d-models/realistic-cars (CC BY 4.0), simplified and compressed. Ferrari 458 from the three.js examples. See assets/cars/LICENSE.md.
- People: Microsoft Rocketbox Avatar Library, https://github.com/microsoft/Microsoft-Rocketbox (MIT), including the recolored Sports_Male_04 (maroon tee and camo shorts). See assets/people/LICENSE.md.
- Ground and material scans / HDR skies: Poly Haven, https://polyhaven.com (CC0).
