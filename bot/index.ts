/**
 * LogoMaker — Uzbek Telegram Bot (`npm run bot`)
 *
 * Connected directly to the shared Prisma SQLite database, the 42-template SVG
 * generation engine, Sharp transparent PNG exporter, and SVG vector converter.
 */
import 'dotenv/config';
import { Bot, InlineKeyboard, InputFile, InputMediaBuilder, type Context } from 'grammy';
import sharp from 'sharp';
import {
  HEX_RE,
  INDUSTRIES,
  LIMITS,
  PALETTES,
  STYLES,
  type IndustryId,
  type PaletteId,
  type StyleId,
} from '../src/lib/engine/options';
import { renderSvgToSquarePng, sanitizeFilename } from '../src/lib/export';
import {
  findUserByAnyId,
  formatDateUz,
  getAdminIds,
  grantPremium,
  isAdmin,
  hasPremiumAccess,
  isPremiumActive,
  PREMIUM_DAYS,
  PREMIUM_PAYLOAD_PREFIX,
  PREMIUM_PRICE_STARS,
  recordStarsPayment,
  revokePremium,
} from '../src/lib/premium';
import type { StickerBorder, StickerFormat } from '../src/lib/sticker';
import {
  externalStickerDeepLink,
  getLogoStickerAsset,
  parseBorder,
  pushStickerToWebhook,
} from '../src/lib/sticker-bridge';
import { addToUserPack, PACK_LIMITS, StickerPackError, type PackKind } from '../src/lib/telegram-stickers';
import {
  checkRateLimit,
  claimLinkCodeForTelegram,
  createLogoGeneration,
  ensureTemplatesSynced,
  getConvertedLogoSvg,
  getOrCreateTelegramUser,
  getOrRenderLogoPng,
  recolorLogo,
  type RecolorChange,
} from '../src/lib/logo-service';
import { prisma } from '../src/lib/prisma';
import {
  ADMIN_PAGE_SIZE,
  getAdminStats,
  getUserCard,
  listBroadcastTargets,
  listRecentPayments,
  listUsersPage,
} from '../src/lib/admin';

const BOT_TOKEN = process.env.BOT_TOKEN?.trim() || '';
const WEB_URL = (process.env.WEB_URL || 'http://localhost:3000').replace(/\/+$/, '');
const IS_HTTPS_WEB = WEB_URL.startsWith('https://');

if (!BOT_TOKEN || BOT_TOKEN.includes('AAExampleTokenReplaceMe')) {
  console.error(
    '\n❌ [LogoMaker Bot] BOT_TOKEN topilmadi yoki namuna qiymatda qolgan!\n' +
      '1. Telegram orqali @BotFather ga kiring va yangi bot yarating.\n' +
      '2. Olingan tokenni .env fayliga yozing: BOT_TOKEN="123456789:AAF..."\n' +
      '3. Qayta ishga tushiring: npm run bot\n',
  );
  process.exit(1);
}

type WizardStep =
  | 'idle'
  | 'await_brand'
  | 'await_desc'
  | 'await_custom_colors'
  | 'await_link_code'
  | 'await_anim_sticker'
  | 'await_recolor_hex'
  | 'await_admin_find'
  | 'await_admin_broadcast';

/** Bot username (paket nomi `_by_<bot>` uchun). start() da getMe orqali aniqlanadi. */
let BOT_USERNAME = (process.env.BOT_USERNAME || 'Logotipyasashbot').replace(/^@/, '');

interface DraftSession {
  step: WizardStep;
  /** Admin: tasdiqlanishini kutayotgan ommaviy xabar (copyMessage manbasi) */
  adminBroadcast?: { chatId: number; messageId: number } | null;
  brandName: string;
  description: string;
  industry: IndustryId;
  palette: PaletteId;
  primaryColor: string;
  secondaryColor: string;
  style: StyleId;
}

const sessions = new Map<number, DraftSession>();

function getSession(tgId: number): DraftSession {
  let s = sessions.get(tgId);
  if (!s) {
    s = {
      step: 'idle',
      brandName: '',
      description: '',
      industry: 'technology',
      palette: 'purple',
      primaryColor: '#7c3aed',
      secondaryColor: '#db2777',
      style: 'modern',
    };
    sessions.set(tgId, s);
  }
  return s;
}

function uzStyle(id: string) {
  return STYLES.find((s) => s.id === id)?.uz ?? id;
}
function uzIndustry(id: string) {
  return INDUSTRIES.find((i) => i.id === id)?.uz ?? id;
}
function uzPalette(id: string) {
  return PALETTES.find((p) => p.id === id)?.uz ?? id;
}

/** Telegram tugma uslubi palitraga mos: qizil/to‘q sariq — qizil, yashil — yashil, ko‘k/binafsha — ko‘k. */
function paletteButtonStyle(id: string): 'danger' | 'success' | 'primary' | undefined {
  if (id === 'red' || id === 'orange') return 'danger';
  if (id === 'green') return 'success';
  if (id === 'blue' || id === 'purple') return 'primary';
  return undefined;
}

type ButtonStyle = 'danger' | 'success' | 'primary';

/**
 * Rang berilmagan har bir inline tugmaga avtomatik rang qo‘yadi — botdagi BARCHA tugmalar rangli bo‘ladi.
 * 🔴 qizil — bekor qilish, Premium, sevimli; 🟢 yashil — yaratish, yuklab olish, sotib olish, tasdiqlash,
 * havolalar va oldinga yurish; 🔵 ko‘k — qolgan barcha bo‘lim va navigatsiya tugmalari.
 */
function autoButtonStyle(btn: { text?: string; callback_data?: string; url?: string }): ButtonStyle {
  const t = btn.text || '';
  const d = btn.callback_data || '';
  if (/❌|❤️/.test(t) || d === 'prem:info' || d === 'clr:x') return 'danger';
  if (
    btn.url ||
    /^(menu:create|gen:|dl:|prem:buy|clr:b:|desc:skip|stk:p:|stk:d:)/.test(d) ||
    /Keyingi|✅|⏭/.test(t)
  ) {
    return 'success';
  }
  return 'primary';
}

function colorizeInlineKeyboard(markup: unknown) {
  const rows = (markup as { inline_keyboard?: { style?: ButtonStyle; text?: string; callback_data?: string; url?: string }[][] } | undefined)
    ?.inline_keyboard;
  if (!Array.isArray(rows)) return;
  for (const row of rows) for (const btn of row) if (btn && !btn.style) btn.style = autoButtonStyle(btn);
}

function mainMenuKeyboard(tgId?: number) {
  // Barcha menyu tugmalari rangli: yashil — asosiy amallar, ko‘k — bo‘limlar, qizil — Premium
  const kb = new InlineKeyboard()
    .text('✨ Logotip yaratish', 'menu:create')
    .success()
    .row()
    .text('📁 Mening logotiplarim', 'my:page:0')
    .primary()
    .text('🔗 Veb-saytga ulash', 'menu:link')
    .primary()
    .row()
    .text('💎 Premium', 'prem:info')
    .danger()
    .text("ℹ️ Ma'lumot va yordam", 'menu:help')
    .primary();

  if (IS_HTTPS_WEB) {
    kb.row().url('🌐 Veb-platformani ochish', WEB_URL).success();
  }
  if (isAdmin(tgId)) {
    kb.row().text('👑 Admin panel', 'adm:home').danger();
  }
  return kb;
}

function categoryKeyboard(page = 0) {
  const perPage = 8;
  const totalPages = Math.ceil(INDUSTRIES.length / perPage);
  const current = Math.max(0, Math.min(totalPages - 1, page));
  const slice = INDUSTRIES.slice(current * perPage, (current + 1) * perPage);

  const kb = new InlineKeyboard();
  slice.forEach((ind, idx) => {
    kb.text(`${ind.emoji} ${ind.uz}`, `cat:${ind.id}`);
    if (idx % 2 === 1) kb.row();
  });
  if (slice.length % 2 === 1) kb.row();

  if (totalPages > 1) {
    if (current > 0) kb.text('⬅️ Oldingi', `catpage:${current - 1}`);
    kb.text(`${current + 1}/${totalPages}`, 'noop');
    if (current < totalPages - 1) kb.text('Keyingi ➡️', `catpage:${current + 1}`);
    kb.row();
  }
  kb.text('🏠 Asosiy menyu', 'menu:home');
  return kb;
}

function paletteKeyboard() {
  const kb = new InlineKeyboard();
  PALETTES.forEach((p, idx) => {
    kb.text(`${p.emoji} ${p.uz}`, `pal:${p.id}`).style(paletteButtonStyle(p.id));
    if (idx % 2 === 1) kb.row();
  });
  if (PALETTES.length % 2 === 1) kb.row();
  kb.text('⬅️ Orqaga (Soha)', 'catpage:0').text('🏠 Menyuga', 'menu:home');
  return kb;
}

function styleKeyboard() {
  const kb = new InlineKeyboard();
  STYLES.forEach((s, idx) => {
    kb.text(`${s.emoji} ${s.uz}`, `sty:${s.id}`);
    if (idx % 2 === 1) kb.row();
  });
  if (STYLES.length % 2 === 1) kb.row();
  kb.text('⬅️ Orqaga (Ranglar)', 'back:pal').text('🏠 Menyuga', 'menu:home');
  return kb;
}

function logoActionKeyboard(logoId: string, isFavorite: boolean) {
  const kb = new InlineKeyboard()
    .text('📥 PNG yuklab olish (1024px)', `dl:png:${logoId}:1024`)
    .success()
    .row()
    .text('✒️ SVG formatga o‘girish', `dl:svg:${logoId}`)
    .success()
    .text('💎 HD PNG (2048px)', `dl:png:${logoId}:2048`)
    .success()
    .row()
    .text('🎨 Rangni o‘zgartirish', `clr:m:${logoId}`)
    .primary()
    .text('🎟 Stiker / 😀 Emoji', `stk:m:${logoId}`)
    .primary()
    .row()
    .text(isFavorite ? '❤️ Sevimlilarda' : '🤍 Sevimlilarga saqlash', `fav:${logoId}`);
  if (isFavorite) kb.danger();

  if (IS_HTTPS_WEB) {
    kb.url('🌐 Vebda ko‘rish', `${WEB_URL}/logos/${logoId}`);
  }
  return kb;
}

/**
 * Telegram compresses `sendPhoto` images to JPEG (which turns transparent pixels black/white).
 * So for the visual chat card preview we composite the transparent PNG onto a clean soft card,
 * while "📥 PNG yuklab olish" sends the untouched 100% transparent RGBA PNG as a file document!
 */
