import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { createTextEngine } from '../src/lib/engine/fonts';
import { generateLogos } from '../src/lib/engine';

const AVATAR_PATH =
  'C:/Users/TypeHito/.gemini/antigravity/brain/b0bb8c71-bc52-46f7-9b25-123ffc930609/.user_uploaded/media_1797327659022_9d978a99.jpg';
const OUT_WORKSPACE = 'c:/logo.bot/kanal-uchun-banner.png';
const OUT_ARTIFACT =
  'C:/Users/TypeHito/.gemini/antigravity/brain/b0bb8c71-bc52-46f7-9b25-123ffc930609/kanal-uchun-banner.png';

async function getBotUsername(): Promise<{ username: string; firstName: string }> {
  const token = (process.env.BOT_TOKEN || '').trim();
  if (!token || token.includes('AAExampleTokenReplaceMe')) {
    return { username: 'logomaker_bot', firstName: 'Logotip Yasash Bot' };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const data = (await res.json()) as { ok?: boolean; result?: { username?: string; first_name?: string } };
    if (data.ok && data.result?.username) {
      return {
        username: data.result.username,
        firstName: data.result.first_name || 'Logotip Yasash Bot',
      };
    }
  } catch {
    // ignore
  }
  return { username: 'logomaker_bot', firstName: 'Logotip Yasash Bot' };
}

