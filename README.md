# LogoMaker — Telegram Bot + Web Platform

A modern, full-stack brand identity & logo creation platform featuring a **Next.js Dark Glassmorphism Web Studio**, an **Uzbek-language Telegram Bot**, a **42-template SVG Vector Synthesis Engine**, **High-Resolution Transparent PNG Export (1024×1024 to 4096×4096)** via Sharp, and **Real Scalable SVG Conversion** — with zero external paid AI APIs.

---

## ✨ Key Features

- **42 Dynamic SVG Logo Templates** across 7 distinct layout families (`horizontal`, `stacked`, `emblem`, `badge`, `wordmark`, `lettermark`, `mascot`) + **60+ original vector icons** and **11 bundled open-source font families** converted directly to crisp vector outlines via `opentype.js`.
- **10 Design Styles & 8 Color Palettes** (`Minimal`, `Modern`, `Luxury`, `Technology`, `Abstract`, `Geometric`, `Mascot`, `Vintage`, `Elegant`, `Gaming`) + live Primary & Secondary HEX color pickers.
- **True Transparent PNG Export (`Sharp`)**:
  - Guaranteed RGBA `alpha: 0` transparent background (zero white background, zero baked-in checkerboard).
  - High-resolution square outputs (`1024×1024`, `2048×2048`, `4096×4096`) with preserved proportions and centered safe-zone margins.
- **Real Scalable SVG Conversion**:
  - Dedicated **Convert to SVG** button outputs authentic XML vector `.svg` files (choose **Outlined Vector Paths** for universal Illustrator/Figma compatibility or **Editable `<text>`** mode).
- **6 Complete Web Pages**:
  1. `/` — **Home** (Hero, live engine showcase, features, how it works)
  2. `/generator` — **Logo Generator** (full left-panel studio form + right-panel 4-variation gallery, surface switcher, PNG & SVG downloads)
  3. `/my-logos` — **My Logos** (saved collection, favorites filter, style filter, search, delete, export)
  4. `/logos/[id]` — **Logo Preview** (alpha inspector, business card / website header / mobile app mockups, specs, sibling variations)
  5. `/about` — **About** (engine architecture, export specs, Telegram integration)
  6. `/profile` — **User Profile** (account settings, generation history log, 1-click Telegram account sync code)
- **Uzbek Telegram Bot (`grammY`)**:
  - Full step-by-step Uzbek inline-keyboard flow (`/start`, `✨ Logotip yaratish`, `📁 Mening logotiplarim`, `🔗 Veb-saytga ulash`).
  - Delivers 4 visual previews plus uncompressed **100% transparent PNG** documents (`1024px` & `2048px`) and real **`.svg` vector files** directly in Telegram chat.
  - Synchronized with the same SQLite + Prisma database (`users`, `logos`, `logo_templates`, `generation_history`).

---

## 📁 Project Architecture

```text
logo.bot/
├── bot/
│   └── index.ts                  # Uzbek Telegram Bot (grammY) connected to shared backend
├── prisma/
│   ├── schema.prisma             # SQLite schema: users, logos, logo_templates, generation_history
│   └── seed.ts                   # Populates all 42 SVG templates into logo_templates
├── scripts/
│   └── test-engine.ts            # End-to-end verification (templates, alpha PNG, SVG, SQLite CRUD)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── generate/route.ts         # POST: validate & generate 4 distinct logos
│   │   │   ├── logos/route.ts            # GET: user's saved logos & stats
│   │   │   ├── logos/[id]/route.ts       # GET / PATCH (favorite) / DELETE
│   │   │   ├── logos/[id]/png/route.ts   # GET: high-res transparent PNG download (1024/2048/4096)
│   │   │   ├── logos/[id]/svg/route.ts   # GET: real vector .svg conversion (path or text mode)
│   │   │   ├── profile/route.ts          # GET / PATCH: profile settings & Telegram sync code
│   │   │   └── showcase/route.ts         # GET: live engine showcase items
│   │   ├── about/page.tsx                # About page
│   │   ├── generator/page.tsx            # Logo Generator Studio page
│   │   ├── logos/[id]/page.tsx           # Logo Preview & Brand Mockups page
│   │   ├── my-logos/page.tsx             # My Logos collection page
│   │   ├── profile/page.tsx              # User Profile & Telegram Sync page
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx                      # Home page
│   ├── components/
│   │   ├── Footer.tsx
│   │   ├── LogoSvgCanvas.tsx
│   │   └── Navbar.tsx
│   └── lib/
│       ├── engine/
│       │   ├── fonts.ts                  # opentype.js glyph-to-path & arc-text engine
│       │   ├── icons.ts                  # 60+ original parametric SVG icons & mascots
│       │   ├── index.ts                  # Diverse template/font/icon selector & SVG renderer
│       │   ├── options.ts                # Styles, palettes, industries, typography catalogues
│       │   ├── templates.ts              # 42 dynamic vector logo templates
│       │   ├── types.ts
│       │   └── utils.ts                  # Color contrast, HSL harmony, PRNG, geometry helpers
│       ├── export.ts                     # Sharp transparent PNG renderer & scalable SVG converter
│       ├── logo-service.ts               # Shared Web + Telegram business & database service
│       ├── prisma.ts                     # Prisma client singleton
│       └── session.ts                    # HTTP-only web session cookie management
├── .env.example
├── next.config.mjs
├── package.json
├── tailwind.config.ts
└── tsconfig.json
```

