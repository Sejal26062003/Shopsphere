# Deploying ShopSphere

## What runs where

```
Internet ──HTTPS──► reverse proxy / Cloudflare (TLS)
                         │
                         ▼
                  web  (nginx, port 80)        ← only public container
                   ├─ /            React app (static, cached)
                   └─ /api/*  ──►  backend (Spring Boot, 8080)  ── private
                                        │
                                        ▼
                                   db (PostgreSQL 17)            ── private
```

Everything is on one address, so there is no CORS to configure and the
Content-Security-Policy can be strict. Product photos are served by
Cloudinary's CDN.

## 1. Requirements

- A Linux server (2 vCPU / 4 GB RAM is plenty to start) with
  [Docker](https://docs.docker.com/engine/install/) and Docker Compose.
- A domain name pointing at the server.

## 2. First deploy

```bash
# on the server, in the project_ecommerce folder
cp .env.example .env
nano .env               # fill in every value (see the comments)
docker compose up -d --build
docker compose ps       # all three should become "healthy"
```

The first person to **register** becomes the SUPER_ADMIN. Register your
own account straight away.

## 3. HTTPS (required)

The shop sends login tokens, so it must only be served over HTTPS.
Easiest options:

- **Cloudflare**: point the domain at the server, set SSL mode to *Full*,
  and turn on "Always use HTTPS".
- **Caddy** in front (automatic Let's Encrypt certificates):
  ```
  shop.example.com {
      reverse_proxy localhost:80
  }
  ```
  Then set `WEB_PORT=8081` in `.env` and proxy to `localhost:8081` instead.

Set `PUBLIC_URL` in `.env` to the final `https://` address.

## 4. Updating

```bash
git pull
docker compose up -d --build     # graceful shutdown: in-flight requests finish
```

## 5. Backups

```bash
# daily backup (add to cron)
docker compose exec -T db pg_dump -U shopsphere ecommerce | gzip > backup-$(date +%F).sql.gz

# restore
gunzip -c backup-2026-12-05.sql.gz | docker compose exec -T db psql -U shopsphere ecommerce
```

Move existing local data to the server the same way: `pg_dump` your
local `ecommerce` database and restore it into the container.

## 6. Online payments (Razorpay)

Money from customers goes **Razorpay → your bank account** automatically
(settlement, usually T+2 working days). Refunds go back to the customer's
UPI / card automatically when a paid order is cancelled.

1. Sign up at **razorpay.com** → you start in **Test mode** (free, no KYC).
2. **Account & Settings → API Keys → Generate Test Key** → put the Key ID and
   Key Secret in `.env` as `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`.
3. **Account & Settings → Webhooks → Add New Webhook**
   - URL: `https://your-domain/api/payments/webhook`
   - Secret: a long random string → also put it in `.env` as `RAZORPAY_WEBHOOK_SECRET`
   - Events: `payment.captured`, `payment.failed`, `refund.processed`
4. Restart: `docker compose up -d`. The backend log says
   `[PAYMENTS] Razorpay ready in TEST mode`.
5. Test: pay with UPI ID `success@razorpay` (success) or `failure@razorpay` (failure).
6. **Going live**: complete KYC in the dashboard (PAN, business details,
   **your bank account** for settlements), then generate **Live** keys and
   a live webhook, and replace the test values in `.env`.

## 7. Health and logs

- Health check: `https://your-domain/api/actuator/health` → `{"status":"UP"}`
- Logs: `docker compose logs -f backend` (or `web`, `db`)

## 7. Security checklist before going live

- [ ] `.env` filled in, **never committed** (it is in `.gitignore`)
- [ ] `JWT_SECRET` is 48+ random characters and different from your laptop's
- [ ] Strong `DB_PASSWORD`; database port is not published (it isn't by default)
- [ ] HTTPS is on and `PUBLIC_URL` uses `https://`
- [ ] `EXPOSE_DEV_OTP` is **not** set (the prod profile forces it off)
- [ ] Gmail uses an *App Password*
- [ ] You registered the first account yourself (it becomes SUPER_ADMIN)
- [ ] Rotate any key that was ever stored in `.idea/workspace.xml` or shared

## 8. What is already built for heavy traffic

| Layer | What it does |
|---|---|
| Browser | Code splitting: shoppers never download admin/chart code; QR library loads only for UPI; lazy images with `decoding=async` |
| nginx | gzip; JS/CSS cached for a year (hashed file names); per-IP rate limits (API 20 req/s, sign-in 5 req/min); security headers + CSP |
| HTTP cache | Public catalogue responses cacheable for 30 s (`stale-while-revalidate`), so CDNs/browsers absorb repeat views |
| App cache | Caffeine in-memory cache for product pages, product details, search, categories (60 s / 10 min) and the dashboard (2 min); cleared on every change |
| Java | Virtual threads (Java 21), gzip responses, graceful shutdown, container-aware memory |
| Database | Connection pool (20), indexes on every lookup column, all lists paginated/capped, aggregations done in SQL, no DB connection held while writing JSON |
| Correctness under load | Stock is taken with one atomic SQL statement, so two buyers can't both get the last item |

## 9. Scaling further (when you need it)

1. **More backend instances**: run `docker compose up -d --scale backend=3`
   (nginx balances across them). Before doing this, move two things that
   currently live in each instance's memory into **Redis**:
   - the login/OTP **rate limiter** (`RateLimitFilter`), and
   - the **Caffeine caches** (or keep them: they are short-lived and
     cleared per instance, so data is at most 60 s stale).
2. **Managed PostgreSQL** (AWS RDS, Neon, Supabase…) with automatic
   backups, and a read replica for the dashboard.
3. **CDN** (Cloudflare) in front of everything: it caches `/assets`,
   `/images` and the 30-second catalogue responses at the edge.
4. **Schema migrations**: replace `ddl-auto=update` with Flyway, then set
   `DDL_AUTO=validate`.
5. **Search**: for thousands of products, add a PostgreSQL `pg_trgm`
   index on `products.name` (or a search engine) so `%keyword%` stays fast.
6. **Load test** before a big launch, e.g. with [k6](https://k6.io):
   ```js
   import http from "k6/http";
   export const options = { vus: 200, duration: "2m" };
   export default () => http.get("https://shop.example.com/api/products?page=0&size=8");
   ```
