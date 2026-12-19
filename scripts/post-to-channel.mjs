/**
 * Sends the HD Promo Banner + Uzbek Announcement + Inline URL Buttons
 * to the user's Telegram channel (and/or directly to their Telegram DM).
 * Never calls getUpdates, so it never conflicts with the 24/7 Railway bot.
 */
import 'dotenv/config';
import fs from 'node:fs';
import { PrismaClient } from '@prisma/client';

const BANNER_SRC =
  'C:/Users/TypeHito/.gemini/antigravity/brain/b0bb8c71-bc52-46f7-9b25-123ffc930609/telegram_promo_banner_1797328059272.jpg';
const BANNER_COPY = 'c:/logo.bot/kanal-uchun-banner.jpg';
const WEB_LIVE_URL = 'https://logomaker-production-a79ba9dc.up.railway.app';

const token = (process.env.BOT_TOKEN || '').trim();
if (!token || token.includes('AAExampleTokenReplaceMe')) {
  console.error('❌ BOT_TOKEN topilmadi (.env faylini tekshiring).');
  process.exit(1);
}

// Save convenient copy in C:\logo.bot
if (fs.existsSync(BANNER_SRC) && !fs.existsSync(BANNER_COPY)) {
  fs.copyFileSync(BANNER_SRC, BANNER_COPY);
}
const bannerPath = fs.existsSync(BANNER_COPY) ? BANNER_COPY : BANNER_SRC;

async function tgJson(method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

async function sendPromoPhoto(chatId, caption, botUsername) {
  const imgBytes = fs.readFileSync(bannerPath);
  const form = new FormData();
  form.append('chat_id', String(chatId));
  form.append('photo', new Blob([imgBytes], { type: 'image/jpeg' }), 'logomaker-banner.jpg');
  form.append('caption', caption);
  form.append('parse_mode', 'HTML');
  form.append(
    'reply_markup',
    JSON.stringify({
      inline_keyboard: [
        [{ text: '🤖 Bot orqali logotip yasash', url: `https://t.me/${botUsername}` }],
        [{ text: '🌐 Veb-sayt orqali yasash', url: WEB_LIVE_URL }],
      ],
    }),
  );

  const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
    method: 'POST',
    body: form,
  });
  return res.json();
}

function normalizeChannelArg(raw) {
  if (!raw) return '';
  let s = raw.trim();
  s = s.replace(/^https?:\/\/t\.me\//i, '@').replace(/^t\.me\//i, '@');
  if (!s.startsWith('@') && !s.startsWith('-100')) {
    s = '@' + s;
  }
  return s.replace(/\/+$/, '');
}

async function main() {
  const meRes = await fetch(`https://api.telegram.org/bot${token}/getMe`).then((r) => r.json());
  if (!meRes.ok) {
    console.error('❌ Bot token xato:', meRes);
    process.exit(1);
  }
  const botUsername = meRes.result.username;
  const botName = meRes.result.first_name || 'Logotip Yasash Bot';
  console.log(`🤖 Bot aniqlandi: @${botUsername} (${botName})`);

  const caption =
    `🤖 <b>LOGOTIP YASASH BOT — 10 soniyada shaxsiy brend logotipingizni BEPUL yarating!</b>\n\n` +
    `Dizayner qidirishga va soatlab kutishga hojat qolmadi! Yangi <b>LogoMaker</b> platformamiz va Telegram botimiz 24/7 ishga tushdi 🚀\n\n` +
    `✨ <b>Imkoniyatlar:</b>\n` +
    `✅ 1 ta so‘rovda <b>4 xil</b> bir-biridan farqli professional dizayn\n` +
    `✅ Orqa foni <b>100% shaffof (transparent) HD PNG</b> (1024px – 4096px)\n` +
    `✅ Sifatini yo‘qotmaydigan haqiqiy <b>vektorli SVG (.svg)</b> formatga o‘girish\n` +
    `✅ 10 xil zamonaviy uslub (Minimal, Luxury, Gaming, Texnologiya, Vintaj va b.)\n` +
    `✅ To‘liq <b>o‘zbek tilida</b> tez va qulay!\n\n` +
    `📲 <b>Telegram bot:</b> @${botUsername}\n` +
    `🌐 <b>Veb-platforma:</b> ${WEB_LIVE_URL}\n\n` +
    `Hoziroq pastdagi tugmani bosib, o‘z brendingiz nomini yozib ko‘ring! 👇`;

  const explicitTarget = normalizeChannelArg(process.argv[2]);
  const skipDm = process.argv.includes('--no-dm');

  let postedToChannel = null;
  let foundChannelInfo = null;

  if (explicitTarget) {
    const out = await sendPromoPhoto(explicitTarget, caption, botUsername);
    if (out.ok) {
      console.log(`✅ KANALGA JOYLANDI: ${explicitTarget}`);
      postedToChannel = explicitTarget;
    } else {
      console.error(`❌ Kanalga joylashda xato (${explicitTarget}): ${out.description}`);
      console.error(`👉 Yechim: Kanal sozlamalariga kirib @${botUsername} ni Administrator qilib qo'shing!`);
    }
  } else {
    // Safely probe likely public handles matching "asaadbek nosirov yamiroku"
    const candidates = ['@yamiroku', '@asadbeknosirov', '@asaadbeknosirov', '@asadbek_nosirov', '@asaadbek_nosirov'];
    for (const handle of candidates) {
      const chatRes = await tgJson('getChat', { chat_id: handle });
      if (chatRes.ok && chatRes.result?.type === 'channel') {
        const title = (chatRes.result.title || '').toLowerCase();
        if (title.includes('nosirov') || title.includes('yamiroku') || title.includes('asadbek') || title.includes('asaadbek')) {
          foundChannelInfo = { handle, title: chatRes.result.title, id: chatRes.result.id };
          console.log(`🔎 Kanal topildi: "${chatRes.result.title}" (${handle})`);
          const postRes = await sendPromoPhoto(handle, caption, botUsername);
          if (postRes.ok) {
            console.log(`✅ KANALGA AVTOMATIK JOYLANDI: ${handle}`);
            postedToChannel = handle;
          } else {
            console.log(`⚠️ Kanal topildi (${handle}), lekin bot hali kanalda Admin emas: ${postRes.description}`);
          }
          break;
        }
      }
    }
  }

  // Also send the ready post with photo + inline buttons directly to the user's Telegram DM so they have it on their phone immediately!
  if (!skipDm && !postedToChannel) {
    const prisma = new PrismaClient();
    try {
      const users = await prisma.user.findMany({
        where: { telegramId: { not: null } },
        orderBy: { createdAt: 'asc' },
      });
      for (const u of users) {
        if (!u.telegramId) continue;
        const dmRes = await sendPromoPhoto(u.telegramId, caption, botUsername);
        console.log(`📩 Shaxsiy Telegramga tayyor post yuborildi (${u.telegramId}): ${dmRes.ok ? 'OK' : dmRes.description}`);
      }
    } finally {
      await prisma.$disconnect();
    }
  }

  console.log(
    'RESULT_JSON:' +
      JSON.stringify({
        botUsername,
        postedToChannel,
        foundChannelInfo,
      }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