async function buildChatPreviewPhoto(svgMarkup: string): Promise<Buffer> {
  // Telegram fotosuratlarni 1280px gacha qabul qiladi — to‘g‘ridan-to‘g‘ri vektordan 1280px render
  // qilamiz (oldin 1024px PNG qayta o‘lchanardi va xira chiqardi).
  const size = 1280;
  const logo = await renderSvgToSquarePng(svgMarkup, { size, margin: 0.09 });
  return sharp({
    create: { width: size, height: size, channels: 4, background: { r: 248, g: 250, b: 252, alpha: 1 } },
  })
    .composite([{ input: logo }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function ensureDbUser(ctx: Context) {
  const from = ctx.from;
  if (!from) throw new Error('Telegram foydalanuvchi topilmadi');
  return getOrCreateTelegramUser({
    id: from.id,
    firstName: from.first_name,
    lastName: from.last_name,
    username: from.username,
    languageCode: from.language_code,
  });
}

async function sendWelcome(ctx: Context, edit = false) {
  const user = await ensureDbUser(ctx);
  const s = getSession(ctx.from!.id);
  s.step = 'idle';

  const text =
    `🎨 <b>LogoMaker platformasiga xush kelibsiz, ${escapeHtml(user.name || 'do‘stim')}!</b>\n\n` +
    `Atigi bir necha soniya ichida brendingiz uchun <b>4 xil professional logotip</b> yarating:\n` +
    `• 🔹 <b>Shaffof fonli PNG</b> (1024×1024 va 2048×2048 HD)\n` +
    `• 🔹 <b>Haqiqiy vektorli SVG</b> (.svg faylga o‘girish)\n` +
    `• 🔹 <b>42+ zamonaviy dizayn shablonlari</b>\n\n` +
    `Quyidagi menyudan kerakli bo‘limni tanlang 👇`;

  if (edit && ctx.callbackQuery?.message && 'text' in ctx.callbackQuery.message && ctx.callbackQuery.message.text) {
    await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: mainMenuKeyboard(ctx.from?.id) });
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: mainMenuKeyboard(ctx.from?.id) });
  }
}

function escapeHtml(str: string) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function runTelegramGeneration(ctx: Context, draft: DraftSession) {
  const user = await ensureDbUser(ctx);
  const rl = checkRateLimit(`tg:${user.id}`);
  if (!rl.allowed) {
    await ctx.reply(
      `⏳ Juda ko‘p so‘rov yuborildi. Iltimos, <b>${rl.retryAfterSec} soniya</b> kutib qayta urinib ko‘ring.`,
      { parse_mode: 'HTML' },
    );
    return;
  }

  const statusMsg = await ctx.reply(
    `⚙️ <b>“${escapeHtml(draft.brandName)}”</b> uchun 4 xil betakror logotip tayyorlanmoqda...\n` +
      `<i>Shaffof PNG va vektor shablonlar chizilmoqda, iltimos kuting...</i>`,
    { parse_mode: 'HTML' },
  );

  try {
    const { logos } = await createLogoGeneration({
      userId: user.id,
      source: 'telegram',
      eagerPng: true,
      rawInput: {
        brandName: draft.brandName,
        description: draft.description,
        industry: draft.industry,
        style: draft.style,
        palette: draft.palette,
        primaryColor: draft.primaryColor,
        secondaryColor: draft.secondaryColor,
        iconPreference: 'auto',
        typography: 'auto',
        count: 4,
      },
    });

    try {
      await ctx.api.deleteMessage(ctx.chat!.id, statusMsg.message_id);
    } catch {
      /* ignore if cannot delete */
    }

    for (let i = 0; i < logos.length; i++) {
      const logo = logos[i];
      const previewBuf = await buildChatPreviewPhoto(logo.svgData);
      const caption =
        `✨ <b>Variant #${i + 1} — ${escapeHtml(logo.brandName)}</b>\n` +
        `📐 Shablon: <i>${escapeHtml(logo.template.name)}</i>\n` +
        `🎨 Uslub: ${uzStyle(logo.style)} | Rang: ${uzPalette(logo.palette)}\n\n` +
        `💡 <i>Shaffof fonli asl PNG yoki vektorli SVG yuklab olish uchun pastdagi tugmalarni bosing:</i>`;

      await ctx.replyWithPhoto(new InputFile(previewBuf, `preview-${i + 1}.png`), {
        caption,
        parse_mode: 'HTML',
        reply_markup: logoActionKeyboard(logo.id, logo.isFavorite),
      });
    }

    const afterKb = new InlineKeyboard()
      .text('🔄 Yana 4 ta variant yaratish', 'gen:again')
      .primary()
      .row()
      .text('✨ Yangi brend yaratish', 'menu:create')
      .success()
      .text('📁 Mening logotiplarim', 'my:page:0')
      .row()
      .text('🏠 Asosiy menyu', 'menu:home');

    await ctx.reply(
      `✅ <b>“${escapeHtml(draft.brandName)}”</b> uchun ${logos.length} ta logotip muvaffaqiyatli yaratildi va hisobingizga saqlandi!\n\n` +
        `O‘zingizga yoqqan variant ostidagi <b>“📥 PNG yuklab olish”</b> (100% shaffof fonli fayl) yoki <b>“✒️ SVG formatga o‘girish”</b> tugmasini bosing.`,
      { parse_mode: 'HTML', reply_markup: afterKb },
    );
  } catch (err) {
    console.error('[Telegram generation error]', err);
    await ctx.reply(
      `❌ Logotip yaratishda xatolik yuz berdi. Iltimos, /start buyrug‘i orqali qayta urinib ko‘ring.`,
      { reply_markup: mainMenuKeyboard(ctx.from?.id) },
    );
  }
}

const bot = new Bot(BOT_TOKEN);
bot.api.config.use((prev, method, payload, signal) => {
  if ((method === 'sendMessage' || method === 'editMessageText') && payload && !('link_preview_options' in payload)) {
    Object.assign(payload, { link_preview_options: { is_disabled: true } });
  }
  colorizeInlineKeyboard((payload as { reply_markup?: unknown } | undefined)?.reply_markup);
  return prev(method, payload, signal);
});

// ───────────────────────────── COMMANDS ─────────────────────────────
bot.command('start', async (ctx) => {
  await sendWelcome(ctx, false);
});

bot.command('menu', async (ctx) => {
  await sendWelcome(ctx, false);
});

bot.command('mylogos', async (ctx) => {
  const user = await ensureDbUser(ctx);
  await showUserLogosPage(ctx, user.id, 0, false);
});

bot.command('link', async (ctx) => {
  const user = await ensureDbUser(ctx);
  const code = ctx.match?.trim();
  if (!code) {
    const s = getSession(ctx.from!.id);
    s.step = 'await_link_code';
    await ctx.reply(
      `🔗 <b>Veb-sayt hisobini Telegram bilan ulash</b>\n\n` +
        `1. Veb-saytda <b>Profile</b> sahifasiga kiring (${WEB_URL}/profile)\n` +
        `2. <b>Generate Sync Code</b> tugmasini bosing\n` +
        `3. Olingan 6 xonali kodni shu yerga yozib yuboring:`,
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard().text('🏠 Asosiy menyu', 'menu:home'),
      },
    );
    return;
  }

  const ok = await claimLinkCodeForTelegram(code, user.id);
  if (ok) {
    await ctx.reply(
      `✅ <b>Muvaffaqiyatli ulandi!</b> Endi veb-sayt va Telegram botdagi barcha logotiplaringiz yagona hisobda sinxron ishlaydi.`,
      { parse_mode: 'HTML', reply_markup: mainMenuKeyboard(ctx.from?.id) },
    );
  } else {
    await ctx.reply(
      `❌ Kod noto‘g‘ri yoki muddati tugagan. Veb-saytdagi Profile bo‘limidan yangi kod olib qayta urinib ko‘ring.`,
      { reply_markup: mainMenuKeyboard(ctx.from?.id) },
    );
  }
});

// ───────────────────────────── PREMIUM ─────────────────────────────
function premiumStatusText(user: { isPremium: boolean; premiumUntil: Date | null; telegramId?: string | null }) {
  if (isAdmin(user.telegramId ?? undefined)) return '👑 Holat: <b>Admin</b> — barcha Premium funksiyalar siz uchun bepul';
  if (!isPremiumActive(user)) return '🔓 Holat: <b>Bepul</b> tarif';
  return user.premiumUntil
    ? `💎 Holat: <b>Premium</b> — <b>${formatDateUz(user.premiumUntil)}</b> gacha faol`
    : '💎 Holat: <b>Premium</b> (muddatsiz)';
}

async function showPremiumInfo(ctx: Context) {
  const user = await ensureDbUser(ctx);
  const text =
    `💎 <b>LogoMaker Premium</b>\n\n` +
    `${premiumStatusText(user)}\n\n` +
    `<b>Bepul:</b>\n` +
    `• ✨ Cheksiz logotip yaratish\n` +
    `• 📥 Shaffof PNG (1024/2048 px) va ✒️ vektorli SVG\n` +
    `• 🎟 Bitta stiker fayli (.webp, 512×512)\n\n` +
    `<b>Premium imkoniyatlari:</b>\n` +
    `• 📦 Shaxsiy <b>Telegram Sticker Pack</b> — logotiplaringiz avtomatik paketga qo‘shiladi\n` +
    `• 😀 <b>Custom Emoji</b> paketi (100×100) — Telegram Premium foydalanuvchilari uchun\n` +
    `• ⚪ Oq va 💠 neon kontur (sticker border)\n` +
    `• 🎞 Animatsiyali stikerlar (.webm / .tgs) ni paketga qo‘shish\n\n` +
    `💰 Narxi: <b>${PREMIUM_PRICE_STARS} ⭐ Telegram Stars</b> — ${PREMIUM_DAYS} kun`;
  const kb = new InlineKeyboard();
  if (!isAdmin(ctx.from?.id)) {
    kb.text(`⭐ ${PREMIUM_PRICE_STARS} Stars evaziga sotib olish`, 'prem:buy').success().row();
  } else {
    kb.text('👑 Admin panel', 'adm:home').danger().row();
  }
  kb.text('🏠 Asosiy menyu', 'menu:home');
  await ctx.reply(text, { parse_mode: 'HTML', reply_markup: kb });
}

async function sendPremiumInvoice(ctx: Context) {
  const user = await ensureDbUser(ctx);
  await ctx.replyWithInvoice(
    'LogoMaker Premium',
    `${PREMIUM_DAYS} kunlik Premium: shaxsiy Sticker Pack, Custom Emoji, neon kontur va animatsiyali stikerlar.`,
    `${PREMIUM_PAYLOAD_PREFIX}${user.id}:${PREMIUM_DAYS}`,
    'XTR',
    [{ label: `Premium (${PREMIUM_DAYS} kun)`, amount: PREMIUM_PRICE_STARS }],
  );
}

