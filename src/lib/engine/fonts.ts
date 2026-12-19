/**
 * Text engine: converts text into SVG vector paths using opentype.js and the
 * open-source font files shipped in the @fontsource/* packages.
 *
 * - 'path' mode → every glyph becomes vector outline data (renders identically
 *   in browsers, Sharp/librsvg, Illustrator, Figma… no font installation needed).
 * - 'text' mode → produces editable <text> elements with font-family names.
 *
 * If a font file cannot be found, the engine falls back to <text> output with
 * approximate metrics, so generation never crashes.
 */
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';
import type { ArcTextOptions, FontChoice, FontKey, TextEngine, TextMode, TextOptions } from './types';
import { escapeXml, r2 } from './utils';

interface FontDef {
  pkg: string;
  family: string;
  fallback: string;
}

export const FONT_DEFS: Record<FontKey, FontDef> = {
  montserrat: { pkg: 'montserrat', family: 'Montserrat', fallback: "'Helvetica Neue', Helvetica, Arial, 'Segoe UI', Roboto, sans-serif" },
  poppins: { pkg: 'poppins', family: 'Poppins', fallback: "'Helvetica Neue', Helvetica, Arial, 'Segoe UI', Roboto, sans-serif" },
  raleway: { pkg: 'raleway', family: 'Raleway', fallback: "'Helvetica Neue', Helvetica, Arial, 'Segoe UI', Roboto, sans-serif" },
  playfair: { pkg: 'playfair-display', family: 'Playfair Display', fallback: "Georgia, 'Times New Roman', Times, serif" },
  cormorant: { pkg: 'cormorant-garamond', family: 'Cormorant Garamond', fallback: "Georgia, 'Times New Roman', Times, serif" },
  orbitron: { pkg: 'orbitron', family: 'Orbitron', fallback: "'Helvetica Neue', Helvetica, Arial, 'Segoe UI', Roboto, sans-serif" },
  bebas: { pkg: 'bebas-neue', family: 'Bebas Neue', fallback: "Impact, 'Arial Narrow', 'Helvetica Neue', Arial, sans-serif" },
  nunito: { pkg: 'nunito', family: 'Nunito', fallback: "'Helvetica Neue', Helvetica, Arial, 'Segoe UI', Roboto, sans-serif" },
  abril: { pkg: 'abril-fatface', family: 'Abril Fatface', fallback: "Georgia, 'Times New Roman', Times, serif" },
  russo: { pkg: 'russo-one', family: 'Russo One', fallback: "'Helvetica Neue', Helvetica, Arial, 'Segoe UI', Roboto, sans-serif" },
  greatvibes: { pkg: 'great-vibes', family: 'Great Vibes', fallback: "'Brush Script MT', 'Segoe Script', cursive" },
};

const SUBSET_ORDER = ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'];
const FILE_RE = /^(.*)-(latin-ext|latin|cyrillic-ext|cyrillic)-(\d+)-normal\.woff$/;

type OTFont = opentype.Font;

const fileIndexCache = new Map<string, { subset: string; weight: number; file: string }[]>();
const fontCache = new Map<string, OTFont[]>();

function fontsRoot() {
  return process.env.FONT_DIR || path.join(process.cwd(), 'node_modules', '@fontsource');
}

function indexPackage(pkg: string) {
  const cached = fileIndexCache.get(pkg);
  if (cached) return cached;
  const dir = path.join(fontsRoot(), pkg, 'files');
  let entries: { subset: string; weight: number; file: string }[] = [];
  try {
    entries = fs
      .readdirSync(dir)
      .map((f) => {
        const m = FILE_RE.exec(f);
        return m ? { subset: m[2], weight: Number(m[3]), file: path.join(dir, f) } : null;
      })
      .filter((x): x is { subset: string; weight: number; file: string } => !!x);
  } catch {
    entries = [];
  }
  fileIndexCache.set(pkg, entries);
  return entries;
}

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

/** Load all subsets of a font at the closest available weight. */
function loadFonts(key: FontKey, weight: number): OTFont[] {
  const cacheKey = `${key}:${weight}`;
  const cached = fontCache.get(cacheKey);
  if (cached) return cached;
  const def = FONT_DEFS[key];
  const entries = indexPackage(def.pkg);
  const fonts: OTFont[] = [];
  if (entries.length) {
    const weights = Array.from(new Set(entries.map((e) => e.weight)));
    const best = weights.sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight))[0];
    for (const subset of SUBSET_ORDER) {
      const e = entries.find((x) => x.weight === best && x.subset === subset);
      if (!e) continue;
      try {
        fonts.push(opentype.parse(toArrayBuffer(fs.readFileSync(e.file))));
      } catch (err) {
        console.warn(`[fonts] failed to parse ${e.file}:`, (err as Error).message);
      }
    }
  }
  fontCache.set(cacheKey, fonts);
  return fonts;
}

/** Font chain: requested font subsets, then Montserrat as a universal fallback. */
function chain(font: FontChoice): OTFont[] {
  const primary = loadFonts(font.key, font.weight);
  if (font.key === 'montserrat') return primary;
  return [...primary, ...loadFonts('montserrat', font.weight >= 600 ? 700 : 500)];
}

export function fontsAvailable() {
  return loadFonts('montserrat', 700).length > 0;
}

interface PlacedGlyph {
  font: OTFont;
  glyph: opentype.Glyph;
  x: number;
  adv: number;
  ch: string;
}

