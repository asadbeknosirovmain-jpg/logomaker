/**
 * SVG sifati va Sticker / Custom Emoji konvertatsiyasi testi (`npm run test:sticker`).
 *
 * 1. Clean Vector: viewBox 1024, geometricPrecision, filtr/blur/base64 yo‘q.
 * 2. PNG tiniqligi: shaffof fon + yarim-shaffof (xira) chet piksellar ulushi past.
 * 3. Stiker: 512×512 WEBP, alfa kanal, <= 512 KB (kontursiz / oq / neon).
 * 4. Custom Emoji: 100×100 WEBP.
 * 5. Paket nomi, deep-link, webhook imzosi, Bot API oqimi (mock).
 * 6. Premium: muddat berish/uzaytirish, Stars to‘lovi idempotentligi (SQLite).
 *
 * Namuna fayllar: storage/test-output/
 */
import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { generateLogos, renderStickerArt, renderVariant, type LogoInput } from '../src/lib/engine';
import { createLogoGeneration, recolorLogo } from '../src/lib/logo-service';
import { convertLogoToSvg, getStorageRoot, renderSvgToSquarePng, renderTransparentPngBuffer } from '../src/lib/export';
import { grantPremium, isPremiumActive, recordStarsPayment } from '../src/lib/premium';
import { prisma } from '../src/lib/prisma';
import { renderCustomEmojiWebp, renderStickerWebp, STICKER_MAX_BYTES } from '../src/lib/sticker';
import { externalStickerDeepLink, signPayload } from '../src/lib/sticker-bridge';
import { stripBlurAndRaster, toSquareSvg } from '../src/lib/svg-quality';
import { addToUserPack, buildPackName } from '../src/lib/telegram-stickers';

const input: LogoInput = {
  brandName: 'NovaPulse',
  description: 'Cloud Intelligence Studio',
  industry: 'technology',
  style: 'modern',
  palette: 'purple',
  primaryColor: '#7c3aed',
  secondaryColor: '#06b6d4',
  iconPreference: 'auto',
  typography: 'auto',
};

/** Tiniqlik: alfa kanal gradient energiyasi (qo‘shni piksellar farqi kvadratlari o‘rtachasi). Xiralik uni kamaytiradi. */
async function sharpness(png: Buffer): Promise<number> {
  const { data, info } = await sharp(png).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  let sum = 0;
  let n = 0;
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const i = y * w + x;
      const gx = data[i + 1] - data[i];
      const gy = data[i + w] - data[i];
      const g = gx * gx + gy * gy;
      if (g > 0) {
        sum += g;
        n++;
      }
    }
  }
  return sum / Math.max(1, n);
}

/** Eski (o‘zgarishdan oldingi) PNG pipeline — solishtirish uchun: density 300 + trim + qayta kattalashtirish. */
async function legacyPng(svg: string, size: number): Promise<Buffer> {
  const innerMax = Math.round(size * 0.84);
  const fitted = await sharp(Buffer.from(svg), { density: 300 }).resize({ width: innerMax, height: innerMax, fit: 'inside' }).png().toBuffer();
  const trimmed = await sharp(await sharp(fitted).trim().png().toBuffer()).resize({ width: innerMax, height: innerMax, fit: 'inside' }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: trimmed, gravity: 'center' }])
    .png()
    .toBuffer();
}