/** Premium bo‘lmasa — ogohlantirib, Premium bo‘limiga yo‘naltiradi. */
async function requirePremium(ctx: Context): Promise<boolean> {
  const user = await ensureDbUser(ctx);
  if (hasPremiumAccess(user)) return true;
  await ctx.reply(
    `🔒 <b>Bu funksiya faqat Premium foydalanuvchilar uchun.</b>\n\n` +
      `Sticker Pack va Custom Emoji yaratish uchun Premiumga o‘ting — atigi <b>${PREMIUM_PRICE_STARS} ⭐</b>.`,
    {
      parse_mode: 'HTML',
      reply_markup: new InlineKeyboard()
        .text(`⭐ Premium olish (${PREMIUM_PRICE_STARS} Stars)`, 'prem:buy')
        .success()
        .row()
        .text('💎 Premium haqida', 'prem:info')
        .primary(),
    },
  );
  return false;
}

// ───────────────────────────── ADMIN PANEL ─────────────────────────────
/** Callback tugmalar uchun: admin bo‘lmasa ogohlantiradi va false qaytaradi. */
async function guardAdmin(ctx: Context): Promise<boolean> {
  if (isAdmin(ctx.from?.id)) return true;
  if (ctx.callbackQuery) await ctx.answerCallbackQuery({ text: '⛔ Bu bo‘lim faqat administratorlar uchun.', show_alert: true });
  else await ctx.reply('⛔ Bu bo‘lim faqat administratorlar uchun.');
  return false;
}

/** Tugma bosilgan matnli xabarni tahrirlaydi, bo‘lmasa yangi xabar yuboradi. */
async function adminRender(ctx: Context, text: string, kb: InlineKeyboard) {
  const msg = ctx.callbackQuery?.message;
  if (msg && 'text' in msg && msg.text) {
    try {
      await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: kb });
      return;
    } catch (e) {
      if (String((e as Error).message).includes('message is not modified')) return;
    }
  }
  await ctx.reply(text, { parse_mode: 'HTML', reply_markup: kb });
}

function adminHomeKeyboard() {
  return new InlineKeyboard()
    .text('👥 Foydalanuvchilar', 'adm:users:0')
    .primary()
    .text('🔎 Qidirish', 'adm:find')
    .primary()
    .row()
    .text('💎 Premium berish', 'adm:grant')
    .success()
    .text('💰 To‘lovlar', 'adm:pay')
    .primary()
    .row()
    .text('📢 Hammaga xabar yuborish', 'adm:bc')
    .danger()
    .row()
    .text('🔄 Yangilash', 'adm:home')
    .primary()
    .text('🏠 Asosiy menyu', 'menu:home')
    .primary();
}

async function showAdminPanel(ctx: Context) {
  const st = await getAdminStats();
  const text =
    `👑 <b>Admin panel</b>\n\n` +
    `📊 <b>Statistika</b> (${formatDateUz(new Date())})\n` +
    `👥 Foydalanuvchilar: <b>${st.usersTotal}</b> (Telegram: ${st.usersTelegram})\n` +
    `🆕 Yangi: bugun <b>+${st.usersToday}</b> · 7 kunda <b>+${st.usersWeek}</b>\n` +
    `🎨 Logotiplar: <b>${st.logosTotal}</b> (bugun +${st.logosToday})\n` +
    `💎 Faol Premium: <b>${st.premiumActive}</b>\n` +
    `⭐ Stars daromadi: <b>${st.starsTotal}</b> (7 kunda ${st.starsWeek}) · to‘lovlar: ${st.paymentsTotal}\n\n` +
    `Kerakli bo‘limni tanlang 👇`;
  await adminRender(ctx, text, adminHomeKeyboard());
}

function shortName(u: { name: string | null; username: string | null; telegramId: string | null; id: string }) {
  const base = u.name || (u.username ? `@${u.username}` : '') || u.telegramId || u.id.slice(0, 8);
  return base.length > 28 ? `${base.slice(0, 27)}…` : base;
}

async function showAdminUserCard(ctx: Context, userId: string) {
  const u = await getUserCard(userId);
  if (!u) {
    await adminRender(ctx, '❌ Foydalanuvchi topilmadi.', new InlineKeyboard().text('👑 Admin panel', 'adm:home'));
    return;
  }
  const lastPay = u.payments[0];
  const text =
    `👤 <b>${escapeHtml(u.name || 'Nomsiz')}</b>${u.username ? ` (@${escapeHtml(u.username)})` : ''}\n\n` +
    `🆔 Telegram ID: <code>${escapeHtml(u.telegramId || '—')}</code>\n` +
    `📅 Ro‘yxatdan o‘tgan: ${formatDateUz(u.createdAt)}\n` +
    `🎨 Logotiplar: <b>${u._count.logos}</b>\n` +
    `💰 To‘lovlar: <b>${u._count.payments}</b>${lastPay ? ` (oxirgisi ${formatDateUz(lastPay.createdAt)}, ⭐${lastPay.amount})` : ''}\n` +
    `${premiumStatusText(u)}`;
  const kb = new InlineKeyboard()
    .text('💎 +7 kun', `adm:g:${u.id}:7`)
    .success()
    .text('💎 +30 kun', `adm:g:${u.id}:30`)
    .success()
    .text('💎 +365 kun', `adm:g:${u.id}:365`)
    .success()
    .row();
  if (isPremiumActive(u)) kb.text('🚫 Premiumni olib qo‘yish', `adm:r:${u.id}`).danger().row();
  kb.text('⬅️ Foydalanuvchilar', 'adm:users:0').primary().text('👑 Admin panel', 'adm:home').danger();
  await adminRender(ctx, text, kb);
}

async function notifyPremiumGranted(api: Context['api'], telegramId: string | null, days: number) {
  if (!telegramId) return;
  try {
    await api.sendMessage(
      Number(telegramId),
      `🎉 <b>Tabriklaymiz!</b> Sizga <b>${days} kunlik LogoMaker Premium</b> taqdim etildi.\n` +
        `Endi logotiplaringizdan shaxsiy Sticker Pack va Custom Emoji yasashingiz mumkin!`,
      { parse_mode: 'HTML' },
    );
  } catch {
    /* foydalanuvchi botni bloklagan bo‘lishi mumkin */
  }
}

bot.command('admin', async (ctx) => {
  if (!(await guardAdmin(ctx))) return;
  getSession(ctx.from!.id).step = 'idle';
  await showAdminPanel(ctx);
});

bot.command('id', async (ctx) => {
  const id = ctx.from?.id;
  await ctx.reply(
    `🆔 Sizning Telegram ID: <code>${id}</code>\n` + (isAdmin(id) ? '👑 Holat: <b>Administrator</b>' : '👤 Holat: foydalanuvchi'),
    { parse_mode: 'HTML' },
  );
});

bot.callbackQuery('adm:home', async (ctx) => {
  if (!(await guardAdmin(ctx))) return;
  await ctx.answerCallbackQuery();
  const s = getSession(ctx.from.id);
  s.step = 'idle';
  s.adminBroadcast = null;
  await showAdminPanel(ctx);
});

bot.callbackQuery(/^adm:users:(\d+)$/, async (ctx) => {
  if (!(await guardAdmin(ctx))) return;
  await ctx.answerCallbackQuery();
  const page = Number(ctx.match[1]);
  const { total, users, pages } = await listUsersPage(page);
  const kb = new InlineKeyboard();
  for (const u of users) {
    const mark = isAdmin(u.telegramId ?? undefined) ? '👑 ' : isPremiumActive(u) ? '💎 ' : '';
    kb.text(`${mark}${shortName(u)} · ${u._count.logos} logo`, `adm:u:${u.id}`).primary().row();
  }
  if (page > 0) kb.text('⬅️ Oldingi', `adm:users:${page - 1}`);
  kb.text(`${page + 1}/${pages}`, 'noop');
  if (page < pages - 1) kb.text('Keyingi ➡️', `adm:users:${page + 1}`);
  kb.row().text('👑 Admin panel', 'adm:home').danger();
  await adminRender(
    ctx,
    `👥 <b>Foydalanuvchilar</b> — jami <b>${total}</b>\n` +
      `Yangilari birinchi, har sahifada ${ADMIN_PAGE_SIZE} ta. 💎 — Premium, 👑 — admin.\n` +
      `Batafsil ko‘rish va Premium berish uchun foydalanuvchini tanlang 👇`,
    kb,
  );
});

bot.callbackQuery(/^adm:u:(.+)$/, async (ctx) => {
  if (!(await guardAdmin(ctx))) return;
  await ctx.answerCallbackQuery();
  await showAdminUserCard(ctx, ctx.match[1]);
});

bot.callbackQuery(/^adm:g:(.+):(\d+)$/, async (ctx) => {
  if (!(await guardAdmin(ctx))) return;
  const [, userId, daysRaw] = ctx.match;
  const days = Math.min(3650, Math.max(1, Number(daysRaw)));
  const updated = await grantPremium(userId, days).catch(() => null);
  if (!updated) {
    await ctx.answerCallbackQuery({ text: '❌ Foydalanuvchi topilmadi.', show_alert: true });
    return;
  }
  await ctx.answerCallbackQuery(`✅ +${days} kun Premium berildi`);
  await notifyPremiumGranted(ctx.api, updated.telegramId, days);
  await showAdminUserCard(ctx, userId);
});

bot.callbackQuery(/^adm:r:(.+)$/, async (ctx) => {
  if (!(await guardAdmin(ctx))) return;
  const ok = await revokePremium(ctx.match[1]).then(() => true).catch(() => false);
  await ctx.answerCallbackQuery(ok ? '🚫 Premium olib qo‘yildi' : '❌ Foydalanuvchi topilmadi');
  await showAdminUserCard(ctx, ctx.match[1]);
});

bot.callbackQuery(/^adm:(find|grant)$/, async (ctx) => {
  if (!(await guardAdmin(ctx))) return;
  await ctx.answerCallbackQuery();
  getSession(ctx.from.id).step = 'await_admin_find';
  const hint =
    ctx.match[1] === 'grant'
      ? '💎 <b>Premium berish</b>\n\nFoydalanuvchining <b>Telegram ID</b> sini yoki <b>@username</b> ini yuboring — keyin muddatni tanlaysiz.'
      : '🔎 <b>Foydalanuvchini qidirish</b>\n\n<b>Telegram ID</b> yoki <b>@username</b> yuboring.';
  await ctx.reply(`${hint}\n\n<i>Foydalanuvchi avval botga /start yuborgan bo‘lishi kerak.</i>`, {
    parse_mode: 'HTML',
    reply_markup: new InlineKeyboard().text('❌ Bekor qilish', 'adm:home').danger(),
  });
});

