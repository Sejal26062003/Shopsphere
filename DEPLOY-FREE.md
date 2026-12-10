# Deploy ShopSphere for free (GitHub + Neon + Render + Vercel)

```
Customer ──► Vercel  (website: https://shopsphere-xxx.vercel.app)
                │  calls the API
                ▼
             Render  (backend: https://shopsphere-api.onrender.com)
                │
                ▼
             Neon    (PostgreSQL database)
   Photos: Cloudinary · Payments: Razorpay
```

Time needed: about **2–3 hours** the first time. No domain to buy: you get
free `*.vercel.app` and `*.onrender.com` addresses (with HTTPS).

> **Free-plan limit:** Render's free backend **sleeps after ~15 minutes
> without visitors**; the next visitor waits ~1 minute while it wakes up.
> Fine for testing and Razorpay's review. Before real customers pay, switch
> the Render service to a paid instance (check Render's pricing page).

---

## Step 1: Put the code on GitHub (private)

1. Create a free account at **github.com**.
2. Top right **+ → New repository** → name `shopsphere` → **Private** →
   don't add a README → **Create repository**. Copy its address
   (e.g. `https://github.com/<you>/shopsphere.git`).
3. Tell Claude the address: it will create the first commit (checking that no
   `.env`, `.idea`, `node_modules`, `target`, `dist` or `.zip` is included) and
   push. Sign in to GitHub in the browser window that opens.

## Step 2: Database on Neon (10 min)

1. Sign up at **neon.tech** (GitHub login is fine).
2. **Create project** → name `shopsphere` → Postgres 17 → region closest to
   India (e.g. *AWS Asia Pacific (Singapore)*).
3. On the project dashboard click **Connect**. Note the **host**
   (`ep-....aws.neon.tech`), **database** (`neondb`), **user** and **password**.
4. Your backend setting `DB_URL` will be:
   ```
   jdbc:postgresql://<host>/<database>?sslmode=require
   ```

**Copy your existing products, users and orders** (optional; otherwise
start empty and register first so you become the SUPER_ADMIN):

```powershell
# 1. Back up the local database (asks for your local postgres password)
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -U postgres -d ecommerce --no-owner --no-privileges -f "$env:USERPROFILE\Desktop\shopsphere.sql"

# 2. Load it into Neon (paste the connection string Neon shows under "Connect > psql")
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" "postgresql://<user>:<password>@<host>/<database>?sslmode=require" -f "$env:USERPROFILE\Desktop\shopsphere.sql"

# 3. Delete the backup file afterwards (it contains customer data)
```

## Step 3: Backend on Render (20 min + ~10 min first build)

1. Sign up at **render.com** with your GitHub account.
2. **New → Blueprint** → choose the `shopsphere` repository. Render reads
   `render.yaml` and proposes the service **shopsphere-api**.
3. Fill in the values it asks for:

   | Setting | Value |
   |---|---|
   | `DB_URL` | from Step 2 |
   | `DB_USERNAME`, `DB_PASSWORD` | from Step 2 |
   | `CORS_ORIGINS` | put `https://example.com` for now; fixed in Step 5 |
   | `CLOUDINARY_*`, `MAIL_*` | same values as in IntelliJ |
   | `UPI_ID`, `UPI_NAME` | your UPI ID and name (for your QR) |
   | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | **test** keys for now |
   | `RAZORPAY_WEBHOOK_SECRET`, `TWILIO_*` | leave empty for now |

   `JWT_SECRET` is generated automatically. Never put these values on GitHub.
4. **Apply**. The first build takes ~10 minutes. When it's **Live**, open
   `https://shopsphere-api.onrender.com/actuator/health` (your exact address
   is at the top of the service page): it must show `{"status":"UP"}`.
5. In the **Logs** tab check for `[PAYMENTS] Razorpay ready in TEST mode`.

## Step 4: Website on Vercel (15 min)

1. Sign up at **vercel.com** with your GitHub account.
2. **Add New → Project** → import `shopsphere`.
3. **Root Directory**: `ecommerce-frontend` (Vercel detects Vite).
4. **Environment Variables**: `VITE_API_URL` = your Render address,
   e.g. `https://shopsphere-api.onrender.com` (no slash at the end).
5. **Deploy**. You get an address like `https://shopsphere-xxx.vercel.app`.
   (Project **Settings → Domains** lets you change the `*.vercel.app` name
   if a nicer one is free.)

## Step 5: Connect them

1. Render → shopsphere-api → **Environment** → set `CORS_ORIGINS` to your
   Vercel address exactly (e.g. `https://shopsphere-xxx.vercel.app`) → **Save**
   (Render redeploys).
2. Open the Vercel address: products should load. Register (the first
   account on an empty database becomes SUPER_ADMIN), log in, and place a
   test order with **Pay online** → UPI `success@razorpay`.

## Step 6: Razorpay live

1. Make sure the policy and contact pages are on the site.
2. Razorpay dashboard → enter the **Vercel address** as your website.
3. **Live mode → API Keys → Generate Live Key** → in Render's Environment,
   replace `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` with the live ones.
4. **Live mode → Webhooks → Add New Webhook**
   - URL: `https://shopsphere-api.onrender.com/payments/webhook`
     (note: **no** `/api` here, unlike the Docker setup)
   - Secret: a long random string, also saved in Render as `RAZORPAY_WEBHOOK_SECRET`
   - Events: `payment.captured`, `payment.failed`, `refund.processed`
5. Logs should now say `Razorpay ready in LIVE mode`.
6. **₹1 test**: add a ₹1 product, pay it with your own UPI, cancel it, confirm
   the refund arrives, delete the product. Then switch Render to a paid
   instance so the backend never sleeps while customers pay.

## Updating the site later

Push to GitHub (Claude can do it) → Render and Vercel redeploy automatically.

## If something goes wrong

| Symptom | Fix |
|---|---|
| Website loads but no products / "Network Error" | `VITE_API_URL` on Vercel or `CORS_ORIGINS` on Render doesn't exactly match (https, no trailing slash). Redeploy after changing. |
| First load takes ~1 minute | Render free instance was asleep; normal on the free plan. |
| Render build fails / "out of memory" | Send Claude the last lines of the Render log. |
| Everyone gets "Too many attempts" | Render's proxy IP isn't recognised; send Claude a log line and it will adjust the trusted-proxy setting. |
