/**
 * High-resolution transparent PNG & real SVG vector export service.
 *
 * PNG Requirements enforced:
 * - Transparent RGBA background ({ r: 0, g: 0, b: 0, alpha: 0 }) — NO white background, NO checkerboard.
 * - High-resolution square canvas (default 1024x1024, also supports 2048 and 4096).
 * - Preserves exact logo aspect ratio with clean safe-zone padding and centers the mark.
 * - Caches rendered PNG on disk and returns its path for database persistence.
 *
 * SVG Conversion Requirements enforced:
 * - Produces valid standalone XML/SVG vector markup (never a wrapped PNG).
 * - Supports both vector-outlined paths (`mode: 'path'`) and editable `<text>` (`mode: 'text'`).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { renderVariant, type LogoInput, type TextMode, type VariantParams } from './engine';
import { cleanVectorSvg, readViewBox, toSquareSvg } from './svg-quality';

export interface StoredLogoPayload {
  input: LogoInput;
  variant: VariantParams;
}

export function getStorageRoot(): string {
  const dir = process.env.STORAGE_DIR || 'storage';
  return path.isAbsolute(dir) ? dir : path.join(process.cwd(), dir);
}

export function sanitizeFilename(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'logomaker-logo';
}

export interface RasterOptions {
  /** Yakuniy kvadrat kanvas tomoni (px). */
  size: number;
  /** Har tomondagi bo‘sh joy ulushi (0.08 = 8%). */
  margin?: number;
  /** Bo‘sh joylarni kesib, logotipni kanvasga to‘liq moslash. */
  trim?: boolean;
}

/**
 * Har qanday SVG ni shaffof fonli, tiniq kvadrat PNG ga aylantiradi.
 *
 * Xiralikni yo‘qotish tamoyili — rasterni HECH QACHON qayta o‘lchamlamaslik:
 *  1. SVG filtr/raster elementlardan tozalanadi, geometricPrecision qo‘shiladi.
 *  2. Kichik "probe" render orqali kontentning aniq chegarasi (bbox) topiladi va
 *     vektor koordinatalariga o‘tkaziladi.
 *  3. Kontent vektor darajasida (transform orqali) kvadrat kanvasga markazlanadi va librsvg
 *     uni aynan yakuniy o‘lchamda rasterlaydi. Natija — vektorning o‘zi kabi tiniq chiziqlar
 *     (oldingi "render → trim → resize" usuli chetlarni ~2–3 barobar xiralashtirardi).
 */
export async function renderSvgToSquarePng(svgMarkup: string, opts: RasterOptions): Promise<Buffer> {
  const size = Math.max(16, Math.round(opts.size));
  const margin = Math.min(0.4, Math.max(0, opts.margin ?? 0.08));
  const clean = cleanVectorSvg(svgMarkup);
  const box = readViewBox(clean);
  let content = box;

  if (opts.trim !== false) {
    const probeSide = 1000;
    const density = (72 * probeSide) / Math.max(box.width, box.height);
    const probe = await sharp(Buffer.from(clean, 'utf8'), { density }).png().toBuffer({ resolveWithObject: true });
    try {
      const t = await sharp(probe.data).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
      const pw = probe.info.width;
      const ph = probe.info.height;
      if (t.info.width > 2 && t.info.height > 2) {
        // 1px zaxira — antialias chetlari kesilib qolmasin
        const left = Math.max(0, -(t.info.trimOffsetLeft ?? 0) - 1);
        const top = Math.max(0, -(t.info.trimOffsetTop ?? 0) - 1);
        const w = Math.min(pw - left, t.info.width + 2);
        const h = Math.min(ph - top, t.info.height + 2);
        content = {
          x: box.x + (left / pw) * box.width,
          y: box.y + (top / ph) * box.height,
          width: (w / pw) * box.width,
          height: (h / ph) * box.height,
        };
      }
    } catch {
      /* bir xil alfa — kesish shart emas */
    }
  }

  const square = toSquareSvg(clean, { size, margin, box: content });
  return sharp(Buffer.from(square, 'utf8'), { density: 72 })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
}

/**
 * Renders any SVG markup onto a transparent square PNG of `size x size` pixels
 * (minimum 1024x1024, maximum 4096x4096) — rasterized directly at the final size, never resized.
 */
export async function renderTransparentPngBuffer(svgMarkup: string, size = 1024): Promise<Buffer> {
  const targetSize = Math.min(4096, Math.max(1024, Math.round(size)));
  return renderSvgToSquarePng(svgMarkup, { size: targetSize, margin: 0.08 });
}

/**
 * Renders and persists a transparent PNG for a saved logo record, returning
 * both the PNG buffer and the relative file path stored in `logos.pngPath`.
 */
export async function exportLogoPng(
  logoId: string,
  svgMarkup: string,
  size = 1024,
): Promise<{ buffer: Buffer; relativePath: string; absolutePath: string }> {
  const targetSize = Math.min(4096, Math.max(1024, Math.round(size)));
  const root = getStorageRoot();
  const pngDir = path.join(root, 'png');
  await fs.mkdir(pngDir, { recursive: true });

  // `-hq` suffiksi: eski (past sifatli) kesh fayllar avtomatik qayta render qilinadi
  const fileName = `${logoId}-${targetSize}-hq.png`;
  const absolutePath = path.join(pngDir, fileName);
  const relativePath = path.posix.join('png', fileName);

  try {
    const cached = await fs.readFile(absolutePath);
    if (cached.length > 100) {
      return { buffer: cached, relativePath, absolutePath };
    }
  } catch {
    // Cache miss — render fresh below
  }

  const buffer = await renderTransparentPngBuffer(svgMarkup, targetSize);
  await fs.writeFile(absolutePath, buffer);
  return { buffer, relativePath, absolutePath };
}

/**
 * Generates clean, scalable, transparent-background SVG vector markup for download.
 * Supports either vector-outlined glyphs (`path`, universal compatibility) or
 * editable `<text>` nodes (`text`, easy font editing in Illustrator / Inkscape).
 */
export function convertLogoToSvg(
  storedParamsJson: string | null | undefined,
  fallbackSvg: string,
  mode: TextMode = 'path',
): string {
  let svg = fallbackSvg;
  if (storedParamsJson) {
    try {
      const parsed = JSON.parse(storedParamsJson) as StoredLogoPayload;
      if (parsed?.input && parsed?.variant) {
        svg = renderVariant(parsed.input, parsed.variant, mode).svg;
      }
    } catch {
      svg = fallbackSvg;
    }
  }

  // Aniq 1024×1024 viewBox, filtrsiz, markazlangan, geometricPrecision bilan
  const square = toSquareSvg(svg, { size: 1024, margin: 0.08 });

  return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Generated by LogoMaker Vector Engine (clean vector, transparent background) -->\n${square}\n`;
}