bot.callbackQuery('adm:pay', async (ctx) => {
  if (!(await guardAdmin(ctx))) return;
  await ctx.answerCallbackQuery();
  const [st, list] = await Promise.all([getAdminStats(), listRecentPayments(10)]);
  const lines = list.map(
    (p) =>
      `• ${formatDateUz(p.createdAt)} — ⭐<b>${p.amount}</b> · ${escapeHtml(p.user.name || p.user.username || p.user.telegramId || '—')}` +
      `${p.user.username ? ` (@${escapeHtml(p.user.username)})` : ''} · ${p.days} kun`,
  );
  await adminRender(
    ctx,
    `💰 <b>To‘lovlar</b>\n\n` +
      `Jami: <b>${st.paymentsTotal}</b> ta · ⭐ <b>${st.starsTotal}</b> Stars (7 kunda ${st.starsWeek})\n\n` +
      (lines.length ? `<b>Oxirgi to‘lovlar:</b>\n${lines.join('\n')}` : 'Hozircha to‘lovlar yo‘q.'),
    new InlineKeyboard().text('👑 Admin panel', 'adm:home').danger(),
  );
});

// ── Ommaviy xabar (broadcast) ──
let broadcastRunning = false;

bot.callbackQuery('adm:bc', async (ctx) => {
  if (!(await guardAdmin(ctx))) return;
  await ctx.answerCallbackQuery();
  if (broadcastRunning) {
    await ctx.reply('⏳ Oldingi xabar hali yuborilmoqda. Tugashini kuting.');
    return;
  }
  const s = getSession(ctx.from.id);
  s.step = 'await_admin_broadcast';
  s.adminBroadcast = null;
  await ctx.reply(
    `📢 <b>Hammaga xabar yuborish</b>\n\n` +
      `Barcha foydalanuvchilarga yuboriladigan xabarni shu yerga yuboring: matn, rasm, video yoki fayl.\n` +
      `Yuborishdan oldin sizdan tasdiq so‘raladi.`,
    { parse_mode: 'HTML', reply_markup: new InlineKeyboard().text('❌ Bekor qilish', 'adm:bc:no').danger() },
  );
});

bot.callbackQuery('adm:bc:no', async (ctx) => {
  if (!(await guardAdmin(ctx))) return;
  await ctx.answerCallbackQuery('Bekor qilindi');
  const s = getSession(ctx.from.id);
  s.step = 'idle';
  s.adminBroadcast = null;
  await showAdminPanel(ctx);
});

bot.callbackQuery('adm:bc:go', async (ctx) => {
  if (!(await guardAdmin(ctx))) return;
  const s = getSession(ctx.from.id);
  const src = s.adminBroadcast;
  s.adminBroadcast = null;
  if (!src) {
    await ctx.answerCallbackQuery({ text: 'Xabar topilmadi — qaytadan boshlang.', show_alert: true });
    return;
  }
  if (broadcastRunning) {
    await ctx.answerCallbackQuery({ text: '⏳ Oldingi xabar hali yuborilmoqda.', show_alert: true });
    return;
  }
  await ctx.answerCallbackQuery('Yuborish boshlandi');
  const targets = await listBroadcastTargets();
  await adminRender(ctx, `⏳ Xabar <b>${targets.length}</b> ta foydalanuvchiga yuborilmoqda... Tugagach hisobot keladi.`, new InlineKeyboard());
  broadcastRunning = true;
  const adminChat = ctx.chat!.id;
  // Uzoq davom etadi — bot boshqa xabarlarga javob berishda davom etishi uchun fonda ishlaydi
  void (async () => {
    let ok = 0;
    let failed = 0;
    for (const tg of targets) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await bot.api.copyMessage(Number(tg), src.chatId, src.messageId);
          ok++;
          break;
        } catch (e) {
          const retry = (e as { parameters?: { retry_after?: number } }).parameters?.retry_after;
          if (retry && attempt < 2) {
            await new Promise((r) => setTimeout(r, (retry + 1) * 1000));
            continue;
          }
          failed++;
          break;
        }
      }
      await new Promise((r) => setTimeout(r, 50)); // ~20 ta/soniya — Telegram limitidan past
    }
    broadcastRunning = false;
    await bot.api
      .sendMessage(
        adminChat,
        `✅ <b>Xabar yuborildi</b>\n\n📬 Yetkazildi: <b>${ok}</b>\n🚫 Yetib bormadi: <b>${failed}</b> (botni bloklagan yoki o‘chirgan foydalanuvchilar)`,
        { parse_mode: 'HTML', reply_markup: new InlineKeyboard().text('👑 Admin panel', 'adm:home').danger() },
      )
      .catch(() => undefined);
  })().catch((e) => {
    broadcastRunning = false;
    console.error('[Admin broadcast]', e);
  });
});

// Admin kiritishlari: qidiruv matni va ommaviy xabar (boshqa message handlerlardan oldin)
bot.on('message', async (ctx, next) => {
  const tgId = ctx.from?.id;
  if (!tgId || !isAdmin(tgId)) return next();
  const s = getSession(tgId);
  const text = ctx.message.text?.trim();
  if (text?.startsWith('/')) return next();

  if (s.step === 'await_admin_find') {
    if (!text) return next();
    s.step = 'idle';
    const user = await findUserByAnyId(text);
    if (!user) {
      await ctx.reply('❌ Foydalanuvchi topilmadi. U avval botga /start yuborgan bo‘lishi kerak.', {
        reply_markup: new InlineKeyboard().text('🔎 Qayta qidirish', 'adm:find').primary().text('👑 Admin panel', 'adm:home').danger(),
      });
      return;
    }
    await showAdminUserCard(ctx, user.id);
    return;
  }

  if (s.step === 'await_admin_broadcast') {
    s.step = 'idle';
    s.adminBroadcast = { chatId: ctx.chat.id, messageId: ctx.message.message_id };
    const count = (await listBroadcastTargets()).length;
    await ctx.reply(`☝️ Yuqoridagi xabar <b>${count}</b> ta foydalanuvchiga yuboriladi. Tasdiqlaysizmi?`, {
      parse_mode: 'HTML',
      reply_markup: new InlineKeyboard()
        .text('✅ Ha, yuborish', 'adm:bc:go')
        .success()
        .text('❌ Bekor qilish', 'adm:bc:no')
        .danger(),
    });
    return;
  }
  return next();
});

bot.command('premium', async (ctx) => {
  await showPremiumInfo(ctx);
});

bot.command('give_premium', async (ctx) => {
  if (!isAdmin(ctx.from?.id)) {
    await ctx.reply('⛔ Bu buyruq faqat administratorlar uchun.');
    return;
  }
  const [target, daysRaw] = (ctx.match || '').trim().split(/\s+/);
  const days = Number(daysRaw);
  if (!target || !Number.isFinite(days) || days <= 0 || days > 3650) {
    await ctx.reply('ℹ️ Foydalanish: <code>/give_premium &lt;telegram_id&gt; &lt;kunlar&gt;</code>\nMasalan: <code>/give_premium 123456789 30</code>', {
      parse_mode: 'HTML',
    });
    return;
  }
  const user = await findUserByAnyId(target);
  if (!user) {
    await ctx.reply('❌ Foydalanuvchi topilmadi. U avval botga /start yuborgan bo‘lishi kerak.');
    return;
  }
  const updated = await grantPremium(user.id, Math.round(days));
  await ctx.reply(
    `✅ <b>${escapeHtml(updated.name || target)}</b> ga ${Math.round(days)} kunlik Premium berildi.\n` +
      `📅 Amal qilish muddati: <b>${formatDateUz(updated.premiumUntil!)}</b>`,
    { parse_mode: 'HTML' },
  );
  if (updated.telegramId) {
    try {
      await ctx.api.sendMessage(
        Number(updated.telegramId),
        `🎉 <b>Tabriklaymiz!</b> Sizga <b>${Math.round(days)} kunlik LogoMaker Premium</b> taqdim etildi.\n` +
          `Endi logotiplaringizdan shaxsiy Sticker Pack va Custom Emoji yasashingiz mumkin!`,
        { parse_mode: 'HTML' },
      );
    } catch {
      /* foydalanuvchi botni bloklagan bo‘lishi mumkin */
    }
  }
});

bot.command('revoke_premium', async (ctx) => {
  if (!isAdmin(ctx.from?.id)) {
    await ctx.reply('⛔ Bu buyruq faqat administratorlar uchun.');
    return;
  }
  const target = (ctx.match || '').trim();
  const user = target ? await findUserByAnyId(target) : null;
  if (!user) {
    await ctx.reply('ℹ️ Foydalanish: <code>/revoke_premium &lt;telegram_id&gt;</code>', { parse_mode: 'HTML' });
    return;
  }
  await revokePremium(user.id);
  await ctx.reply(`✅ ${escapeHtml(user.name || target)} uchun Premium bekor qilindi.`, { parse_mode: 'HTML' });
});

bot.on('pre_checkout_query', async (ctx) => {
  const q = ctx.preCheckoutQuery;
  const ok = q.currency === 'XTR' && q.invoice_payload.startsWith(PREMIUM_PAYLOAD_PREFIX) && q.total_amount === PREMIUM_PRICE_STARS;
  await ctx.answerPreCheckoutQuery(ok, ok ? undefined : { error_message: 'To‘lov ma’lumotlari eskirgan. Iltimos, /premium orqali qayta urinib ko‘ring.' });
});

bot.on('message:successful_payment', async (ctx) => {
  const pay = ctx.message.successful_payment;
  const user = await ensureDbUser(ctx);
  const days = Number(pay.invoice_payload.split(':')[2]) || PREMIUM_DAYS;
  const updated = await recordStarsPayment({
    userId: user.id,
    telegramPaymentChargeId: pay.telegram_payment_charge_id,
    currency: pay.currency,
    amount: pay.total_amount,
    payload: pay.invoice_payload,
    days,
  });
  await ctx.reply(
    `🎉 <b>To‘lov qabul qilindi! Rahmat!</b>\n\n` +
      `💎 Premium <b>${updated.premiumUntil ? formatDateUz(updated.premiumUntil) : '—'}</b> gacha faollashtirildi.\n` +
      `Endi istalgan logotip ostidagi <b>“🎟 Stiker / 😀 Emoji yasash”</b> tugmasini bosing.`,
    { parse_mode: 'HTML', reply_markup: mainMenuKeyboard(ctx.from?.id) },
  );
});

// ───────────────────────────── STICKER & CUSTOM EMOJI ─────────────────────────────
const lastStickerLogo = new Map<number, string>();