async function run() {
  const out = path.join(getStorageRoot(), 'test-output');
  await fs.mkdir(out, { recursive: true });
  const batch = generateLogos(input, { count: 4, seed: 20261219 });

  console.log('1) Clean Vector SVG...');
  for (const logo of batch.logos) {
    assert.match(logo.svg, /shape-rendering="geometricPrecision"/);
    assert.match(logo.svg, /text-rendering="geometricPrecision"/);
    const sq = convertLogoToSvg(JSON.stringify({ input, variant: logo.params }), logo.svg, 'path');
    assert.match(sq, /viewBox="0 0 1024 1024"/);
    assert.doesNotMatch(sq, /feGaussianBlur|<filter|<image|base64/i);
    const meta = await sharp(Buffer.from(sq)).metadata();
    assert.equal(meta.width, 1024);
    assert.equal(meta.height, 1024);
  }
  const dirty =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><defs><filter id="b"><feGaussianBlur stdDeviation="4"/></filter></defs>' +
    '<image href="data:image/png;base64,AAAA" width="10" height="10"/><rect width="200" height="100" fill="#f00" filter="url(#b)"/></svg>';
  const cleaned = toSquareSvg(dirty);
  assert.doesNotMatch(cleaned, /filter|feGaussianBlur|<image|base64/);
  assert.match(cleaned, /<rect /);
  assert.doesNotMatch(stripBlurAndRaster(dirty), /filter=/);
  const textSvg = renderVariant(input, batch.logos[0].params, 'text').svg;
  assert.match(textSvg, /text-anchor="middle"|<text x=/);
  assert.match(textSvg, /font-family="'[^"]+', [^"]*sans-serif|serif|cursive/);
  await fs.writeFile(path.join(out, 'logo-clean.svg'), convertLogoToSvg(null, batch.logos[0].svg));
  console.log('   ✔ viewBox 1024, geometricPrecision, blur/raster yo‘q, font fallback bor.');

  console.log('2) Tiniq shaffof PNG (1024 va 2048)...');
  for (const size of [1024, 2048]) {
    const png = await renderTransparentPngBuffer(batch.logos[0].svg, size);
    const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, size);
    assert.equal(info.channels, 4);
    assert.equal(data[3], 0, 'burchak shaffof bo‘lishi kerak');
    // Bir xil geometriya: bizning pipeline (trim:false) vs librsvg ning to‘g‘ridan-to‘g‘ri vektor rasterizatsiyasi
    const square = toSquareSvg(batch.logos[0].svg, { size, margin: 0.08 });
    const ours = await renderSvgToSquarePng(square, { size, margin: 0, trim: false });
    const direct = await sharp(Buffer.from(square), { density: 72 }).png().toBuffer();
    const sOurs = await sharpness(ours);
    const sDirect = await sharpness(direct);
    const sNew = await sharpness(png);
    const sLegacy = await sharpness(await legacyPng(batch.logos[0].svg, size));
    const sBlur = await sharpness(await sharp(png).blur(2).png().toBuffer());
    console.log(
      `   ${size}px tiniqlik — yangi: ${sNew.toFixed(0)}, eski pipeline: ${sLegacy.toFixed(0)}, ` +
        `to‘g‘ridan vektor: ${sDirect.toFixed(0)} (bizniki: ${sOurs.toFixed(0)}), xira namuna: ${sBlur.toFixed(0)}`,
    );
    assert.ok(sOurs >= sDirect * 0.85, `render vektordan sezilarli xira: ${sOurs} < ${sDirect}`);
    assert.ok(sNew >= sLegacy * 1.5, `yangi pipeline eskisidan sezilarli tiniq bo‘lishi kerak: ${sNew} < ${sLegacy}`);
    assert.ok(sBlur < sNew * 0.6, `o‘lchov xiralikni ajratishi kerak`);
    await fs.writeFile(path.join(out, `logo-${size}.png`), png);
  }
  console.log('   ✔ PNG tiniq va to‘liq shaffof fonli.');

  console.log('3) Telegram stiker WEBP (bir tomoni 512 px)...');
  for (const border of ['none', 'white', 'neon'] as const) {
    for (const logo of batch.logos) {
      const webp = await renderStickerWebp(logo.svg, { border, neonColor: '#22d3ee' });
      const meta = await sharp(webp).metadata();
      assert.equal(meta.format, 'webp');
      assert.equal(Math.max(meta.width!, meta.height!), 512, 'bir tomoni aniq 512 bo‘lishi kerak');
      assert.ok(meta.width! <= 512 && meta.height! <= 512);
      assert.equal(meta.hasAlpha, true);
      assert.ok(webp.length <= STICKER_MAX_BYTES, `stiker > 512KB: ${webp.length}`);
      const { data } = await sharp(webp).raw().toBuffer({ resolveWithObject: true });
      assert.equal(data[3], 0, 'stiker burchagi shaffof bo‘lishi kerak');
    }
    const sample = await renderStickerWebp(batch.logos[1].svg, { border, neonColor: '#22d3ee' });
    await fs.writeFile(path.join(out, `sticker-${border}.webp`), sample);
    const sm = await sharp(sample).metadata();
    console.log(`   ✔ ${border}: ${sm.width}×${sm.height}, ${(sample.length / 1024).toFixed(1)} KB`);
  }
  // Belgi (icon) va Badge stikerlari — barcha shablonlar uchun
  for (const logo of batch.logos) {
    for (const kind of ['icon', 'badge'] as const) {
      const art = renderStickerArt(input, logo.params, kind);
      assert.match(art, /^<svg /);
      assert.doesNotMatch(art, /feGaussianBlur|<image/);
      const webp = await renderStickerWebp(art, { border: 'white' });
      const m = await sharp(webp).metadata();
      assert.equal(Math.max(m.width!, m.height!), 512);
      assert.ok(webp.length <= STICKER_MAX_BYTES);
    }
  }
  await fs.writeFile(path.join(out, 'sticker-icon.webp'), await renderStickerWebp(renderStickerArt(input, batch.logos[1].params, 'icon'), { border: 'white' }));
  await fs.writeFile(path.join(out, 'sticker-badge.webp'), await renderStickerWebp(renderStickerArt(input, batch.logos[1].params, 'badge'), { border: 'white' }));
  console.log('   ✔ Belgi va Badge stikerlari barcha variantlar uchun tayyor.');
  // Kontur logotipdan TASHQARIDA yangi ko‘rinadigan piksellar qo‘shishi kerak
  const countVisible = async (buf: Buffer) => {
    const px = await sharp(buf).ensureAlpha().raw().toBuffer();
    let n = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i] > 128) n++;
    return n;
  };
  const visNone = await countVisible(await renderStickerWebp(batch.logos[1].svg, { border: 'none' }));
  const whiteBuf = await renderStickerWebp(batch.logos[1].svg, { border: 'white' });
  const visWhite = await countVisible(whiteBuf);
  const visNeon = await countVisible(await renderStickerWebp(batch.logos[1].svg, { border: 'neon' }));
  const wpx = await sharp(whiteBuf).raw().toBuffer();
  let whitePx = 0;
  for (let i = 0; i < wpx.length; i += 4) if (wpx[i] > 245 && wpx[i + 1] > 245 && wpx[i + 2] > 245 && wpx[i + 3] > 200) whitePx++;
  console.log(`   ko‘rinadigan piksellar — kontursiz: ${visNone}, oq: ${visWhite} (oq px: ${whitePx}), neon: ${visNeon}`);
  assert.ok(visWhite > visNone * 1.1, `oq kontur qo‘shilmadi: ${visWhite} vs ${visNone}`);
  assert.ok(visNeon > visNone * 1.1, `neon kontur qo‘shilmadi: ${visNeon} vs ${visNone}`);
  assert.ok(whitePx > visNone * 0.1, `oq kontur piksellari kam: ${whitePx}`);

  console.log('4) Custom Emoji 100×100 WEBP...');
  const emoji = await renderCustomEmojiWebp(renderStickerArt(input, batch.logos[1].params, 'icon'));
  const em = await sharp(emoji).metadata();
  assert.equal(em.format, 'webp');
  assert.equal(em.width, 100);
  assert.equal(em.height, 100);
  assert.equal(em.hasAlpha, true);
  await fs.writeFile(path.join(out, 'emoji-100.webp'), emoji);
  console.log(`   ✔ 100×100, ${(emoji.length / 1024).toFixed(1)} KB`);

  console.log('5) Paket nomi, deep-link, webhook imzosi, Bot API oqimi...');
  assert.equal(buildPackName('sticker', 123456, 'Logotipyasashbot'), 'user_123456_by_Logotipyasashbot');
  assert.equal(buildPackName('emoji', 123456, '@Logotipyasashbot'), 'emoji_123456_by_Logotipyasashbot');
  process.env.STICKER_BOT_USERNAME = 'ExampleStickerBot';
  assert.equal(externalStickerDeepLink('abc123'), 'https://t.me/ExampleStickerBot?start=logo_abc123');
  assert.equal(signPayload('{}', 'secret').length, 64);

  const calls: string[] = [];
  const mockApi = {
    uploadStickerFile: async (_u: number, fmt: string) => {
      calls.push(`upload:${fmt}`);
      return { file_id: 'FILE1' };
    },
    addStickerToSet: async () => {
      calls.push('add');
      throw new Error('Bad Request: STICKERSET_INVALID');
    },
    createNewStickerSet: async (_u: number, name: string, _t: string, stickers: unknown[], other: { sticker_type: string }) => {
      calls.push(`create:${name}:${other.sticker_type}:${stickers.length}`);
      return true;
    },
  };
  const tmpUser = await prisma.user.create({ data: { telegramId: '999000111', name: 'Test Premium' } });
  try {
    const res = await addToUserPack({
      api: mockApi as never,
      botUsername: 'Logotipyasashbot',
      user: tmpUser,
      kind: 'sticker',
      file: Buffer.from('x'),
      fileName: 's.webp',
    });
    assert.equal(res.created, true);
    assert.equal(res.url, 'https://t.me/addstickers/user_999000111_by_Logotipyasashbot');
    assert.deepEqual(calls, ['upload:static', 'add', 'create:user_999000111_by_Logotipyasashbot:regular:1']);
    const saved = await prisma.user.findUniqueOrThrow({ where: { id: tmpUser.id } });
    assert.equal(saved.stickerSetName, 'user_999000111_by_Logotipyasashbot');
    console.log('   ✔ uploadStickerFile → addStickerToSet → createNewStickerSet oqimi to‘g‘ri.');

    console.log('6) Premium (isPremium / premiumUntil / Stars)...');
    assert.equal(isPremiumActive(saved), false);
    const g1 = await grantPremium(tmpUser.id, 30);
    assert.equal(isPremiumActive(g1), true);
    const g2 = await grantPremium(tmpUser.id, 10);
    const days = (g2.premiumUntil!.getTime() - Date.now()) / 86_400_000;
    assert.ok(days > 39.9 && days < 40.1, `muddat uzaytirilishi kerak: ${days}`);
    assert.equal(isPremiumActive({ isPremium: true, premiumUntil: new Date(Date.now() - 1000) }), false);
    const pay = { userId: tmpUser.id, telegramPaymentChargeId: 'test-charge-1', currency: 'XTR', amount: 99, payload: 'premium:x:30', days: 30 };
    const p1 = await recordStarsPayment(pay);
    const p2 = await recordStarsPayment(pay); // takroriy webhook — ikki marta qo‘shilmasligi kerak
    assert.equal(p1.premiumUntil!.getTime(), p2.premiumUntil!.getTime());
    assert.equal(await prisma.payment.count({ where: { userId: tmpUser.id } }), 1);
    console.log('   ✔ Premium berish, uzaytirish va idempotent Stars to‘lovi ishlaydi.');

    console.log('7) Logotip rangini o‘zgartirish...');
    const gen = await createLogoGeneration({ userId: tmpUser.id, source: 'telegram', rawInput: { ...input, count: 4 } });
    const orig = gen.logos[0];
    const red = await recolorLogo(orig.id, { type: 'palette', paletteId: 'red' });
    assert.ok(red && red.id !== orig.id, 'yangi logo yozuvi yaratilishi kerak');
    assert.equal(red!.primaryColor, '#dc2626');
    assert.equal(red!.templateId, orig.templateId, 'shablon o‘zgarmasligi kerak');
    assert.ok(red!.svgData.includes('#dc2626') && !red!.svgData.includes('#7c3aed'), 'SVG yangi rangda chizilishi kerak');
    const custom = await recolorLogo(orig.id, { type: 'custom', primary: '#E11D48', secondary: '#f59e0b' });
    assert.equal(custom!.primaryColor, '#e11d48');
    const swapped = await recolorLogo(red!.id, { type: 'swap' });
    assert.equal(swapped!.primaryColor, '#f97316');
    const solid = await recolorLogo(orig.id, { type: 'mode', colorMode: 'solid' });
    assert.ok(solid);
    assert.equal(await recolorLogo(orig.id, { type: 'custom', primary: 'qizil', secondary: '#000000' }), null);
    assert.ok((await prisma.logo.findUnique({ where: { id: orig.id } }))!.svgData === orig.svgData, 'asl logo o‘zgarmasligi kerak');
    await fs.writeFile(path.join(out, 'recolor-red.png'), await renderTransparentPngBuffer(red!.svgData, 1024));
    console.log('   ✔ Palitra, HEX, almashtirish va gradient/bir rang rejimlari ishlaydi; asl logo saqlanadi.');
  } finally {
    await prisma.user.delete({ where: { id: tmpUser.id } });
    await prisma.$disconnect();
  }

  console.log(`\n🎉 SVG SIFATI VA STIKER TESTLARI MUVAFFAQIYATLI O‘TDI! Namunalar: ${out}`);
}

run().catch(async (err) => {
  console.error('❌ Test xatosi:', err);
  await prisma.$disconnect();
  process.exit(1);
});
