# StayYaar web

Next.js App Router website, written in JavaScript. Run workspace commands from the repository root so the shared domain and HTTP client packages resolve consistently.

```bash
npm ci
npm run db:seed
npm run dev
```

Open http://localhost:3000. The website proxies `/api` to the Express service at `API_ORIGIN` (default http://127.0.0.1:4000). Set that value before a production build.

The root [README](../README.md), [architecture](../docs/ARCHITECTURE.md), and [development guide](../docs/DEVELOPMENT.md) describe the full application and release boundaries.
