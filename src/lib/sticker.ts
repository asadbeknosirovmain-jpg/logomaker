/**
 * Telegram Sticker & Custom Emoji formatlash.
 *
 * - Oddiy stiker: bir tomoni 512 px (ikkinchisi <= 512), shaffof fonli `.webp`, hajmi <= 512 KB,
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

async function encodeWebp(rgba: Buffer, width: number, height: number, maxBytes: number): Promise<Buffer> {
  const raw = { width, height, channels: 4 as const };
  // Avval lossless, keyin hajm limitiga sig‘guncha sifatni pasaytiramiz
  let out = await sharp(rgba, { raw }).webp({ lossless: true, effort: 6 }).toBuffer();
  for (const quality of [95, 90, 82, 74, 64, 50]) {
    if (out.length <= maxBytes) break;
    out = await sharp(rgba, { raw })
      .webp({ quality, alphaQuality: 100, effort: 6, smartSubsample: true })
      .toBuffer();
  }
  if (out.length > maxBytes) {
    throw new Error(`WEBP hajmi limitdan oshdi: ${out.length} > ${maxBytes}`);
  }
  return out;
}

/**
 * Bo‘sh chetlarni kesib, Telegram qoidasiga moslaydi: bir tomoni aniq 512 px, ikkinchisi <= 512.
 * Keng logotiplar shu tufayli 512×512 kvadratdagidan ancha katta ko‘rinadi. Resize yo‘q — faqat crop/pad.
 */
async function fitTelegramCanvas(rgba: Buffer, size: number): Promise<{ data: Buffer; width: number; height: number }> {
  const raw = { width: size, height: size, channels: 4 as const };
  let trimmed: { data: Buffer; info: sharp.OutputInfo };
  try {
    trimmed = await sharp(rgba, { raw }).trim({ threshold: 0 }).raw().toBuffer({ resolveWithObject: true });
  } catch {
    return { data: rgba, width: size, height: size };
  }
  const w = trimmed.info.width;
  const h = trimmed.info.height;
  const pad = 6;
  const wide = w >= h;
  const W = wide ? size : Math.min(size, w + pad * 2);
  const H = wide ? Math.min(size, h + pad * 2) : size;
  const left = Math.floor((W - w) / 2);
  const top = Math.floor((H - h) / 2);
  const data = await sharp(trimmed.data, { raw: { width: w, height: h, channels: 4 } })
    .extend({ left, right: W - w - left, top, bottom: H - h - top, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .raw()
    .toBuffer();
  return { data, width: W, height: H };
}

/**
 * Logotip (yoki stiker art) SVG dan Telegram stiker yasaydi: shaffof `.webp`,
 * bir tomoni 512 px, <= 512 KB. Oq konturda — klassik "die-cut" ko‘rinish va yengil soya.
 */
export async function renderStickerWebp(svg: string, opts: StickerOptions = {}): Promise<Buffer> {
  const border = opts.border ?? 'none';
  const size = STICKER_SIZE;
  // Kontur/soya uchun chetda minimal joy qoldiramiz
  const margin = border === 'none' ? 0.01 : border === 'white' ? 0.05 : 0.07;
  const logoPng = await renderSvgToSquarePng(svg, { size, margin });
  const rawMeta = { width: size, height: size, channels: 4 as const };
  const layers: { input: Buffer; raw: typeof rawMeta; left?: number; top?: number }[] = [];

  if (border !== 'none') {
    const alpha = await sharp(logoPng).ensureAlpha().extractChannel(3).raw().toBuffer();
    if (border === 'white') {
      const mask = await dilatedMask(alpha, size, 14);
      // Yumshoq soya — stiker fon ustida "ko‘tarilib" turadi
      const shadow = await sharp(mask, { raw: { width: size, height: size, channels: 1 } })
        .blur(5)
        .extractChannel(0)
        .raw()
        .toBuffer();
      const shifted = Buffer.alloc(size * size);
      const dy = 4;
      shadow.copy(shifted, dy * size, 0, size * (size - dy));
      layers.push({ input: solidLayer(shifted, size, { r: 15, g: 23, b: 42 }, 0.35), raw: rawMeta });
      layers.push({ input: solidLayer(mask, size, { r: 255, g: 255, b: 255 }), raw: rawMeta });
    } else {
      const rgb = hexToRgb(opts.neonColor || '#22d3ee');
      const ring = await dilatedMask(alpha, size, 12);
      // Neon nur (glow) — faqat kontur atrofida, logotipning o‘zi tiniq qoladi
      const glow = await sharp(ring, { raw: { width: size, height: size, channels: 1 } })
        .blur(10)
        .extractChannel(0)
        .raw()
        .toBuffer();
      layers.push({ input: solidLayer(glow, size, rgb, 0.95), raw: rawMeta });
      layers.push({ input: solidLayer(ring, size, rgb), raw: rawMeta });
      const inner = await dilatedMask(alpha, size, 6);
      layers.push({ input: solidLayer(inner, size, { r: 255, g: 255, b: 255 }), raw: rawMeta });
    }
  }

  const composed = await sharp({
    create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([...layers, { input: logoPng }])
    .raw()
    .toBuffer();

  const fitted = await fitTelegramCanvas(composed, size);
  return encodeWebp(fitted.data, fitted.width, fitted.height, STICKER_MAX_BYTES);
}

/** SVG (afzali — faqat belgi/ikonka art) dan 100×100 shaffof `.webp` Custom Emoji yasaydi. */
export async function renderCustomEmojiWebp(svg: string): Promise<Buffer> {
  // To‘g‘ridan-to‘g‘ri 100×100 da vektor rasterizatsiya — resize yo‘q, chetlar tiniq
  const png = await renderSvgToSquarePng(svg, { size: EMOJI_SIZE, margin: 0.03 });
  const raw = await sharp(png).ensureAlpha().raw().toBuffer();
  return encodeWebp(raw, EMOJI_SIZE, EMOJI_SIZE, EMOJI_MAX_BYTES);
}
