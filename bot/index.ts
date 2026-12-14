/**
 * LogoMaker — Uzbek Telegram Bot (`npm run bot`)
 *
 * Connected directly to the shared Prisma SQLite database, the 42-template SVG
 * generation engine, Sharp transparent PNG exporter, and SVG vector converter.
 */
import 'dotenv/config';
import { Bot, InlineKeyboard, InputFile, type Context } from 'grammy';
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
import { sanitizeFilename } from '../src/lib/export';
import {
  checkRateLimit,
  claimLinkCodeForTelegram,
  createLogoGeneration,
  ensureTemplatesSynced,
  getConvertedLogoSvg,
  getOrCreateTelegramUser,
  getOrRenderLogoPng,
} from '../src/lib/logo-service';
import { prisma } from '../src/lib/prisma';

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

type WizardStep = 'idle' | 'await_brand' | 'await_desc' | 'await_custom_colors' | 'await_link_code';

interface DraftSession {
  step: WizardStep;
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

function mainMenuKeyboard() {
  const kb = new InlineKeyboard()
    .text('✨ Logotip yaratish', 'menu:create')
    .row()
    .text('📁 Mening logotiplarim', 'my:page:0')
    .text('🔗 Veb-saytga ulash', 'menu:link')
    .row()
    .text("ℹ️ Ma'lumot va yordam", 'menu:help');

  if (IS_HTTPS_WEB) {
    kb.row().url('🌐 Veb-platformani ochish', WEB_URL);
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
    kb.text(`${p.emoji} ${p.uz}`, `pal:${p.id}`);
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
    .row()
    .text('✒️ SVG formatga o‘girish', `dl:svg:${logoId}`)
    .text('💎 HD PNG (2048px)', `dl:png:${logoId}:2048`)
    .row()
    .text(isFavorite ? '❤️ Sevimlilarda' : '🤍 Sevimlilarga saqlash', `fav:${logoId}`);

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
async function buildChatPreviewPhoto(transparentPng: Buffer): Promise<Buffer> {
  const resized = await sharp(transparentPng)
    .resize({ width: 760, height: 760, fit: 'inside' })
    .png()
    .toBuffer();

  return sharp({
    create: {
      width: 900,
      height: 900,
      channels: 4,
      background: { r: 248, g: 250, b: 252, alpha: 1 },
    },
  })
    .composite([{ input: resized, gravity: 'center' }])
    .png()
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
    await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: mainMenuKeyboard() });
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: mainMenuKeyboard() });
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
      const pngResult = await getOrRenderLogoPng(logo.id, 1024);
      if (!pngResult) continue;

      const previewBuf = await buildChatPreviewPhoto(pngResult.buffer);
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
      .row()
      .text('✨ Yangi brend yaratish', 'menu:create')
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
      { reply_markup: mainMenuKeyboard() },
    );
  }
}

const bot = new Bot(BOT_TOKEN);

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
      { parse_mode: 'HTML', reply_markup: mainMenuKeyboard() },
    );
  } else {
    await ctx.reply(
      `❌ Kod noto‘g‘ri yoki muddati tugagan. Veb-saytdagi Profile bo‘limidan yangi kod olib qayta urinib ko‘ring.`,
      { reply_markup: mainMenuKeyboard() },
    );
  }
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
  kb.text('✨ Yangi logotip', 'menu:create').text('🏠 Menyuga', 'menu:home');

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
      `   • <b>✒️ SVG formatga o‘girish</b> — istalgan o‘lchamda sifatini yo‘qotmaydigan haqiqiy vektorli <code>.svg</code> fayl yuboradi.\n\n` +
      `🌐 Veb-platforma manzili: ${WEB_URL}`;
    const kb = new InlineKeyboard()
      .text('✨ Logotip yaratish', 'menu:create')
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
    const kb = new InlineKeyboard().text('❌ Bekor qilish', 'menu:home');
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
        reply_markup: new InlineKeyboard().text('✨ Logotip yaratish', 'menu:create'),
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
    const pngResult = await getOrRenderLogoPng(logo.id, 1024);
    if (!pngResult) return;
    const preview = await buildChatPreviewPhoto(pngResult.buffer);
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
        { parse_mode: 'HTML', reply_markup: mainMenuKeyboard() },
      );
    } else {
      await ctx.reply(
        `❌ Kod topilmadi yoki muddati tugagan. Veb-saytning Profile sahifasidan yangi kod olib qayta urinib ko‘ring.`,
        { reply_markup: mainMenuKeyboard() },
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
  await bot.api.setMyCommands([
    { command: 'start', description: 'Asosiy menyu va logotip yaratish' },
    { command: 'mylogos', description: 'Mening saqlangan logotiplarim' },
    { command: 'link', description: 'Veb-sayt hisobini ulash (/link KOD)' },
  ]);

  process.once('SIGINT', () => bot.stop());
  process.once('SIGTERM', () => bot.stop());

  const me = await bot.api.getMe();
  console.log(`✅ LogoMaker Telegram Bot (@${me.username}) Uzbek tilida ishga tushdi!`);
  await bot.start();
}

start().catch((err) => {
  console.error('Bot ishga tushmadi:', err);
  process.exit(1);
});