---

## 🚀 Quick Start

### 1. Install Dependencies

Make sure you have **Node.js 18.18+** (or Node.js 20+ LTS) installed, then run:

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` (a default `.env` is already pre-created for local development) and update `BOT_TOKEN`:

```env
DATABASE_URL="file:./dev.db"
BOT_TOKEN="YOUR_TELEGRAM_BOT_TOKEN"
WEB_URL="http://localhost:3000"
STORAGE_DIR="storage"
COOKIE_SECURE="false"
RATE_LIMIT_PER_MINUTE="20"
```

#### How to Configure `BOT_TOKEN`:
1. Open Telegram and start a chat with **[@BotFather](https://t.me/BotFather)**.
2. Send `/newbot`, choose a display name (e.g., `LogoMaker Studio`), and pick a username ending in `bot` (e.g., `logomaker_uz_bot`).
3. Copy the HTTP API token provided by `@BotFather` (looks like `7123456789:AAH...`) and paste it into `.env` as `BOT_TOKEN="..."`.

### 3. Initialize & Seed the SQLite Database

Create the SQLite tables (`users`, `logos`, `logo_templates`, `generation_history`) and seed all 42 SVG templates:

```bash
npm run setup
```

*(Equivalent to `npx prisma db push && npx tsx prisma/seed.ts`.)*

### 4. Verify the Engine, Transparent PNG & SVG Exports (Optional)

Run the built-in automated test suite:

```bash
npm run test:engine
```

### 5. Run the Website

Start the Next.js development server:

```bash
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

For a production build:

```bash
npm run build
npm start
```

### 6. Run the Telegram Bot

In a second terminal window (with `BOT_TOKEN` configured in `.env`), start the Uzbek Telegram bot:

```bash
npm run bot
```

*(Or use `npm run bot:dev` for auto-reload during development.)*

To link your Web Studio history with your Telegram account, open **http://localhost:3000/profile**, click **Generate Sync Code**, and send `/link CODE` to your Telegram bot.

---

## 🎟 Sticker, Custom Emoji va Premium

- **Clean Vector**: barcha SVG lar `shape-rendering/text-rendering="geometricPrecision"` bilan, eksport `viewBox="0 0 1024 1024"` kvadratda, filtr/blur/base64 rastrlarsiz (`src/lib/svg-quality.ts`).
- **Tiniq PNG**: kontent chegarasi vektorda hisoblanadi va librsvg aynan yakuniy o‘lchamda rasterlaydi — resize yo‘q (`renderSvgToSquarePng`, `src/lib/export.ts`).
- **Stiker**: 512×512 `.webp` (≤ 512 KB), kontursiz / oq / neon kontur; **Custom Emoji**: 100×100 `.webp` (`src/lib/sticker.ts`).
- **Sticker Pack**: `uploadStickerFile` → `addStickerToSet` / `createNewStickerSet`, nomi `user_<id>_by_<bot>` (`src/lib/telegram-stickers.ts`). Animatsiyali `.webm`/`.tgs` fayllarni ham paketga qo‘shish mumkin.
- **Premium**: `users.isPremium` / `users.premiumUntil`, Telegram Stars (XTR) to‘lovi (`/premium`), admin: `/give_premium <telegram_id> <kun>`, `/revoke_premium <telegram_id>` (`ADMIN_IDS`).
- **Tashqi bot integratsiyasi**: deep-link `https://t.me/<STICKER_BOT_USERNAME>?start=logo_<id>`, REST `GET /api/logos/<id>/sticker?type=sticker|emoji&border=white`, HMAC imzoli webhook (`src/lib/sticker-bridge.ts`).

Yangi DB maydonlari uchun bir marta: `npx prisma db push`. Test: `npm run test:sticker`.
