/**
 * Telegram Sticker & Custom Emoji formatlash.
 *
 * - Oddiy stiker: 512×512 px, shaffof fonli `.webp`, hajmi <= 512 KB,
 *   ixtiyoriy oq yoki neon kontur (sticker border).
 * - Custom Emoji: 100×100 px, shaffof fonli `.webp`.
 *
 * Statik WEBP generatsiya qilinadi. Animatsiyali `.webm` / `.tgs` fayllarni bot
 * qabul qilib paketga qo‘sha oladi (`StickerFormat`), lekin bu yerda yaratilmaydi.
 */
import sharp from 'sharp';
import { renderSvgToSquarePng } from './export';

export type StickerBorder = 'none' | 'white' | 'neon';
export type StickerFormat = 'static' | 'video' | 'animated';

export const STICKER_SIZE = 512;
export const EMOJI_SIZE = 100;
export const STICKER_MAX_BYTES = 512 * 1024;
export const EMOJI_MAX_BYTES = 64 * 1024;

export interface StickerOptions {
  border?: StickerBorder;
  /** Neon kontur rangi (HEX). Default: logotipning asosiy rangi yoki #22d3ee. */
  neonColor?: string;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = parseInt(m ? m[1] : '22d3ee', 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** Alfa kanaldan kengaytirilgan (dilate) silliq kontur niqobini yaratadi. */
async function dilatedMask(alpha: Buffer, size: number, radius: number): Promise<Buffer> {
  const base = sharp(alpha, { raw: { width: size, height: size, channels: 1 } });
  // blur + threshold = morfologik kengaytirish; keyingi yengil blur chetini antialias qiladi
  // sharp operatsiyalarni o‘z ichki tartibida bajaradi (threshold blur’dan oldin), shuning uchun bosqichlarni ajratamiz
  const spread = await base.blur(Math.max(0.3, radius / 2)).extractChannel(0).raw().toBuffer();
  const thick = await sharp(spread, { raw: { width: size, height: size, channels: 1 } })
    .threshold(6)
    .extractChannel(0)
    .raw()
    .toBuffer();
  return sharp(thick, { raw: { width: size, height: size, channels: 1 } })
    .blur(0.6)
    .extractChannel(0) // sharp 1-kanalli rasterni 3 kanalga kengaytiradi — bitta kanalni olamiz
    .raw()
    .toBuffer();
}

function solidLayer(mask: Buffer, size: number, rgb: { r: number; g: number; b: number }, alphaMul = 1): Buffer {
  const out = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    out[i * 4] = rgb.r;
    out[i * 4 + 1] = rgb.g;
    out[i * 4 + 2] = rgb.b;
    out[i * 4 + 3] = Math.min(255, Math.round(mask[i] * alphaMul));
  }
  return out;
}

async function encodeWebp(rgba: Buffer, size: number, maxBytes: number): Promise<Buffer> {
  // Avval lossless, keyin hajm limitiga sig‘guncha sifatni pasaytiramiz
  let out = await sharp(rgba, { raw: { width: size, height: size, channels: 4 } })
    .webp({ lossless: true, effort: 6 })
    .toBuffer();
  for (const quality of [95, 90, 82, 74, 64, 50]) {
    if (out.length <= maxBytes) break;
    out = await sharp(rgba, { raw: { width: size, height: size, channels: 4 } })
      .webp({ quality, alphaQuality: 100, effort: 6, smartSubsample: true })
      .toBuffer();
  }
  if (out.length > maxBytes) {
    throw new Error(`WEBP hajmi limitdan oshdi: ${out.length} > ${maxBytes}`);
  }
  return out;
}

/** Logotip SVG dan 512×512 shaffof `.webp` stiker yasaydi (<= 512 KB). */
export async function renderStickerWebp(svg: string, opts: StickerOptions = {}): Promise<Buffer> {
  const border = opts.border ?? 'none';
  const size = STICKER_SIZE;
  // Kontur uchun chetda joy qoldiramiz
  const margin = border === 'none' ? 0.03 : border === 'white' ? 0.06 : 0.09;
  const logoPng = await renderSvgToSquarePng(svg, { size, margin });

  if (border === 'none') {
    const raw = await sharp(logoPng).ensureAlpha().raw().toBuffer();
    return encodeWebp(raw, size, STICKER_MAX_BYTES);
  }

  const alpha = await sharp(logoPng).ensureAlpha().extractChannel(3).raw().toBuffer();
  const layers: { input: Buffer; raw: { width: number; height: number; channels: 4 } }[] = [];
  const rawMeta = { width: size, height: size, channels: 4 as const };

  if (border === 'white') {
    const mask = await dilatedMask(alpha, size, 12);
    layers.push({ input: solidLayer(mask, size, { r: 255, g: 255, b: 255 }), raw: rawMeta });
  } else {
    const rgb = hexToRgb(opts.neonColor || '#22d3ee');
    const ring = await dilatedMask(alpha, size, 10);
    // Neon nur (glow) — faqat kontur atrofida, logotipning o‘zi tiniq qoladi
    const glow = await sharp(ring, { raw: { width: size, height: size, channels: 1 } })
      .blur(9)
      .extractChannel(0)
      .raw()
      .toBuffer();
    layers.push({ input: solidLayer(glow, size, rgb, 0.9), raw: rawMeta });
    layers.push({ input: solidLayer(ring, size, rgb), raw: rawMeta });
    const inner = await dilatedMask(alpha, size, 5);
    layers.push({ input: solidLayer(inner, size, { r: 255, g: 255, b: 255 }), raw: rawMeta });
  }

  const composed = await sharp({
    create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([...layers, { input: logoPng }])
    .raw()
    .toBuffer();

  return encodeWebp(composed, size, STICKER_MAX_BYTES);
}

/** Logotip SVG dan 100×100 shaffof `.webp` Custom Emoji yasaydi. */
export async function renderCustomEmojiWebp(svg: string): Promise<Buffer> {
  // To‘g‘ridan-to‘g‘ri 100×100 da vektor rasterizatsiya — resize yo‘q, chetlar tiniq
  const png = await renderSvgToSquarePng(svg, { size: EMOJI_SIZE, margin: 0.02 });
  const raw = await sharp(png).ensureAlpha().raw().toBuffer();
  return encodeWebp(raw, EMOJI_SIZE, EMOJI_MAX_BYTES);
}
