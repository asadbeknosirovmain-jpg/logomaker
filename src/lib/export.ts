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

/**
 * Renders any SVG markup onto a transparent square PNG of `size x size` pixels
 * (minimum 1024x1024) while preserving proportions and centering accurately.
 */
export async function renderTransparentPngBuffer(svgMarkup: string, size = 1024): Promise<Buffer> {
  const targetSize = Math.min(4096, Math.max(1024, Math.round(size)));
  // Leave an 8% breathing margin around the artwork so wide or tall marks never clip
  const innerMax = Math.round(targetSize * 0.84);

  // High-density rasterization of vector paths before fitting
  const fittedLogo = await sharp(Buffer.from(svgMarkup, 'utf8'), { density: 300 })
    .resize({
      width: innerMax,
      height: innerMax,
      fit: 'inside',
      withoutEnlargement: false,
    })
    .png()
    .toBuffer();

  // Trim any excess empty space around the vector artwork, then center precisely on transparent canvas
  let trimmed = fittedLogo;
  try {
    const candidate = await sharp(fittedLogo).trim().png().toBuffer();
    const meta = await sharp(candidate).metadata();
    if (meta.width && meta.height && meta.width > 8 && meta.height > 8) {
      trimmed = await sharp(candidate)
        .resize({
          width: innerMax,
          height: innerMax,
          fit: 'inside',
        })
        .png()
        .toBuffer();
    }
  } catch {
    // If trim fails on completely uniform alpha, keep `fittedLogo`
  }

  const finalPng = await sharp({
    create: {
      width: targetSize,
      height: targetSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: trimmed, gravity: 'center' }])
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();

  return finalPng;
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

  const fileName = `${logoId}-${targetSize}.png`;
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

  // Remove fixed pixel width/height on root <svg> so vector editors treat it as infinitely scalable via viewBox
  const scalable = svg.replace(
    /^<svg\s+([^>]*?)>/,
    (_full, attrs: string) => {
      const cleaned = attrs
        .replace(/\swidth="[^"]*"/g, '')
        .replace(/\sheight="[^"]*"/g, '');
      return `<svg ${cleaned}>`;
    },
  );

  return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Generated by LogoMaker Vector Engine (transparent background) -->\n${scalable}\n`;
}