type StickerSetKind = 'sticker' | 'icon' | 'badge';
const STICKER_SET: { kind: StickerSetKind; code: string; label: string; emoji: string }[] = [
  { kind: 'sticker', code: 'l', label: 'Logo', emoji: '🎨' },
  { kind: 'icon', code: 'i', label: 'Belgi', emoji: '⭐' },
  { kind: 'badge', code: 'b', label: 'Badge', emoji: '🏷' },
];
const borderCode = (b: StickerBorder) => (b === 'white' ? 'w' : b === 'neon' ? 'g' : 'n');

function borderLabel(b: StickerBorder) {
  return b === 'white' ? 'oq kontur' : b === 'neon' ? 'neon kontur' : 'kontursiz';
}

function stickerMenuKeyboard(logoId: string, border: StickerBorder) {
  const b = borderCode(border);
  const mark = (x: StickerBorder) => (x === border ? '✅ ' : '');
  const kb = new InlineKeyboard()
    .text(`${mark('white')}⚪ Oq kontur`, `stk:s:${logoId}:w`)
    .style(border === 'white' ? 'success' : 'primary')
    .text(`${mark('neon')}💠 Neon 💎`, `stk:s:${logoId}:g`)
    .style(border === 'neon' ? 'success' : 'primary')
    .text(`${mark('none')}▫️ Kontursiz`, `stk:s:${logoId}:n`)
    .style(border === 'none' ? 'success' : 'primary')
    .row()
    .text('📦 Hammasini paketimga qo‘shish 💎', `stk:p:${logoId}:a:${b}`)
    .success()
    .row()
    .text('📦 Logo', `stk:p:${logoId}:l:${b}`)
    .text('📦 Belgi', `stk:p:${logoId}:i:${b}`)
    .text('📦 Badge', `stk:p:${logoId}:b:${b}`)
    .row()
    .text('😀 Custom Emoji yasash 💎', `stk:e:${logoId}`)
    .primary()
    .row()
    .text('📥 .webp fayllarni yuklab olish', `stk:d:${logoId}:${b}`)
    .row()
    .text('🎞 Animatsiyali stiker (.webm/.tgs) 💎', `stk:a:${logoId}`)
    .row();
  const deepLink = externalStickerDeepLink(logoId);
  if (deepLink) kb.url('🤝 Sticker botda ochish', deepLink).row();
  if (process.env.STICKER_WEBHOOK_URL) kb.text('🔗 Tashqi servisga yuborish', `stk:x:${logoId}`).row();
  kb.text('🏠 Asosiy menyu', 'menu:home');
  return kb;
}

function packErrorText(err: unknown, kind: PackKind) {
  const e = err instanceof StickerPackError ? err : new StickerPackError('UNKNOWN', String(err));
  console.error('[Sticker pack error]', e.code, e.message);
  return e.code === 'PACK_FULL'
    ? `📦 Paketingiz to‘lgan (maksimum ${PACK_LIMITS[kind]} ta). Eski stikerlarni @Stickers boti orqali o‘chirib, qayta urinib ko‘ring.`
    : e.code === 'NOT_STARTED'
      ? '⚠️ Stiker yuklash uchun bot bilan shaxsiy chatda /start bosilgan bo‘lishi kerak.'
      : e.code === 'EMOJI_NOT_ALLOWED'
        ? '⚠️ Telegram hozircha bu bot uchun Custom Emoji paket yaratishga ruxsat bermadi. Keyinroq urinib ko‘ring.'
        : '❌ Stikerni paketga qo‘shib bo‘lmadi. Birozdan so‘ng qayta urinib ko‘ring.';
}

/** Bir yoki bir nechta faylni foydalanuvchi paketiga qo‘shadi va bitta yakuniy xabar yuboradi. */
async function addAssetsToPack(
  ctx: Context,
  kind: PackKind,
  items: { file: Buffer; fileName: string; format: StickerFormat; emoji: string }[],
) {
  const user = await ensureDbUser(ctx);
  let last: { name: string; url: string; created: boolean } | null = null;
  let added = 0;
  for (const item of items) {
    try {
      last = await addToUserPack({ api: ctx.api, botUsername: BOT_USERNAME, user, kind, ...item });
      added++;
    } catch (err) {
      await ctx.reply(packErrorText(err, kind));
      break;
    }
  }
  if (!last) return;
  const what = kind === 'emoji' ? 'Custom Emoji paketingizga' : 'stiker paketingizga';
  await ctx.reply(
    `✅ <b>${added} ta</b> ${added > 1 ? 'stiker' : kind === 'emoji' ? 'emoji' : 'stiker'} ${what} qo‘shildi!` +
      `${last.created ? '\n🆕 Yangi paket yaratildi.' : ''}\n\n📛 Paket: <code>${last.name}</code>` +
      (kind === 'emoji' ? `\n\nℹ️ <i>Custom Emoji’lardan xabarlarda foydalanish uchun Telegram Premium kerak.</i>` : ''),
    {
      parse_mode: 'HTML',
      reply_markup: new InlineKeyboard()
        .url(kind === 'emoji' ? '😀 Emoji paketni ochish' : '📦 Paketni ochish', last.url)
        .success(),
    },
  );
}

async function addAssetToPack(ctx: Context, kind: PackKind, file: Buffer, fileName: string, format: StickerFormat) {
  await addAssetsToPack(ctx, kind, [{ file, fileName, format, emoji: kind === 'emoji' ? '⭐' : '🎨' }]);
}

/** Logotipdan 3 xil haqiqiy Telegram stiker (Logo, Belgi, Badge) yuboradi va boshqaruv tugmalarini ko‘rsatadi. */
async function sendStickerSet(ctx: Context, logoId: string, border: StickerBorder) {
  await ctx.replyWithChatAction('choose_sticker').catch(() => undefined);
  const logo = await prisma.logo.findUnique({ where: { id: logoId } });
  if (!logo) {
    await ctx.reply('❌ Logotip topilmadi.');
    return;
  }
  for (const item of STICKER_SET) {
    const asset = await getLogoStickerAsset(logoId, item.kind, border);
    if (asset) await ctx.replyWithSticker(new InputFile(asset.buffer, `${item.kind}.webp`), { emoji: item.emoji });
  }
  const user = await ensureDbUser(ctx);
  await ctx.reply(
    `🎟 <b>${escapeHtml(logo.brandName)}</b> — 3 xil stiker tayyor (${borderLabel(border)})!\n\n` +
      `🎨 <b>Logo</b> — to‘liq logotip\n⭐ <b>Belgi</b> — faqat ikonka, katta va aniq\n🏷 <b>Badge</b> — brend ranglaridagi dumaloq stiker\n\n` +
      `Kontur turini almashtiring yoki stikerlarni o‘z paketingizga qo‘shing 👇\n\n${premiumStatusText(user)}`,
    { parse_mode: 'HTML', reply_markup: stickerMenuKeyboard(logoId, border) },
  );
}

bot.callbackQuery(/^prem:(info|buy)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (ctx.match[1] === 'buy' && isAdmin(ctx.from?.id)) {
    await ctx.reply('👑 Siz administratorsiz — barcha Premium funksiyalar siz uchun bepul va muddatsiz. Stars to‘lash shart emas.');
    return;
  }
  if (ctx.match[1] === 'buy') await sendPremiumInvoice(ctx);
  else await showPremiumInfo(ctx);
});

// Stiker menyusi: darhol oq konturli 3 ta stiker
bot.callbackQuery(/^stk:m:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery('Stikerlar tayyorlanmoqda...');
  await sendStickerSet(ctx, ctx.match[1], 'white');
});

// Kontur turini almashtirish (neon — Premium)
bot.callbackQuery(/^stk:s:(.+):([nwg])$/, async (ctx) => {
  const [, logoId, b] = ctx.match;
  const border = parseBorder(b);
  if (border === 'neon') {
    await ctx.answerCallbackQuery();
    if (!(await requirePremium(ctx))) return;
  } else {
    await ctx.answerCallbackQuery('Stikerlar tayyorlanmoqda...');
  }
  await sendStickerSet(ctx, logoId, border);
});

// Eski xabarlardagi tugmalar uchun moslik (stk:f:<id>:<b>)
bot.callbackQuery(/^stk:f:(.+):([nwg])$/, async (ctx) => {
  await ctx.answerCallbackQuery('Stikerlar tayyorlanmoqda...');
  const border = parseBorder(ctx.match[2]);
  await sendStickerSet(ctx, ctx.match[1], border === 'neon' ? 'white' : border);
});

// .webp fayllarni hujjat sifatida yuklab olish (bepul)
bot.callbackQuery(/^stk:d:(.+):([nwg])$/, async (ctx) => {
  const [, logoId, b] = ctx.match;
  const border = parseBorder(b);
  await ctx.answerCallbackQuery('Fayllar tayyorlanmoqda...');
  if (border === 'neon' && !(await requirePremium(ctx))) return;
  for (const item of STICKER_SET) {
    const asset = await getLogoStickerAsset(logoId, item.kind, border);
    if (!asset) continue;
    const meta = await sharp(asset.buffer).metadata();
    const base = sanitizeFilename(asset.logo.brandName);
    await ctx.replyWithDocument(new InputFile(asset.buffer, `${base}-${item.kind}-sticker.webp`), {
      caption: `${item.emoji} <b>${item.label}</b> stiker · ${meta.width}×${meta.height} px · ${(asset.buffer.length / 1024).toFixed(1)} KB`,
      parse_mode: 'HTML',
    });
  }
});

// Shaxsiy stiker paketiga qo‘shish (Premium): l/i/b — bittasi, a — hammasi
bot.callbackQuery(/^stk:p:(.+):([liba]):([nwg])$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!(await requirePremium(ctx))) return;
  const [, logoId, which, b] = ctx.match;
  const border = parseBorder(b);
  const chosen = which === 'a' ? STICKER_SET : STICKER_SET.filter((x) => x.code === which);
  const items = [];
  for (const item of chosen) {
    const asset = await getLogoStickerAsset(logoId, item.kind, border);
    if (asset) items.push({ file: asset.buffer, fileName: `${item.kind}.webp`, format: 'static' as const, emoji: item.emoji });
  }
  if (!items.length) {
    await ctx.reply('❌ Logotip topilmadi.');
    return;
  }
  await addAssetsToPack(ctx, 'sticker', items);
});

// Eski xabarlardagi "Paketga qo‘shish" tugmasi uchun moslik
bot.callbackQuery(/^stk:p:([^:]+):([nwg])$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!(await requirePremium(ctx))) return;
  const asset = await getLogoStickerAsset(ctx.match[1], 'sticker', parseBorder(ctx.match[2]));
  if (!asset) {
    await ctx.reply('❌ Logotip topilmadi.');
    return;
  }
  await addAssetToPack(ctx, 'sticker', asset.buffer, 'sticker.webp', 'static');
});

