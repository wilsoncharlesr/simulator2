# Powerball Probability Simulator & Oracle

A visually rich **Powerball** draw simulator that combines a real-time 2D
physics engine with several probability-driven number generators. It is the
Powerball counterpart of the Mega Millions simulator in
[`../../simulator`](../../simulator), rebuilt for the current Powerball matrix:

> **5 white balls drawn from 1–69 + 1 red Powerball drawn from 1–26.**

The app is for educational, analytical, and entertainment purposes only. No
system can predict or guarantee winning lottery numbers. Please play responsibly.

---

## Features

- **2D Physics Simulator** — a spinning drum (built with `matter.js`) holds 69
  white balls and 26 red Powerballs, mixes them, and dispenses six down an exit
  tube. The displayed numbers are driven by the selected generator.
- **Four draw generators**
  - **Random** — uniform pick over the matrix.
  - **Weighted** — pick weighted by historical draw frequency.
  - **Quantum** — a Born-rule "wave function" distribution that drifts with the
    system clock (`src/utils/quantumRng.js`).
  - **Super** — geometric blend of historical-weighted, quantum, and the app's
    own accumulated Super-Draw history.
- **Historical analytics** — hot/cold white balls and Powerballs, per-number
  frequencies, and `recharts` bar charts.
- **Predictions** — Quick Pick and weighted predictions with an empirical
  probability score, saveable to local storage.
- **All Draws** — every generated set is logged to PostgreSQL and is searchable
  by type, date range, and contained number, each scored 0–100 against history.
- **Saved Predictions** — match your saved picks against every historical draw.
- **Dark / Light theme.**

## Tech stack

- **React 19 + Vite**, **React Router**
- **Matter.js** for the physics drum
- **Recharts** for charts, **Papaparse** for CSV parsing
- **Express + PostgreSQL** backend for the generated-draws log

## Data

`public/data.csv` is the New York State Gaming Commission Powerball results feed
(`Draw Date, Winning Numbers, Multiplier, double_play_winning_numbers`). The
parser keeps only draws that fall within the **current** 1–69 / 1–26 matrix —
pre-October-2015 draws used a different matrix and are filtered out.

## Quick start

```bash
./start.sh              # installs deps if needed, then launches the app
                        # (and the backend too, if server/.env exists)
./start.sh --no-server  # frontend only
./start.sh --build      # production build, then preview the built app
                        # (also starts the backend when server/.env exists)
./start.sh --help
```

Ctrl+C shuts everything down cleanly. Then open the printed local URL
(default http://localhost:5173).

## Running the web app manually

```bash
npm install
npm run dev
```

Then open the printed local URL (default http://localhost:5173).

## Running the backend (optional — needed for the "All Draws" page)

The simulator, predictions, charts, and history all work without the backend.
The **All Draws** page and the Super-Draw self-weighting need the Express +
PostgreSQL server:

```bash
cd server
cp .env.example .env          # point DATABASE_URL at your Postgres
npm install
npm run dev                    # listens on :3001, proxied via Vite /api
```

Vite proxies `/api` → `http://localhost:3001` in both dev and preview
(see `vite.config.js`). For the full-stack built preview, use `./start.sh --build`
with `server/.env` configured.
