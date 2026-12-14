# Deployment & CI/CD Guide (Vercel / Netlify)

Everything needed to put this project online as a public demo, and the small
number of things that **must** change because the app currently runs against
`localhost` services.

---

## 1. Which host? → **Vercel**

| | Vercel | Netlify |
| --- | --- | --- |
| Next.js 16.5 support | Native (Vercel maintains Next.js) | Via OpenNext adapter — supported, but one layer removed |
| Config needed | None | None (`netlify.toml` optional) |
| Build/CI-CD | Git push → production deploy, PR → preview URL | Same |
| Free tier for a demo | Hobby | Free |
| Risk | Lowest | Low |

**Use Vercel.** Netlify works fine (Next 16 is officially supported by their
OpenNext adapter) and the steps are almost identical — pick it only if you
already use Netlify. Both are covered below.

---

## 2. What must change before deploying (3 blockers)

The app is written for a single VPS-style machine. Three things assume
"localhost + writable disk" and will break on serverless hosting:

| Blocker | Why it breaks | Fix |
| --- | --- | --- |
| `DATABASE_URL` → `localhost:5432` | Serverless functions cannot reach your PC's Postgres | Hosted Postgres (Neon / Supabase / Railway) |
| `MEDIA_PROVIDER="local"` | Writes to `public/uploads`; serverless filesystem is read-only + wiped | `MEDIA_PROVIDER="cloudinary"` (free tier) |
| Env vars / secrets | `.env` is git-ignored and never uploaded | Add them in the host dashboard |

### What already works unchanged ✅

- All storefront + admin pages, auth cookies (`secure` in production), CSRF
  origin check (it also trusts the request host, so proxies are fine)
- Prisma models, migrations, seed data and all `/images/...` demo assets
- Sandbox payments — the simulator redirect is a **relative** URL, so it works
  on any domain
- Middleware (admin/customer guards) and the security headers
- Tailwind, Turbopack build, `next build`

### Small repo changes already made for you

| File | Change |
| --- | --- |
| `package.json` | Added `postinstall: prisma generate` (engines exist on the build machine) and `db:setup` (migrate + seed + admin in one go) |
| `prisma/schema.prisma` | `binaryTargets = ["native", "rhel-openssl-3.0.x"]` — the Linux engine Vercel/Netlify need |
| `src/app/api/admin/media/upload/route.ts` | Clear error instead of `EROFS` when local storage is used on serverless |

No other code changes are required.

---

## 3. One-time prep (do this before the first deploy)

### 3.1 Hosted Postgres — Neon (recommended, free)

1. Create a project at <https://neon.tech> → copy the **pooled** connection
   string (the host contains `-pooler`):

   ```
   postgresql://USER:PASSWORD@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```

   > Use the `-pooler` host, not the direct one. Serverless opens a new
   > connection per invocation and will exhaust a direct connection limit.
   > For Supabase use the port `6543` pooler and append
   > `&pgbouncer=true&connection_limit=1`.

2. From your PC, point at the cloud DB and create the schema + demo data:

   ```powershell
   cd D:\Rohan45\DiaperBazar_Clone

   $env:DATABASE_URL="postgresql://USER:PASSWORD@ep-xxxx-pooler...neon.tech/neondb?sslmode=require"
   $env:INITIAL_ADMIN_NAME="Store Admin"
   $env:INITIAL_ADMIN_EMAIL="you@example.com"
   $env:INITIAL_ADMIN_PASSWORD="Choose-A-Strong-Password-12+"

   npm run db:setup      # migrate deploy + seed + create admin
   ```

   `db:setup` = `prisma migrate deploy` → `seed.ts` (idempotent upserts) →
   `create-admin.ts`. Safe to re-run; it will not duplicate rows.

3. Never run `prisma migrate dev` against this database — use
   `npm run db:migrate:deploy`.

### 3.2 Image storage — Cloudinary (free)

Vercel/Netlify cannot persist uploaded files, so admin uploads (product
images, banners, logo) must go to Cloudinary. The code already supports it.

1. Create a free account at <https://cloudinary.com> → Dashboard.
2. Copy **Cloud name**, **API Key**, **API Secret**.
3. Set `MEDIA_PROVIDER="cloudinary"` + the three values in the host env.

Product images from the seed live in `public/images/` and need no CDN.

### 3.3 Generate fresh secrets

Do **not** reuse the secrets from your local `.env`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # AUTH_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # ADMIN_AUTH_SECRET
```

---

## 4. Deploy to Vercel — step by step

1. Push the repo to GitHub (make sure `.env` is not committed — it is already in
   `.gitignore`).
2. <https://vercel.com/new> → **Import** the repository.
   Framework is detected as **Next.js**; leave build command `next build` and
   output `.next` untouched.
3. **Project Settings → General → Node.js Version → 22.x** (Next 16 needs ≥ 20.9).
4. Add environment variables (Settings → Environment Variables, tick
   Production **and** Preview):

   | Key | Value |
   | --- | --- |
   | `DATABASE_URL` | Neon **pooled** URL |
   | `AUTH_SECRET` | 64-char hex from step 3.3 |
   | `ADMIN_AUTH_SECRET` | different 64-char hex |
   | `NEXT_PUBLIC_APP_URL` | `https://<project>.vercel.app` (or your domain) |
   | `MEDIA_PROVIDER` | `cloudinary` |
   | `CLOUDINARY_CLOUD_NAME` | from Cloudinary |
   | `CLOUDINARY_API_KEY` | from Cloudinary |
   | `CLOUDINARY_API_SECRET` | from Cloudinary |
   | `PAYMENT_MODE` | `sandbox` |
   | `EMAIL_PROVIDER` | `console` |
   | `EMAIL_FROM` | `no-reply@yourdomain.com` |

   **Do not** add `INITIAL_ADMIN_*` here — the admin already exists in the
   database from step 3.1.