// Custom Emoji (Premium) — faqat belgi, 100×100
bot.callbackQuery(/^stk:e:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!(await requirePremium(ctx))) return;
  const asset = await getLogoStickerAsset(ctx.match[1], 'emoji');
  if (!asset) {
    await ctx.reply('❌ Logotip topilmadi.');
    return;
  }
  const base = sanitizeFilename(asset.logo.brandName);
  await ctx.replyWithDocument(new InputFile(asset.buffer, `${base}-emoji-100.webp`), {
    caption: `😀 <b>${escapeHtml(asset.logo.brandName)}</b> — Custom Emoji (100×100 px, .webp)`,
    parse_mode: 'HTML',
  });
  await addAssetToPack(ctx, 'emoji', asset.buffer, 'emoji.webp', 'static');
});

// Animatsiyali stiker (.webm / .tgs) qabul qilish (Premium)
bot.callbackQuery(/^stk:a:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!(await requirePremium(ctx))) return;
  const s = getSession(ctx.from.id);
  s.step = 'await_anim_sticker';
  lastStickerLogo.set(ctx.from.id, ctx.match[1]);
  await ctx.reply(
    `🎞 <b>Animatsiyali stiker yuboring</b>\n\n` +
      `Fayl talablari (Telegram qoidalari):\n` +
      `• <b>.webm</b> (VP9, 512 px, ≤ 3 soniya, ≤ 256 KB)\n` +
      `• <b>.tgs</b> (Lottie, 512×512, ≤ 64 KB)\n\n` +
      `Faylni <b>hujjat (document)</b> sifatida yuboring — u stiker paketingizga qo‘shiladi.`,
    { parse_mode: 'HTML', reply_markup: new InlineKeyboard().text('❌ Bekor qilish', 'menu:home').danger() },
  );
});

// Tashqi webhookga yuborish
bot.callbackQuery(/^stk:x:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery('Yuborilmoqda...');
  try {
    const res = await pushStickerToWebhook({ logoId: ctx.match[1], telegramUserId: String(ctx.from.id), border: 'white' });
    await ctx.reply(res.sent ? '✅ Stiker tashqi servisga muvaffaqiyatli yuborildi.' : `⚠️ Tashqi servis javob bermadi (status: ${res.status ?? '—'}).`);
  } catch (err) {
    console.error('[Sticker webhook error]', err);
    await ctx.reply('❌ Tashqi servisga ulanib bo‘lmadi.');
  }
});

// ───────────────────────────── RANGNI O‘ZGARTIRISH ─────────────────────────────
const recolorTarget = new Map<number, string>();

function logoCaption(logo: { brandName: string; style: string; palette: string; primaryColor: string; secondaryColor: string; template: { name: string } }, title?: string) {
  return (
    `${title ?? '🎨'} <b>${escapeHtml(logo.brandName)}</b>\n` +
    `📐 Shablon: <i>${escapeHtml(logo.template.name)}</i>\n` +
    `🎭 Uslub: ${uzStyle(logo.style)} | Rang: ${uzPalette(logo.palette)} <code>${logo.primaryColor}</code> · <code>${logo.secondaryColor}</code>`
  );
}

function colorKeyboard(logoId: string) {
  const kb = new InlineKeyboard();
  const presets = PALETTES.filter((p) => p.id !== 'custom');
  presets.forEach((p, i) => {
    kb.text(`${p.emoji} ${p.uz}`, `clr:p:${logoId}:${p.id}`).style(paletteButtonStyle(p.id));
    if (i % 3 === 2) kb.row();
  });
  if (presets.length % 3) kb.row();
  kb.text('🔄 Ranglarni almashtirish', `clr:s:${logoId}`)
    .row()
    .text('🌈 Gradient', `clr:g:${logoId}:gradient`)
    .text('▪️ Bir rang', `clr:g:${logoId}:solid`)
    .text('◐ Ikki rang', `clr:g:${logoId}:duo`)
    .row()
    .text('✏️ O‘z rangimni yozaman (HEX)', `clr:c:${logoId}`)
    .primary()
    .row()
    .text('✅ Tayyor', `clr:b:${logoId}`)
    .success();
  return kb;
}

/** Rang o‘zgarishini qo‘llaydi va o‘sha xabardagi rasmni yangisi bilan almashtiradi. */
async function applyRecolor(ctx: Context, logoId: string, change: RecolorChange) {
  const updated = await recolorLogo(logoId, change);
  if (!updated) {
    await ctx.reply('❌ Rangni o‘zgartirib bo‘lmadi (logotip topilmadi yoki rang noto‘g‘ri).');
    return;
  }
  const preview = await buildChatPreviewPhoto(updated.svgData);
  const media = InputMediaBuilder.photo(new InputFile(preview, 'preview.png'), {
    caption: logoCaption(updated, '🎨 Yangi rang:') + `\n\n<i>Yana boshqa rang tanlang yoki “✅ Tayyor” ni bosing.</i>`,
    parse_mode: 'HTML',
  });
  try {
    await ctx.editMessageMedia(media, { reply_markup: colorKeyboard(updated.id) });
  } catch {
    await ctx.replyWithPhoto(new InputFile(preview, 'preview.png'), {
      caption: logoCaption(updated, '🎨 Yangi rang:'),
      parse_mode: 'HTML',
      reply_markup: colorKeyboard(updated.id),
    });
  }
}

bot.callbackQuery(/^clr:m:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery('Rangni tanlang 🎨');
  try {
    await ctx.editMessageReplyMarkup({ reply_markup: colorKeyboard(ctx.match[1]) });
  } catch {
    await ctx.reply('🎨 Yangi rangni tanlang:', { reply_markup: colorKeyboard(ctx.match[1]) });
  }
});

bot.callbackQuery(/^clr:p:(.+):([a-z]+)$/, async (ctx) => {
  await ctx.answerCallbackQuery('Rang o‘zgartirilmoqda...');
  await applyRecolor(ctx, ctx.match[1], { type: 'palette', paletteId: ctx.match[2] });
});

bot.callbackQuery(/^clr:s:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery('Ranglar almashtirilmoqda...');
  await applyRecolor(ctx, ctx.match[1], { type: 'swap' });
});

bot.callbackQuery(/^clr:g:(.+):(gradient|solid|duo)$/, async (ctx) => {
  await ctx.answerCallbackQuery('Uslub o‘zgartirilmoqda...');
  await applyRecolor(ctx, ctx.match[1], { type: 'mode', colorMode: ctx.match[2] as 'gradient' | 'solid' | 'duo' });
});

bot.callbackQuery(/^clr:c:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const s = getSession(ctx.from.id);
  s.step = 'await_recolor_hex';
  recolorTarget.set(ctx.from.id, ctx.match[1]);
  await ctx.reply(
    `✏️ <b>O‘z ranglaringizni yozing</b>\n\nAsosiy va qo‘shimcha HEX rang kodini bo‘sh joy bilan yuboring.\n` +
      `Masalan: <code>#e11d48 #f59e0b</code>\n\n💡 Rang kodini tanlash uchun: <i>Google’da “color picker” deb yozing.</i>`,
    { parse_mode: 'HTML', reply_markup: new InlineKeyboard().text('❌ Bekor qilish', `clr:x`).danger() },
  );
});

bot.callbackQuery('clr:x', async (ctx) => {
  await ctx.answerCallbackQuery('Bekor qilindi');
  getSession(ctx.from.id).step = 'idle';
  recolorTarget.delete(ctx.from.id);
});

bot.callbackQuery(/^clr:b:(.+)$/, async (ctx) => {
  const logo = await prisma.logo.findUnique({ where: { id: ctx.match[1] }, include: { template: true } });
  await ctx.answerCallbackQuery(logo ? '✅ Saqlandi — “Mening logotiplarim”da bor' : 'Logotip topilmadi');
  if (!logo) return;
  try {
    await ctx.editMessageCaption({
      caption: logoCaption(logo, '✅') + `\n\n💡 <i>Yuklab olish yoki stiker yasash uchun pastdagi tugmalarni bosing:</i>`,
      parse_mode: 'HTML',
      reply_markup: logoActionKeyboard(logo.id, logo.isFavorite),
    });
  } catch {
    await ctx.editMessageReplyMarkup({ reply_markup: logoActionKeyboard(logo.id, logo.isFavorite) }).catch(() => undefined);
  }
});

