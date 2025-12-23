# Skincare Decision Engine (SDE) – Cloudflare Worker (GitHub-ready)

This repository is a **deployable Cloudflare Workers API** wrapper around the SDE dataset package.

It provides endpoints for:
- **Health**: `GET /health`
- **Dataset list**: `GET /v1/datasets`
- **Compliance analyze**: `POST /v1/compliance/analyze` (regex-based)
- **Compliance rewrite**: `POST /v1/compliance/rewrite` (phrase mapping)
- **Condition → appearance translation**: `POST /v1/translate`

> This is a minimal, working execution layer intended to be extended into the full routine builder / peel gating engine.

---

## 1) What you need before deploy

- A Cloudflare account
- Cloudflare **Workers** enabled
- Cloudflare **D1** enabled
- Node.js 20+

---

## 2) First-time setup (local)

### A) Install deps

```bash
npm ci
```

### B) Create a D1 database (one-time)

```bash
npm run db:create
```

Cloudflare will output a **database_id**.

**Put that value into `wrangler.toml`** under `database_id`.

### C) Run migrations

Local (recommended for testing):

```bash
npm run db:migrate:local
```

Remote (your real Cloudflare D1):

```bash
npm run db:migrate:remote
```

### D) Seed the database

Local seed:

```bash
npm run seed:local
```

Remote seed:

```bash
npm run seed:remote
```

---

## 3) Run locally

```bash
npm run dev
```

---

## 4) Deploy

Manual deploy:

```bash
npm run deploy
```

### GitHub Actions deploy

This repo includes `.github/workflows/deploy.yml`.

To enable CI deploy:
1. Create a Cloudflare API token with **Workers:Edit** permissions.
2. Add it to your GitHub repo secrets as `CLOUDFLARE_API_TOKEN`.
3. Push to `main`.

---

## 5) API examples

### Compliance analyze

```bash
curl -sS \
  -H "Content-Type: application/json" \
  -d '{"text":"This peel treats acne and prevents wrinkles."}' \
  http://127.0.0.1:8787/v1/compliance/analyze
```

### Compliance rewrite

```bash
curl -sS \
  -H "Content-Type: application/json" \
  -d '{"text":"This peel treats acne and prevents wrinkles."}' \
  http://127.0.0.1:8787/v1/compliance/rewrite
```

### Condition translation

```bash
curl -sS \
  -H "Content-Type: application/json" \
  -d '{"condition":"melasma"}' \
  http://127.0.0.1:8787/v1/translate
```

---

## Data sources

- The IP/data package is stored under `seed/ip_package/`.
- Additional compliance datasets are under `seed/extra/`.
- Non-code reference materials are in `docs/`.

