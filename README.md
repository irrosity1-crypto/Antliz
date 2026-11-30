# Antliz

A private home for two: Anthony and Liz. Chat like WhatsApp, a shared gallery,
memories, plans, open-when letters, a bucket list, a daily question, moods, a
"thinking of you" button, and an end-to-end encrypted **Vault** that asks for a
password every single time it opens.

It installs to the phone's home screen as an app (PWA), with push notifications.

Built on the same architecture and design system as Nova: Next.js 15 (App
Router) + React 19 + Tailwind 4, Prisma + Postgres (Neon), Cloudflare R2 for
photos and videos, argon2id passwords, and the dawn / flame / nebula palette.

---

## Features

| Area | What it does |
|---|---|
| **Chat** | Yours on the right, hers on the left. Sent / delivered / read ticks, "typing...", online & last seen, swipe-to-reply, long-press reactions, edit (15 min), unsend, photos, videos, voice notes, full emoji picker, big emoji-only messages, save photos to the gallery. |
| **Gallery** | Multi-upload, albums, favourites, videos filter, grouped by month, full-screen swipe viewer, download. |
| **Memories** | A timeline of moments: title, date, place, mood, story, photos. "On this day" brings them back each year. |
| **Plans** | Date nights, trips, anniversaries, birthdays. Live countdown, checklist with suggestions, map link, **add to phone calendar** (.ics with a 2-hour reminder). |
| **Bucket list** | Things to do together, with confetti when you tick one off. |
| **Open-when letters** | Write a letter that stays sealed until a date. Not even the writer can read it back. |
| **Us (home)** | Days-together counter, anniversary countdown, next plan, moods, daily couples question (answers hidden until you've both answered), thinking-of-you hearts, latest photos. |
| **Vault** | See below. |
| **App** | Installable, offline screen, home-screen icon, push notifications for messages, nudges, plans, letters and moods. |

### The Vault, and why it's safe

- **End-to-end encrypted.** Every vault message, photo, video and voice note is
  encrypted *on your phone* with AES-256-GCM before it is uploaded. The server,
  the database, Cloudflare, Vercel and GitHub only ever hold scrambled bytes.
- **The password never leaves your phone.** It is stretched with PBKDF2-SHA256
  (600,000 rounds) into two keys: one unlocks the vault key locally, the other
  is a proof sent to the server (which keeps only an argon2 hash of it).
- **Password every time.** The key lives only in memory. Leaving the app,
  switching tabs, locking the phone, 2 minutes idle, or the red **panic** button
  locks it instantly.
- **Brute-force protection.** 5 wrong tries lock the vault for 15 minutes
  (doubling each time) and notify both phones.
- **View once.** Photos/videos sent "view once" are destroyed from storage the
  moment the other person closes them.
- **Discreet.** Vault notifications only say "New message 💌". Media stays
  blurred until tapped, and the screen blurs in the app switcher.

Two honest limits:
1. **If you both forget the vault password, its contents are gone forever.** That is what real encryption means.
2. **No website can block screenshots.** Trust each other. 💗

---

## Set it up (once, ~20 minutes)

You need free accounts on **GitHub**, **Vercel**, **Neon** and **Cloudflare**.

### 1. Database: Neon
1. <https://console.neon.tech> → **New project** → name it `antliz`.
2. Copy the **connection string** (`postgresql://...?sslmode=require`). That's `DATABASE_URL`.

> Use a **new** project. Don't reuse Nova's database.

### 2. Photo storage: Cloudflare R2
1. Cloudflare dashboard → **R2** → **Create bucket** → `antliz-media`.
2. **R2 → Manage API tokens → Create token** with *Object Read & Write* on that bucket.
   Copy the **Access Key ID**, **Secret Access Key**, and your **Account ID**.
3. Bucket → **Settings → CORS policy**, paste (replace the URL with your Vercel URL):
   ```json
   [
     {
       "AllowedOrigins": ["http://localhost:3000", "https://YOUR-APP.vercel.app"],
       "AllowedMethods": ["PUT", "GET", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
   Keep the bucket **private** (no public access). The app hands out short-lived signed links.

### 3. Keys
```bash
pnpm install
pnpm keys
```
This prints VAPID keys (for notifications) and a random `SETUP_CODE`. Keep them.

### 4. Deploy: Vercel from GitHub
1. Push this folder to `github.com/irrosity1-crypto/Antliz` (already connected if you used the steps below).
2. <https://vercel.com/new> → import the **Antliz** repo. Framework: Next.js. Leave the build settings alone;
   `vercel-build` runs the database migration automatically.
3. Add **Environment Variables** (all of them from `.env.example`):

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | from Neon |
   | `SETUP_CODE` | from `pnpm keys` |
   | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | from Cloudflare |
   | `R2_BUCKET` | `antliz-media` |
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | from `pnpm keys` |
   | `VAPID_SUBJECT` | `mailto:your@email` |
   | `APP_TIMEZONE` | `Africa/Accra` (or yours) |

4. **Deploy.** Every `git push` to `main` redeploys automatically.

> Vercel Hobby only deploys commits whose author is the account owner. If a
> deploy sits "Blocked", make sure your git `user.email` matches your Vercel/GitHub account.

### 5. Create your two accounts
Open `https://YOUR-APP.vercel.app/setup`, enter the `SETUP_CODE`, your details,
Liz's details (with a temporary password she can change in **Settings**), and
the day you got together. After this, `/setup` is closed forever; nobody else can sign up.

### 6. Put it on both phones
- **iPhone (Safari):** Share → **Add to Home Screen** → open it from the icon → Settings → **Turn on notifications**.
- **Android (Chrome):** menu ⋮ → **Install app** → open it → turn on notifications.

Then open **More → Vault** and create the vault password together.

---

## Run it locally

```bash
cp .env.example .env      # fill in DATABASE_URL (a dev database!), SETUP_CODE, R2...
pnpm install
pnpm prisma migrate deploy
pnpm dev                  # http://localhost:3000
```

Useful: `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm icons` (re-render icons from `scripts/icons.mjs`).

## Privacy checklist

- `.env` is git-ignored. Secrets live only in Vercel's environment settings.
- Make the GitHub repo **private** (Settings → General → Danger zone → Change visibility). The code holds no secrets, but there's no reason for it to be public.
- Search engines are told not to index the site (`noindex` header + meta).

## Project layout

```
prisma/schema.prisma        all tables (vault tables hold only ciphertext)
src/app/(auth)              sign in, one-time setup
src/app/(app)               home, chat, gallery, memories, plans, bucket, letters, vault, settings
src/app/api/v1              route handlers (problem+json errors, zod validation, rate limits)
src/lib/vault-crypto.ts     the vault's browser-side encryption
src/server/vault.ts         the vault's server half (sessions, never plaintext)
src/server/media            R2 signed uploads, magic-byte checks
public/service-worker.js    push notifications + offline screen
```