bot.on('message:document', async (ctx, next) => {
  const s = getSession(ctx.from.id);
  if (s.step !== 'await_anim_sticker') return next();
  const doc = ctx.message.document;
  const name = (doc.file_name || '').toLowerCase();
  const format: StickerFormat | null = name.endsWith('.webm') || doc.mime_type === 'video/webm'
    ? 'video'
    : name.endsWith('.tgs') || doc.mime_type === 'application/x-tgsticker'
      ? 'animated'
      : null;
  if (!format) {
    await ctx.reply('⚠️ Faqat .webm yoki .tgs fayl qabul qilinadi.');
    return;
  }
  const limit = format === 'video' ? 256 * 1024 : 64 * 1024;
  if ((doc.file_size ?? 0) > limit) {
    await ctx.reply(`⚠️ Fayl juda katta. Maksimum: ${limit / 1024} KB.`);
    return;
  }
  s.step = 'idle';
  if (!(await requirePremium(ctx))) return;
  const file = await ctx.getFile();
  const res = await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`);
  if (!res.ok) {
    await ctx.reply('❌ Faylni yuklab bo‘lmadi.');
    return;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await addAssetToPack(ctx, 'sticker', buf, format === 'video' ? 'sticker.webm' : 'sticker.tgs', format);
});

// ───────────────────────────── MY LOGOS HELPER ─────────────────────────────
async function showUserLogosPage(ctx: Context, userId: string, page: number, edit: boolean) {
  const perPage = 5;
  const [total, items] = await Promise.all([
    prisma.logo.count({ where: { userId } }),
    prisma.logo.findMany({
      where: { userId },
      include: { template: true },
      orderBy: { createdAt: 'desc' },
      skip: page * perPage,
      take: perPage,
    }),
  ]);

  if (total === 0) {
    const emptyText =
      `📁 <b>Sizda hali saqlangan logotiplar yo‘q.</b>\n\n` +
      `Birinchi professional logotipingizni hoziroq yarating!`;
    const kb = new InlineKeyboard()
      .text('✨ Logotip yaratish', 'menu:create')
      .success()
      .row()
      .text('🏠 Asosiy menyu', 'menu:home');
    if (edit && ctx.callbackQuery?.message && 'text' in ctx.callbackQuery.message && ctx.callbackQuery.message.text) {
      await ctx.editMessageText(emptyText, { parse_mode: 'HTML', reply_markup: kb });
    } else {
      await ctx.reply(emptyText, { parse_mode: 'HTML', reply_markup: kb });
    }
    return;
  }

  const totalPages = Math.ceil(total / perPage);
  const kb = new InlineKeyboard();
  items.forEach((logo, idx) => {
    const heart = logo.isFavorite ? '❤️ ' : '🔹 ';
    kb.text(
      `${heart}${page * perPage + idx + 1}. ${logo.brandName} (${uzStyle(logo.style)})`,
      `view:${logo.id}`,
    ).row();
  });

  if (totalPages > 1) {
    if (page > 0) kb.text('⬅️ Oldingi', `my:page:${page - 1}`);
    kb.text(`${page + 1}/${totalPages}`, 'noop');
    if (page < totalPages - 1) kb.text('Keyingi ➡️', `my:page:${page + 1}`);
    kb.row();
  }
  kb.text('✨ Yangi logotip', 'menu:create').success().text('🏠 Menyuga', 'menu:home');

  const msg =
    `📁 <b>Mening logotiplarim</b> (Jami: <b>${total}</b> ta)\n\n` +
    `Ko‘rish, shaffof PNG yuklab olish yoki SVG formatga o‘girish uchun quyidagi logotiplardan birini tanlang:`;

  if (edit && ctx.callbackQuery?.message && 'text' in ctx.callbackQuery.message && ctx.callbackQuery.message.text) {
    await ctx.editMessageText(msg, { parse_mode: 'HTML', reply_markup: kb });
  } else {
    await ctx.reply(msg, { parse_mode: 'HTML', reply_markup: kb });
  }
}

// ───────────────────────────── INLINE CALLBACK HANDLERS ─────────────────────────────
bot.on('callback_query:data', async (ctx) => {
  const data = ctx.callbackQuery.data;
  const tgId = ctx.from.id;
  const s = getSession(tgId);

  if (data === 'noop') {
    await ctx.answerCallbackQuery();
    return;
  }

  if (data === 'menu:home') {
    await ctx.answerCallbackQuery();
    await sendWelcome(ctx, true);
    return;
  }

  if (data === 'menu:help') {
    await ctx.answerCallbackQuery();
    const helpText =
      `ℹ️ <b>LogoMaker Bot qo‘llanmasi</b>\n\n` +
      `1️⃣ <b>✨ Logotip yaratish</b> tugmasini bosing.\n` +
      `2️⃣ Brend nomi va qisqa tavsifni yozing.\n` +
      `3️⃣ Soha, ranglar palitrasi va uslubni tanlang.\n` +
      `4️⃣ Bot sizga <b>4 xil original logotip</b> taqdim etadi.\n` +
      `5️⃣ Har bir logotip ostida:\n` +
      `   • <b>📥 PNG yuklab olish</b> — orqa foni 100% shaffof (transparent), yuqori sifatli (1024×1024 yoki 2048×2048) PNG fayl yuboradi.\n` +
      `   • <b>✒️ SVG formatga o‘girish</b> — istalgan o‘lchamda sifatini yo‘qotmaydigan haqiqiy vektorli <code>.svg</code> fayl yuboradi.\n` +
      `   • <b>🎟 Stiker / 😀 Emoji</b> — 512×512 .webp stiker (bepul), shaxsiy Sticker Pack va Custom Emoji (💎 Premium, /premium).\n\n` +
      `🌐 Veb-platforma manzili: ${WEB_URL}`;
    const kb = new InlineKeyboard()
      .text('✨ Logotip yaratish', 'menu:create')
      .success()
      .row()
      .text('🏠 Asosiy menyu', 'menu:home');
    if (ctx.callbackQuery.message && 'text' in ctx.callbackQuery.message && ctx.callbackQuery.message.text) {
      await ctx.editMessageText(helpText, { parse_mode: 'HTML', reply_markup: kb });
    } else {
      await ctx.reply(helpText, { parse_mode: 'HTML', reply_markup: kb });
    }
    return;
  }

  if (data === 'menu:link') {
    await ctx.answerCallbackQuery();
    s.step = 'await_link_code';
    const txt =
      `🔗 <b>Veb-sayt bilan sinxronlash</b>\n\n` +
      `Veb-saytdagi <b>Profile</b> bo‘limidan (${WEB_URL}/profile) olingan 6 xonali sinxronlash kodini yozib yuboring:`;
    const kb = new InlineKeyboard().text('🏠 Asosiy menyu', 'menu:home');
    if (ctx.callbackQuery.message && 'text' in ctx.callbackQuery.message && ctx.callbackQuery.message.text) {
      await ctx.editMessageText(txt, { parse_mode: 'HTML', reply_markup: kb });
    } else {
      await ctx.reply(txt, { parse_mode: 'HTML', reply_markup: kb });
    }
    return;
  }

  // Step 1: Start Create Logo Wizard
  if (data === 'menu:create') {
    await ctx.answerCallbackQuery();
    s.step = 'await_brand';
    const prompt =
      `✏️ <b>1-qadam (5 tadan): Brend nomini kiriting</b>\n\n` +
      `Logotipda yoziladigan brend yoki loyiha nomini yuboring (masalan: <i>NovaPulse</i>, <i>Zamin Cafe</i>, <i>Aurelia</i>):`;
    const kb = new InlineKeyboard().text('❌ Bekor qilish', 'menu:home').danger();
    if (ctx.callbackQuery.message && 'text' in ctx.callbackQuery.message && ctx.callbackQuery.message.text) {
      await ctx.editMessageText(prompt, { parse_mode: 'HTML', reply_markup: kb });
    } else {
      await ctx.reply(prompt, { parse_mode: 'HTML', reply_markup: kb });
    }
    return;
  }

  // Skip description
  if (data === 'desc:skip') {
    await ctx.answerCallbackQuery();
    s.description = '';
    s.step = 'idle';
    await ctx.editMessageText(
      `🏷 <b>3-qadam (5 tadan): Brend sohasini (kategoriyani) tanlang</b>\n` +
        `Brend: <b>${escapeHtml(s.brandName)}</b>`,
      { parse_mode: 'HTML', reply_markup: categoryKeyboard(0) },
    );
    return;
  }

  // Category pagination
  if (data.startsWith('catpage:')) {
    await ctx.answerCallbackQuery();
    const page = Number(data.split(':')[1] || 0);
    await ctx.editMessageText(
      `🏷 <b>3-qadam (5 tadan): Brend sohasini (kategoriyani) tanlang</b>\n` +
        `Brend: <b>${escapeHtml(s.brandName || 'LogoMaker')}</b>`,
      { parse_mode: 'HTML', reply_markup: categoryKeyboard(page) },
    );
    return;
  }

  // Category chosen → ask Color Palette
  if (data.startsWith('cat:')) {
    await ctx.answerCallbackQuery();
    const catId = data.slice(4) as IndustryId;
    if (INDUSTRIES.some((i) => i.id === catId)) {
      s.industry = catId;
    }
    await ctx.editMessageText(
      `🎨 <b>4-qadam (5 tadan): Ranglar palitrasini tanlang</b>\n` +
        `Brend: <b>${escapeHtml(s.brandName)}</b> | Soha: <b>${uzIndustry(s.industry)}</b>`,
      { parse_mode: 'HTML', reply_markup: paletteKeyboard() },
    );
    return;
  }

  if (data === 'back:pal') {
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(
      `🎨 <b>4-qadam (5 tadan): Ranglar palitrasini tanlang</b>\n` +
        `Brend: <b>${escapeHtml(s.brandName)}</b>`,
      { parse_mode: 'HTML', reply_markup: paletteKeyboard() },
    );
    return;
  }

  // Palette chosen → either ask custom hex or ask Logo Style
  if (data.startsWith('pal:')) {
    await ctx.answerCallbackQuery();
    const palId = data.slice(4) as PaletteId;
    const preset = PALETTES.find((p) => p.id === palId);
    if (!preset) return;

    s.palette = palId;
    if (palId === 'custom') {
      s.step = 'await_custom_colors';
      await ctx.editMessageText(
        `🎨 <b>Maxsus ranglarni kiriting</b>\n\n` +
          `Asosiy va qo‘shimcha HEX rang kodlarini bo‘sh joy bilan yozib yuboring.\n` +
          `Masalan: <code>#8b5cf6 #06b6d4</code>`,
        {
          parse_mode: 'HTML',
          reply_markup: new InlineKeyboard().text('⬅️ Tayyor palitraga qaytish', 'back:pal'),
        },
      );
      return;
    }

    s.primaryColor = preset.primary;
    s.secondaryColor = preset.secondary;
    await ctx.editMessageText(
      `✨ <b>5-qadam (5 tadan): Logotip uslubini tanlang</b>\n` +
        `Brend: <b>${escapeHtml(s.brandName)}</b> | Rang: <b>${preset.uz}</b>`,
      { parse_mode: 'HTML', reply_markup: styleKeyboard() },
    );
    return;
  }

  // Style chosen → Generate 4 variations!
  if (data.startsWith('sty:')) {
    await ctx.answerCallbackQuery('Logotiplar tayyorlanmoqda...');
    const styId = data.slice(4) as StyleId;
    if (STYLES.some((st) => st.id === styId)) {
      s.style = styId;
    }
    if (!s.brandName) s.brandName = 'LogoMaker';
    await runTelegramGeneration(ctx, s);
    return;
  }

  // Regenerate batch with current draft
  if (data === 'gen:again') {
    await ctx.answerCallbackQuery('Yangi variantlar yaratilmoqda...');
    if (!s.brandName) {
      await ctx.reply('Iltimos, avval brend nomini kiriting:', {
        reply_markup: new InlineKeyboard().text('✨ Logotip yaratish', 'menu:create')
      .success(),
      });
      return;
    }
    await runTelegramGeneration(ctx, s);
    return;
  }

  // My Logos pagination
  if (data.startsWith('my:page:')) {
    await ctx.answerCallbackQuery();
    const page = Math.max(0, Number(data.split(':')[2] || 0));
    const user = await ensureDbUser(ctx);
    await showUserLogosPage(ctx, user.id, page, true);
    return;
  }

  // View a single saved logo from My Logos
  if (data.startsWith('view:')) {
    await ctx.answerCallbackQuery('Logotip yuklanmoqda...');
    const logoId = data.slice(5);
    const logo = await prisma.logo.findUnique({
      where: { id: logoId },
      include: { template: true },
    });
    if (!logo) {
      await ctx.reply('❌ Logotip topilmadi.');
      return;
    }
    const preview = await buildChatPreviewPhoto(logo.svgData);
    await ctx.replyWithPhoto(new InputFile(preview, 'preview.png'), {
      caption:
        `🎨 <b>${escapeHtml(logo.brandName)}</b>\n` +
        `📐 Shablon: <i>${escapeHtml(logo.template.name)}</i>\n` +
        `🎭 Uslub: ${uzStyle(logo.style)} | Soha: ${uzIndustry(logo.industry)}\n` +
        `📅 Sana: ${logo.createdAt.toLocaleDateString()}`,
      parse_mode: 'HTML',
      reply_markup: logoActionKeyboard(logo.id, logo.isFavorite),
    });
    return;
  }

  // Toggle favorite
  if (data.startsWith('fav:')) {
    const logoId = data.slice(4);
    const logo = await prisma.logo.findUnique({ where: { id: logoId } });
    if (!logo) {
      await ctx.answerCallbackQuery({ text: 'Logotip topilmadi', show_alert: true });
      return;
    }
    const updated = await prisma.logo.update({
      where: { id: logoId },
      data: { isFavorite: !logo.isFavorite },
    });
    await ctx.answerCallbackQuery(
      updated.isFavorite ? '❤️ Sevimlilarga saqlandi!' : 'Sevimlilardan olib tashlandi',
    );
    try {
      await ctx.editMessageReplyMarkup({
        reply_markup: logoActionKeyboard(updated.id, updated.isFavorite),
      });
    } catch {
      /* ignore if unchanged */
    }
    return;
  }

  // Download Transparent PNG (as uncompressed Document so Telegram preserves 100% RGBA alpha transparency!)
  if (data.startsWith('dl:png:')) {
    const parts = data.split(':');
    const logoId = parts[2];
    const size = Number(parts[3] || 1024) === 2048 ? 2048 : 1024;
    await ctx.answerCallbackQuery(`Shaffof ${size}×${size} PNG tayyorlanmoqda...`);

    const result = await getOrRenderLogoPng(logoId, size);
    if (!result) {
      await ctx.reply('❌ Logotip topilmadi.');
      return;
    }
    const base = sanitizeFilename(result.logo.brandName);
    await ctx.replyWithDocument(
      new InputFile(result.buffer, `${base}-${size}px-transparent.png`),
      {
        caption:
          `📥 <b>${escapeHtml(result.logo.brandName)}</b> — Shaffof fonli PNG\n` +
          `📐 O‘lchami: <b>${size}×${size} px</b> (orqa fonsiz, yuqori tiniqlikda)`,
        parse_mode: 'HTML',
      },
    );
    return;
  }

  // Convert to SVG & send real .svg vector file
  if (data.startsWith('dl:svg:')) {
    const logoId = data.slice(7);
    await ctx.answerCallbackQuery('SVG vektor faylga o‘girilmoqda...');

    const result = await getConvertedLogoSvg(logoId, 'path');
    if (!result) {
      await ctx.reply('❌ Logotip topilmadi.');
      return;
    }
    const base = sanitizeFilename(result.logo.brandName);
    const svgBuffer = Buffer.from(result.svg, 'utf8');
    await ctx.replyWithDocument(new InputFile(svgBuffer, `${base}-vector.svg`), {
      caption:
        `✒️ <b>${escapeHtml(result.logo.brandName)}</b> — Haqiqiy vektorli SVG fayl\n` +
        `✅ Shaffof fonli, istalgan o‘lchamda sifatini yo‘qotmaydi (Figma, CorelDraw, Adobe Illustrator uchun tayyor).`,
      parse_mode: 'HTML',
    });
    return;
  }

  await ctx.answerCallbackQuery();
});