async function main() {
  const botInfo = await getBotUsername();
  fs.mkdirSync('c:/logo.bot/.node', { recursive: true });
  fs.writeFileSync('c:/logo.bot/.node/bot-info.json', JSON.stringify(botInfo, null, 2), 'utf8');

  const text = createTextEngine('path');
  const bold = { key: 'montserrat' as const, weight: 800, caps: true };
  const semi = { key: 'poppins' as const, weight: 600, caps: false };
  const med = { key: 'montserrat' as const, weight: 600, caps: false };

  // Generate 2 mini sample vector logos to display as floating cards on the banner
  const sample1 = generateLogos(
    {
      brandName: 'NovaTech',
      description: 'Digital Future',
      industry: 'technology',
      style: 'technology',
      palette: 'blue',
      primaryColor: '#2563eb',
      secondaryColor: '#06b6d4',
      iconPreference: 'symbol',
      typography: 'tech',
    },
    { count: 1, seed: 10421 },
  ).logos[0];

  const sample2 = generateLogos(
    {
      brandName: 'Aurelia',
      description: 'Luxury Brand',
      industry: 'fashion',
      style: 'luxury',
      palette: 'gold',
      primaryColor: '#c99a2e',
      secondaryColor: '#6b4f12',
      iconPreference: 'symbol',
      typography: 'serif',
    },
    { count: 1, seed: 20987 },
  ).logos[0];

  const W = 1280;
  const H = 720;

  const badgeText = text.draw('YANGI LOYIHA • BEPUL LOGOTIP GENERATOR', 540, 108, {
    font: bold,
    size: 17,
    fill: '#38bdf8',
    spacing: 0.14,
  });

  const title1 = text.draw('10 SONIYADA', 524, 192, {
    font: bold,
    size: 56,
    fill: '#ffffff',
    spacing: 0.02,
  });
  const title2 = text.draw('PROFESSIONAL LOGOTIP', 524, 254, {
    font: bold,
    size: 46,
    fill: 'url(#neonText)',
    spacing: 0.02,
  });

  const sub = text.draw("Brend nomini yozing — 4 xil shaffof PNG va vektorli SVG oling!", 526, 304, {
    font: semi,
    size: 21,
    fill: '#cbd5e1',
  });

  const features = [
    '100% Shaffof fonli HD PNG (1024px - 4096px)',
    "Haqiqiy vektorli SVG (.svg) formatga o'girish",
    "42+ zamonaviy shablon va 10 xil dizayn uslubi",
    "Telegram bot va Veb-saytda o'zbek tilida ishlaydi",
  ];

  const featureMarkup = features
    .map((f, idx) => {
      const y = 368 + idx * 46;
      return (
        `<circle cx="542" cy="${y - 7}" r="11" fill="#0ea5e9" opacity="0.22"/>` +
        `<path d="M537 ${y - 7} L541 ${y - 3} L548 ${y - 11}" fill="none" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
        text.draw(f, 566, y, { font: med, size: 20, fill: '#f1f5f9' })
      );
    })
    .join('');

  const handleStr = `@${botInfo.username}`;
  const ctaText = text.draw(handleStr, 710, 622, {
    font: bold,
    size: text.fit(handleStr, bold, 28, 340, 0.03, 18),
    fill: '#ffffff',
    anchor: 'middle',
    spacing: 0.03,
  });

  const ctaLabel = text.draw('TELEGRAM BOTNI BOSHLASH:', 710, 586, {
    font: bold,
    size: 13,
    fill: '#bae6fd',
    anchor: 'middle',
    spacing: 0.16,
  });

  const overlaySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#040816"/>
        <stop offset="50%" stop-color="#09122c"/>
        <stop offset="100%" stop-color="#13092b"/>
      </linearGradient>
      <radialGradient id="glowCyan" cx="22%" cy="50%" r="42%">
        <stop offset="0%" stop-color="#06b6d4" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#06b6d4" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="glowPurple" cx="85%" cy="25%" r="45%">
        <stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="neonText" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#38bdf8"/>
        <stop offset="55%" stop-color="#a855f7"/>
        <stop offset="100%" stop-color="#fbbf24"/>
      </linearGradient>
      <linearGradient id="ctaGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#0284c7"/>
        <stop offset="50%" stop-color="#6366f1"/>
        <stop offset="100%" stop-color="#9333ea"/>
      </linearGradient>
    </defs>

    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <rect width="${W}" height="${H}" fill="url(#glowCyan)"/>
    <rect width="${W}" height="${H}" fill="url(#glowPurple)"/>

    <!-- Subtle tech grid border -->
    <rect x="28" y="28" width="${W - 56}" height="${H - 56}" rx="28" fill="none" stroke="#38bdf8" stroke-opacity="0.22" stroke-width="1.5"/>

    <!-- Top pill badge -->
    <rect x="524" y="82" width="470" height="38" rx="19" fill="#0ea5e9" fill-opacity="0.14" stroke="#38bdf8" stroke-opacity="0.4"/>
    ${badgeText}

    ${title1}
    ${title2}
    ${sub}
    ${featureMarkup}

    <!-- CTA Button -->
    <rect x="524" y="558" width="372" height="86" rx="22" fill="url(#ctaGrad)" stroke="#7dd3fc" stroke-opacity="0.55" stroke-width="2"/>
    ${ctaLabel}
    ${ctaText}
  </svg>`;

  // Prepare rounded robot avatar card (410x410)
  const avatarMask = Buffer.from(
    `<svg width="420" height="420"><rect x="0" y="0" width="420" height="420" rx="44" fill="#fff"/></svg>`,
  );
  const avatarRounded = await sharp(AVATAR_PATH)
    .resize(420, 420, { fit: 'cover' })
    .composite([{ input: avatarMask, blend: 'dest-in' }])
    .png()
    .toBuffer();

  const avatarFrame = Buffer.from(
    `<svg width="432" height="432"><rect x="3" y="3" width="426" height="426" rx="47" fill="none" stroke="#38bdf8" stroke-opacity="0.65" stroke-width="4"/></svg>`,
  );

  // Mini white sample cards on bottom-right
  const card1Logo = await sharp(Buffer.from(sample1.svg)).resize(180, 74, { fit: 'inside' }).png().toBuffer();
  const card2Logo = await sharp(Buffer.from(sample2.svg)).resize(180, 74, { fit: 'inside' }).png().toBuffer();
  const whiteCard = Buffer.from(
    `<svg width="210" height="96"><rect width="210" height="96" rx="16" fill="#ffffff" fill-opacity="0.96"/></svg>`,
  );

  const banner = await sharp(Buffer.from(overlaySvg))
    .composite([
      { input: avatarRounded, left: 64, top: 150 },
      { input: avatarFrame, left: 58, top: 144 },
      { input: whiteCard, left: 1010, top: 452 },
      { input: card1Logo, left: 1025, top: 463 },
      { input: whiteCard, left: 1010, top: 560 },
      { input: card2Logo, left: 1025, top: 571 },
    ])
    .png()
    .toBuffer();

  fs.writeFileSync(OUT_WORKSPACE, banner);
  fs.mkdirSync(path.dirname(OUT_ARTIFACT), { recursive: true });
  fs.writeFileSync(OUT_ARTIFACT, banner);
  console.log('PROMO_READY:', JSON.stringify(botInfo));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