function layout(str: string, font: FontChoice, size: number, spacing = 0) {
  const fonts = chain(font);
  const placed: PlacedGlyph[] = [];
  let x = 0;
  let prev: PlacedGlyph | null = null;
  const track = spacing * size;
  for (const ch of Array.from(str)) {
    let f: OTFont | undefined;
    for (const cand of fonts) {
      if (cand.charToGlyphIndex(ch) > 0) {
        f = cand;
        break;
      }
    }
    if (!f) {
      // whitespace or unsupported char — advance like a space
      x += size * (ch === ' ' ? 0.28 : 0.5) + track;
      prev = null;
      continue;
    }
    const glyph = f.charToGlyph(ch);
    const scale = size / f.unitsPerEm;
    if (prev && prev.font === f) {
      try {
        x += f.getKerningValue(prev.glyph, glyph) * scale;
      } catch {
        /* no kerning table */
      }
    }
    const adv = (glyph.advanceWidth ?? f.unitsPerEm * 0.5) * scale;
    const p: PlacedGlyph = { font: f, glyph, x, adv, ch };
    placed.push(p);
    prev = p;
    x += adv + track;
  }
  const width = Math.max(0, x - (str.length ? track : 0));
  return { placed, width, ok: fonts.length > 0 };
}

function approxWidth(str: string, size: number, spacing: number) {
  return Array.from(str).length * size * (0.58 + spacing);
}

function attrFill(fill: string, attrs?: string) {
  return `fill="${fill}"${attrs ? ' ' + attrs : ''}`;
}

function fontFamilyAttr(font: FontChoice) {
  const def = FONT_DEFS[font.key];
  return `font-family="'${def.family}', ${def.fallback}" font-weight="${font.weight}"`;
}

export function createTextEngine(mode: TextMode): TextEngine {
  const measure = (str: string, font: FontChoice, size: number, spacing = 0) => {
    const l = layout(str, font, size, spacing);
    return l.ok ? l.width : approxWidth(str, size, spacing);
  };

  const capHeight = (font: FontChoice) => {
    const f = loadFonts(font.key, font.weight)[0];
    if (!f) return 0.7;
    const os2 = (f.tables as unknown as Record<string, { sCapHeight?: number } | undefined>).os2;
    const cap = os2?.sCapHeight;
    if (cap && cap > 0) return cap / f.unitsPerEm;
    // estimate from 'H' glyph
    const g = f.charToGlyph('H');
    const bb = g.getBoundingBox();
    return bb.y2 > 0 ? bb.y2 / f.unitsPerEm : 0.7;
  };

  const draw = (str: string, x: number, y: number, o: TextOptions) => {
    if (!str) return '';
    const spacing = o.spacing ?? 0;
    const l = layout(str, o.font, o.size, spacing);
    const width = l.ok ? l.width : approxWidth(str, o.size, spacing);
    const anchor = o.anchor ?? 'start';
    const x0 = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;

    if (mode === 'text' || !l.ok) {
      const ls = spacing ? ` letter-spacing="${r2(spacing * o.size)}"` : '';
      // Anchor at the exact requested coordinate (start/middle/end) so text stays
      // perfectly centred even if a viewer substitutes a fallback font with other metrics.
      const ax = anchor === 'start' ? x0 : x;
      const ta = anchor === 'start' ? '' : ` text-anchor="${anchor}"`;
      return `<text x="${r2(ax)}" y="${r2(y)}"${ta} ${fontFamilyAttr(o.font)} font-size="${r2(o.size)}"${ls} ${attrFill(
        o.fill,
        o.attrs,
      )}>${escapeXml(str)}</text>`;
    }

    let d = '';
    for (const g of l.placed) {
      d += g.glyph.getPath(x0 + g.x, y, o.size).toPathData(2);
    }
    return d ? `<path d="${d}" ${attrFill(o.fill, o.attrs)}/>` : '';
  };

  const fit = (str: string, font: FontChoice, size: number, maxWidth: number, spacing = 0, minSize = 8) => {
    const w = measure(str, font, size, spacing);
    if (w <= maxWidth) return size;
    return Math.max(minSize, Math.floor(size * (maxWidth / w) * 100) / 100);
  };

  const arc = (str: string, o: ArcTextOptions) => {
    if (!str) return '';
    const spacing = o.spacing ?? 0;
    const l = layout(str, o.font, o.size, spacing);
    const glyphs: { x: number; adv: number; ch: string; glyph: opentype.Glyph | null }[] = l.ok
      ? l.placed
      : Array.from(str).map((ch, i) => ({ x: i * o.size * (0.58 + spacing), adv: o.size * 0.58, ch, glyph: null }));
    const width = l.ok ? l.width : approxWidth(str, o.size, spacing);
    const parts: string[] = [];
    glyphs.forEach((g) => {
      if (g.ch === ' ') return;
      const center = g.x + g.adv / 2;
      let theta: number;
      let rot: number;
      if (o.side === 'top') {
        theta = -Math.PI / 2 + (center - width / 2) / o.r;
        rot = (theta * 180) / Math.PI + 90;
      } else {
        theta = Math.PI / 2 - (center - width / 2) / o.r;
        rot = (theta * 180) / Math.PI - 90;
      }
      const px = o.cx + o.r * Math.cos(theta);
      const py = o.cy + o.r * Math.sin(theta);
      const tr = `translate(${r2(px)} ${r2(py)}) rotate(${r2(rot)})`;
      if (mode === 'path' && l.ok && g.glyph) {
        const d = g.glyph.getPath(-g.adv / 2, 0, o.size).toPathData(2);
        if (d) parts.push(`<path transform="${tr}" d="${d}"/>`);
      } else {
        parts.push(
          `<text transform="${tr}" text-anchor="middle" ${fontFamilyAttr(o.font)} font-size="${r2(o.size)}">${escapeXml(g.ch)}</text>`,
        );
      }
    });
    return `<g ${attrFill(o.fill, o.attrs)}>${parts.join('')}</g>`;
  };

  return { mode, measure, draw, fit, arc, capHeight };
}