5. **Deploy**. First build takes ~2–4 min.
6. After the URL is live, confirm `NEXT_PUBLIC_APP_URL` matches it exactly
   (no trailing slash). If you set a placeholder, update it and **Redeploy** —
   this value is baked into checkout callbacks and email links.
7. Open the site, log into `/admin/login` with the admin you created.

### Custom domain (optional)

Vercel → Settings → Domains → add domain → point DNS. Then change
`NEXT_PUBLIC_APP_URL` to the custom domain and redeploy.

---

## 5. Deploy to Netlify (alternative)

1. Push to GitHub → <https://app.netlify.com/start> → import the repo.
2. Netlify auto-detects Next.js (OpenNext adapter is applied automatically).
   Build command `npm run build`, publish directory `.next`.
3. Site configuration → **Environment variables** → add the exact same table as
   above.
4. Deploy. The `rhel-openssl-3.0.x` Prisma engine matches Netlify's Lambda
   runtime.
5. Set `NEXT_PUBLIC_APP_URL` to `https://<site>.netlify.app` → redeploy.

No `netlify.toml` is needed. (Known Netlify quirk: config headers/redirects are
applied *after* middleware. This project has none in `netlify.toml`, so it does
not apply.)

---

## 6. CI/CD — what you get for free

Connecting the Git repo already gives you CI/CD:

| Event | Result |
| --- | --- |
| Push to `main` | Production deploy |
| Open a pull request | Preview URL per PR (same database unless you add a branch DB) |
| Merge | Production deploy |

Every build runs `npm install` → `postinstall: prisma generate` → `next build`,
so a TypeScript or build error blocks the deploy automatically.

### Optional: run migrations in CI

Schema changes are **not** applied automatically (deliberately — a bad
migration shouldn't run on every preview). Add
`.github/workflows/migrate.yml` if you want it on `main`:

```yaml
name: Migrate database
on:
  push:
    branches: [main]
    paths: ["prisma/**"]

jobs:
  migrate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx prisma migrate deploy
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
```

For a demo you can skip this and keep running `npm run db:migrate:deploy`
locally when the schema changes.

---

## 7. Post-deploy smoke test

- [ ] Home page loads with banners, categories, products
- [ ] `/products` filters + search work
- [ ] Product page → add to cart → cart badge updates
- [ ] Checkout COD → order success page
- [ ] Checkout bKash → `/payment/sandbox` → **Pay Now** → order `PAID`
- [ ] Admin login → dashboard loads
- [ ] Admin → upload a product image → image displays (proves Cloudinary)
- [ ] Admin → Payments shows the sandbox transactions
- [ ] Refresh logged-in pages → session persists (cookies on HTTPS)
- [ ] Mobile view: bottom nav, checkout layout

---

## 8. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Can't reach database server` | `localhost` URL or missing env in the host | Use the Neon pooled URL, redeploy |
| `too many connections` | Direct (non-pooled) URL | Use the `-pooler` host / `?pgbouncer=true` |
| `Prisma Client could not locate Query Engine` | Client generated for the wrong OS | `postinstall` + `binaryTargets` (already set); clear build cache and redeploy |
| Upload returns *"Local image storage is unavailable…"* | `MEDIA_PROVIDER=local` | Set `cloudinary` + 3 keys |
| Admin login redirects in a loop | Visiting over plain HTTP, or `NEXT_PUBLIC_APP_URL` mismatch | Use the HTTPS URL, align the env var |
| Payment redirect goes to the wrong domain | `NEXT_PUBLIC_APP_URL` stale | Update + redeploy |
| Emails never arrive | `EMAIL_PROVIDER=console` | Expected; add Resend later if needed |
| First request after idle is slow | Neon free tier auto-suspend | Normal (~1 s cold start) |
| Product images 404 | DB rows point at `/uploads/...` from your local machine | Re-seed (uses `/images/...`) or re-upload via admin |

---

## 9. Demo limitations (worth knowing)

- **Payments are simulated** (`PAYMENT_MODE=sandbox`) — see
  `docs/PAYMENT-GATEWAY-INTEGRATION.md`.
- **Rate limiting is in-memory** per server instance — best effort only.
- **Email** goes to the platform logs (`console` provider).
- **Previews share the same database** as production — fine for a demo, but
  new orders from PR previews appear in the same admin.
- **Idle cold starts**: Neon free tier suspends; first hit after a while is
  slower.
- Vercel Hobby is intended for non-commercial use — fine for a demo, not for a
  live shop.

## 10. Rollback

- **Code**: Vercel → Deployments → previous deployment → **Promote to
  Production** (or `git revert` + push).
- **Database**: take a Neon branch/snapshot before schema changes; migrations are
  forward-only, so restore from the snapshot if needed.
- **Secrets**: changing `AUTH_SECRET` logs everyone out — harmless reset.
