# Powerball Oracle

A React + Vite Powerball simulator that combines historical draw data, a
Matter.js physics visualization, and several educational number generators for
the current Powerball matrix:

> 5 white balls from 1-69 plus 1 red Powerball from 1-26.

This project is for education, analysis, and entertainment only. It cannot
predict or guarantee lottery results.

## What It Does

- Runs a physics-style Powerball draw animation with Matter.js.
- Generates numbers with Random, Weighted, Quantum, and Super Draw modes.
- Parses historical Powerball data from `powerball-app/public/data.csv`.
- Shows hot/cold number analytics and historical frequency scores.
- Saves local predictions in browser storage.
- Optionally logs generated draws to PostgreSQL through an Express backend.
- Includes an RNG Lab that demonstrates why deterministic timestamp-seeded
  generators are crackable.

## Project Layout

```text
powerball-app/
  src/              React app, pages, components, utilities, worker code
  public/data.csv   Historical Powerball draw data
  server/           Optional Express + PostgreSQL generated-draw log
  start.sh          Convenience launcher for frontend and optional backend
```

## Quick Start

```bash
cd powerball-app
./start.sh
```

The script installs dependencies if needed, starts the Vite frontend, and starts
the backend too when `server/.env` exists.

Frontend-only mode:

```bash
cd powerball-app
./start.sh --no-server
```

Production build and preview:

```bash
cd powerball-app
./start.sh --build
```

## Backend Setup

Most simulator features work without the backend. The backend is needed for
the All Draws page and Super Draw self-weighting.

```bash
cd powerball-app/server
cp .env.example .env
# Edit DATABASE_URL if needed.
npm install
npm run dev
```

The default backend URL is `http://localhost:3001`. Vite proxies `/api` to that
server in both dev and preview.

## Manual Development

```bash
cd powerball-app
npm install
npm run dev
```

Useful checks:

```bash
cd powerball-app
npm run lint
npm run build
```

## Tech Stack

- React 19, React Router, Vite
- Matter.js for the draw animation
- Recharts for analytics charts
- Papa Parse for CSV parsing
- Express and PostgreSQL for optional generated-draw persistence

## Notes

- `data/` and the optional backend database are local development concerns.
- The app intentionally labels its scores as historical/frequency-based; they
  are not jackpot odds.
- RNG Lab is a deterministic PRNG lesson, not a real-world lottery attack.
