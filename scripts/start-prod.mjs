/**
 * Unified Production Launcher for Railway, Render, Docker & VPS (`npm run start:cloud`).
 *
 * Runs inside a single container so the Next.js Web Studio and the Uzbek Telegram Bot
 * share the exact same SQLite database (`DATABASE_URL`) and cached PNG `STORAGE_DIR`:
 * 1. Auto-detects Railway (`RAILWAY_PUBLIC_DOMAIN`) or Render (`RENDER_EXTERNAL_URL`) HTTPS URLs.
 * 2. Initializes/migrates SQLite tables (`prisma db push`) and seeds all 42 SVG templates.
 * 3. Starts the Next.js production server on `0.0.0.0:$PORT`.
 * 4. Starts the Uzbek Telegram bot in parallel (with graceful SIGTERM shutdown & crash recovery).
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const isWin = process.platform === 'win32';
const npxCmd = isWin ? 'npx.cmd' : 'npx';

// 1. Configure persistent directory (optional DATA_DIR volume mount, e.g. /app/data on Railway/Render)
const dataDir = process.env.DATA_DIR?.trim();
if (dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = `file:${path.join(dataDir, 'logomaker.db')}`;
  }
  if (!process.env.STORAGE_DIR) {
    process.env.STORAGE_DIR = path.join(dataDir, 'storage');
  }
} else {
  if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'file:./dev.db';
  }
  if (!process.env.STORAGE_DIR) {
    process.env.STORAGE_DIR = 'storage';
  }
}

// 2. Auto-detect public HTTPS URL on Railway / Render so Telegram inline web links work automatically
if (!process.env.WEB_URL || process.env.WEB_URL.includes('localhost')) {
  if (process.env.RAILWAY_PUBLIC_DOMAIN) {
    process.env.WEB_URL = `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;
  } else if (process.env.RENDER_EXTERNAL_URL) {
    process.env.WEB_URL = process.env.RENDER_EXTERNAL_URL;
  } else {
    process.env.WEB_URL = 'http://localhost:3000';
  }
}

if (process.env.WEB_URL.startsWith('https://') && !process.env.COOKIE_SECURE) {
  process.env.COOKIE_SECURE = 'true';
}

const port = process.env.PORT || '3000';

console.log('==============================================================');
console.log(' 🚀 LogoMaker Cloud Production Server');
console.log(` 🌐 WEB_URL      : ${process.env.WEB_URL}`);
console.log(` 🔌 PORT         : ${port}`);
console.log(` 🗄️ DATABASE_URL : ${process.env.DATABASE_URL}`);
console.log(` 📁 STORAGE_DIR  : ${process.env.STORAGE_DIR}`);
console.log('==============================================================');

// 3. Push Prisma schema & seed 42 SVG templates
console.log('[Startup] Initializing SQLite database & syncing 42 templates...');
const pushRes = spawnSync(npxCmd, ['prisma', 'db', 'push', '--skip-generate', '--accept-data-loss'], {
  stdio: 'inherit',
  env: process.env,
});
if (pushRes.status !== 0) {
  console.error('[Startup] prisma db push failed!');
  process.exit(1);
}

const seedRes = spawnSync(npxCmd, ['tsx', 'prisma/seed.ts'], {
  stdio: 'inherit',
  env: process.env,
});
if (seedRes.status !== 0) {
  console.warn('[Startup] seed warning (templates will still auto-sync on first request).');
}

// 4. Launch Next.js Web Server
let shuttingDown = false;
const webProc = spawn(npxCmd, ['next', 'start', '-H', '0.0.0.0', '-p', port], {
  stdio: 'inherit',
  env: process.env,
});

webProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[Web] Next.js server exited with code ${code}. Exiting container...`);
    process.exit(code ?? 1);
  }
});

// 5. Launch Uzbek Telegram Bot (if BOT_TOKEN is configured)
let botProc = null;
const token = (process.env.BOT_TOKEN || '').trim();

function launchBot() {
  if (shuttingDown) return;
  console.log('[Bot] Starting LogoMaker Uzbek Telegram Bot...');
  botProc = spawn(npxCmd, ['tsx', 'bot/index.ts'], {
    stdio: 'inherit',
    env: process.env,
  });

  botProc.on('exit', (code) => {
    if (shuttingDown) return;
    console.warn(`[Bot] Telegram bot exited (code ${code}). Restarting in 8 seconds...`);
    setTimeout(launchBot, 8000);
  });
}

if (!token || token.includes('AAExampleTokenReplaceMe')) {
  console.warn(
    '\n⚠️ [Bot] BOT_TOKEN hali kiritilmagan! Veb-sayt to\'liq ishlayapti.\n' +
      '   Telegram botni ham yoqish uchun Railway/Render Variables bo\'limiga BOT_TOKEN qo\'shing.\n',
  );
} else {
  // Small 3s delay during rolling deploys so old container releases Telegram getUpdates lock
  setTimeout(launchBot, 3000);
}

// 6. Graceful shutdown on SIGTERM / SIGINT
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[Shutdown] Received ${signal}, stopping Web & Bot gracefully...`);
  if (botProc) botProc.kill('SIGTERM');
  webProc.kill('SIGTERM');
  setTimeout(() => process.exit(0), 3000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
