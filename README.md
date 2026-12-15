# ProSmart Smart Home Drawing Analyzer

Migrated off Google AI Studio (project `e7f9a27a-3368-4e04-9b12-657355e7eed9`).

## Shape
- **Frontend**: React 19 + Vite + Tailwind, built to `dist/` and served as Worker static assets.
- **API**: `POST /api/analyze-drawing` handled by `worker/index.ts` -> `worker/analyzeDrawing.ts`,
  which calls Gemini over REST (`worker/gemini.ts`). The key is the Worker secret `GEMINI_API_KEY`
  and never enters the browser bundle.
- `server.ts` is the original AI Studio Express server, kept only for local development
  (`npm run dev` with `GEMINI_API_KEY` in `.env`).

## Commands
```
npm install --legacy-peer-deps
npm run build      # -> dist/
npx tsc --noEmit   # type check
npm run dev        # local dev via the old Express server
```

## Deploy (Cloudflare Worker)
The Worker name must stay `prosmart-switches-analyzer` to match `wrangler.jsonc`.

1. Cloudflare dashboard -> Workers & Pages -> Create -> Connect to Git -> this repo.
2. Build command `npm run build`, deploy command `npx wrangler deploy`, Node 22.
3. Add the secret `GEMINI_API_KEY` (Workers -> Settings -> Variables and Secrets).

## Verified
- `npm run build` succeeds (dist ~1.9 MB).
- `npx tsc --noEmit` clean.
- Worker routing tested locally: asset passthrough, 405 on GET /api, 400 without an image,
  503 with a clear message when the secret is missing.
- `npx wrangler deploy --dry-run`: bundles clean (34.7 KiB, 9.6 KiB gzip), sees the ASSETS binding
  and the 7 built asset files.
- Not yet verified: a real Gemini analysis through the Worker (needs the key), and the live deploy.
