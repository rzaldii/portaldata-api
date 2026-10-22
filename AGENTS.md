# AGENTS.md

- Repo: portaldata-api (Backend for Frontend / BFF for PortalData Kabupaten Malang)
- Tech Stack: Node.js 20.x, Express 4.19, TypeScript 5.5, Zod, Node-Cache, PostgreSQL (`pg`)

## Commands
- Dev server: `npm run dev` (nodemon + ts-node)
- Build: `npm run build` (tsc to `dist/`)
- Start production: `npm start` (node dist/server.js)
- Lint: `npm run lint`
- Seed dataset cache: `npm run seed-cache`
- Verify search & pagination test suite: `npm run test:search`

## Architecture & Quirks
- **BFF Pattern**: Proxies upstream API Kamasuta (`https://kamasuta.malangkab.go.id/api`) with auto bearer token auth and 401 transparent retry (`src/modules/auth/`, `src/modules/kamasuta/`).
- **Two-Tier Caching for Datasets**: 18,348 upstream datasets (~4.71 MB JSON) are cached in `data/datasets-cache.json` and preloaded into RAM (`NodeCache`) on startup (< 10 ms). Run `npm run seed-cache` to refresh snapshot.
- **In-Memory Search**: Upstream Kamasuta API lacks server-side search; backend filters all 18,348 records in-memory (`src/modules/dataset/dataset.service.ts`).
- **PostgreSQL**: Used for UMKM catalog and dashboard modules (`src/modules/dashboard/umkm/`).
- **Vercel Serverless**: Configured via `vercel.json` and `api/index.ts`. Ephemeral cache behavior on Vercel falls back to disk snapshot.