// ───────────────────────────── TEXT INPUT WIZARD HANDLER ─────────────────────────────
bot.on('message:text', async (ctx) => {
  const text = ctx.message.text.trim();
  if (text.startsWith('/')) return;

  const user = await ensureDbUser(ctx);
  const s = getSession(ctx.from.id);

  if (s.step === 'await_link_code') {
    s.step = 'idle';
    const ok = await claimLinkCodeForTelegram(text, user.id);
    if (ok) {
      await ctx.reply(
        `✅ <b>Hisoblar muvaffaqiyatli birlashtirildi!</b> Veb-saytdagi va botdagi logotiplaringiz endi bitta joyda saqlanadi.`,
        { parse_mode: 'HTML', reply_markup: mainMenuKeyboard(ctx.from?.id) },
      );
    } else {
      await ctx.reply(
        `❌ Kod topilmadi yoki muddati tugagan. Veb-saytning Profile sahifasidan yangi kod olib qayta urinib ko‘ring.`,
        { reply_markup: mainMenuKeyboard(ctx.from?.id) },
      );
    }
    return;
  }

  if (s.step === 'await_brand') {
    if (text.length < 1 || text.length > LIMITS.brandName) {
      await ctx.reply(
        `⚠️ Brend nomi 1 tadan ${LIMITS.brandName} tagacha belgidan iborat bo‘lishi kerak. Qaytadan kiriting:`,
      );
      return;
    }
    s.brandName = text;
    s.step = 'await_desc';
    await ctx.reply(
      `📝 <b>2-qadam (5 tadan): Brend tavsifi yoki shiorini kiriting</b>\n` +
        `Brend nomi: <b>${escapeHtml(s.brandName)}</b>\n\n` +
        `Qisqa shior yozing (masalan: <i>Raqamli texnologiyalar markazi</i>) yoki o‘tkazib yuboring:`,
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard()
          .text('⏭ O‘tkazib yuborish', 'desc:skip')
          .row()
          .text('🏠 Asosiy menyu', 'menu:home'),
      },
    );
    return;
  }

  if (s.step === 'await_desc') {
    s.description = text.slice(0, LIMITS.description);
    s.step = 'idle';
    await ctx.reply(
      `🏷 <b>3-qadam (5 tadan): Brend sohasini (kategoriyani) tanlang</b>\n` +
        `Brend: <b>${escapeHtml(s.brandName)}</b>\n` +
        `Shior: <i>${escapeHtml(s.description)}</i>`,
      { parse_mode: 'HTML', reply_markup: categoryKeyboard(0) },
    );
    return;
  }

  if (s.step === 'await_recolor_hex') {
    const logoId = recolorTarget.get(ctx.from.id);
    const parts = text.split(/[\s,;]+/).filter(Boolean).map((x) => (x.startsWith('#') ? x : `#${x}`));
    const c1 = parts[0] || '';
    const c2 = parts[1] || c1;
    if (!logoId || !HEX_RE.test(c1) || !HEX_RE.test(c2)) {
      await ctx.reply('⚠️ Rang kodi noto‘g‘ri. 6 xonali HEX kod yuboring, masalan: <code>#e11d48 #f59e0b</code>', { parse_mode: 'HTML' });
      return;
    }
    s.step = 'idle';
    recolorTarget.delete(ctx.from.id);
    const updated = await recolorLogo(logoId, { type: 'custom', primary: c1, secondary: c2 });
    if (!updated) {
      await ctx.reply('❌ Logotip topilmadi.');
      return;
    }
    const preview = await buildChatPreviewPhoto(updated.svgData);
    await ctx.replyWithPhoto(new InputFile(preview, 'preview.png'), {
      caption: logoCaption(updated, '🎨 Yangi rang:') + `\n\n<i>Yana boshqa rang tanlang yoki “✅ Tayyor” ni bosing.</i>`,
      parse_mode: 'HTML',
      reply_markup: colorKeyboard(updated.id),
    });
    return;
  }

  if (s.step === 'await_custom_colors') {
    const parts = text.split(/[\s,;]+/).filter(Boolean);
    const c1 = parts[0]?.startsWith('#') ? parts[0] : `#${parts[0] || ''}`;
    const c2 = parts[1] ? (parts[1].startsWith('#') ? parts[1] : `#${parts[1]}`) : c1;
    if (!HEX_RE.test(c1) || !HEX_RE.test(c2)) {
      await ctx.reply(
        `⚠️ Rang kodi noto‘g‘ri formatda. Iltimos, 6 xonali HEX kod yuboring.\nMasalan: <code>#7c3aed #3b82f6</code>`,
        { parse_mode: 'HTML' },
      );
      return;
    }
    s.primaryColor = c1;
    s.secondaryColor = c2;
    s.palette = 'custom';
    s.step = 'idle';

    await ctx.reply(
      `✨ <b>5-qadam (5 tadan): Logotip uslubini tanlang</b>\n` +
        `Brend: <b>${escapeHtml(s.brandName)}</b> | Ranglar: <code>${c1}</code> & <code>${c2}</code>`,
      { parse_mode: 'HTML', reply_markup: styleKeyboard() },
    );
    return;
  }

  // Convenience shortcut: if user types a brand name while idle, offer to generate with it immediately
  s.brandName = text.slice(0, LIMITS.brandName);
  s.step = 'await_desc';
  await ctx.reply(
    `✨ <b>“${escapeHtml(s.brandName)}”</b> brendi uchun logotip yaratishni boshlaymiz!\n\n` +
      `📝 Qisqa tavsif yoki shior yozing (yoki o‘tkazib yuboring):`,
    {
      parse_mode: 'HTML',
      reply_markup: new InlineKeyboard()
        .text('⏭ O‘tkazib yuborish', 'desc:skip')
        .row()
        .text('🏠 Asosiy menyu', 'menu:home'),
    },
  );
});

bot.catch((err) => {
  console.error('[LogoMaker Bot Error]', err.error);
});

async function start() {
  await ensureTemplatesSynced();
  const publicCommands = [
    { command: 'start', description: 'Asosiy menyu va logotip yaratish' },
    { command: 'mylogos', description: 'Mening saqlangan logotiplarim' },
    { command: 'link', description: 'Veb-sayt hisobini ulash (/link KOD)' },
    { command: 'premium', description: '💎 Premium: Sticker Pack va Custom Emoji' },
  ];
  await bot.api.setMyCommands(publicCommands);
  // Adminlar o‘z chatida qo‘shimcha buyruqlarni ko‘radi
  for (const adminId of getAdminIds()) {
    if (!/^\d+$/.test(adminId)) continue;
    try {
      await bot.api.setMyCommands(
        [
          ...publicCommands,
          { command: 'admin', description: '👑 Admin panel' },
          { command: 'id', description: '🆔 Mening Telegram ID im' },
        ],
        { scope: { type: 'chat', chat_id: Number(adminId) } },
      );
    } catch (e) {
      console.warn('[Admin] buyruqlar o‘rnatilmadi:', adminId, (e as Error).message);
    }
  }

  process.once('SIGINT', () => bot.stop());
  process.once('SIGTERM', () => bot.stop());

  const me = await bot.api.getMe();
  BOT_USERNAME = me.username || BOT_USERNAME;
  console.log(`✅ LogoMaker Telegram Bot (@${me.username}) Uzbek tilida ishga tushdi!`);
  await bot.start();
}

start().catch((err) => {
  console.error('Bot ishga tushmadi:', err);
  process.exit(1);
});
