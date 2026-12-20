/**
 * Main LogoMaker generation engine.
 *
 * - Picks 3–4 genuinely distinct templates (enforcing different layout families,
 *   different icons, varied color modes and complementary font pairings).
 * - Renders clean, standalone SVG vector files with transparent backgrounds.
 * - Supports re-rendering any stored logo as either pure vector paths (`path`)
 *   or editable `<text>` elements (`text`) for the "Convert to SVG" action.
 */
import { createTextEngine } from './fonts';
import {
  ABSTRACT_ICONS,
  ALL_ICONS,
  GEOMETRIC_ICONS,
  ICONS_BY_ID,
  INDUSTRY_ICONS,
  INDUSTRY_MASCOTS,
  MASCOT_ICONS,
  MONOGRAM_ICON,
  STYLE_ICONS,
} from './icons';
import { PALETTES, type StyleId, type TypographyId } from './options';
import { TEMPLATES, TEMPLATES_BY_ID } from './templates';
import type {
  Colors,
  FontChoice,
  GeneratedLogo,
  IconDef,
  LogoInput,
  LogoTemplate,
  RenderContext,
  TextMode,
  VariantParams,
} from './types';
import { escapeXml, hashString, luminance, makeRng, mix, pick, readableOn, shiftHue, shuffle } from './utils';

export { TEMPLATES, TEMPLATES_BY_ID, ALL_ICONS };
export * from './options';
export * from './types';

const STYLE_FONTS: Record<StyleId, FontChoice[]> = {
  minimal: [
    { key: 'montserrat', weight: 600, caps: false },
    { key: 'raleway', weight: 500, caps: true },
    { key: 'poppins', weight: 500, caps: false },
  ],
  modern: [
    { key: 'poppins', weight: 700, caps: false },
    { key: 'montserrat', weight: 800, caps: false },
    { key: 'nunito', weight: 800, caps: false },
  ],
  luxury: [
    { key: 'playfair', weight: 700, caps: true },
    { key: 'cormorant', weight: 700, caps: true },
    { key: 'raleway', weight: 400, caps: true },
  ],
  technology: [
    { key: 'orbitron', weight: 700, caps: true },
    { key: 'montserrat', weight: 700, caps: false },
    { key: 'poppins', weight: 700, caps: false },
  ],
  abstract: [
    { key: 'poppins', weight: 700, caps: false },
    { key: 'raleway', weight: 700, caps: false },
    { key: 'montserrat', weight: 700, caps: false },
  ],
  geometric: [
    { key: 'montserrat', weight: 700, caps: true },
    { key: 'poppins', weight: 700, caps: true },
    { key: 'orbitron', weight: 600, caps: true },
  ],
  mascot: [
    { key: 'nunito', weight: 800, caps: false },
    { key: 'russo', weight: 400, caps: true },
    { key: 'poppins', weight: 800, caps: false },
  ],
  vintage: [
    { key: 'abril', weight: 400, caps: true },
    { key: 'bebas', weight: 400, caps: true },
    { key: 'playfair', weight: 700, caps: true },
  ],
  elegant: [
    { key: 'cormorant', weight: 600, caps: false },
    { key: 'greatvibes', weight: 400, caps: false },
    { key: 'playfair', weight: 600, caps: false },
  ],
  gaming: [
    { key: 'russo', weight: 400, caps: true },
    { key: 'orbitron', weight: 800, caps: true },
    { key: 'bebas', weight: 400, caps: true },
  ],
};

const TYPOGRAPHY_MAP: Record<Exclude<TypographyId, 'auto'>, FontChoice> = {
  sans: { key: 'montserrat', weight: 700, caps: false },
  geometric: { key: 'poppins', weight: 700, caps: false },
  light: { key: 'raleway', weight: 400, caps: true },
  serif: { key: 'playfair', weight: 700, caps: false },
  elegant: { key: 'cormorant', weight: 600, caps: false },
  tech: { key: 'orbitron', weight: 700, caps: true },
  display: { key: 'bebas', weight: 400, caps: true },
  rounded: { key: 'nunito', weight: 800, caps: false },
  fatface: { key: 'abril', weight: 400, caps: false },
  gaming: { key: 'russo', weight: 400, caps: true },
  script: { key: 'greatvibes', weight: 400, caps: false },
};

export function resolvePaletteColors(input: Pick<LogoInput, 'palette' | 'primaryColor' | 'secondaryColor'>) {
  if (input.palette === 'custom') {
    return {
      primary: input.primaryColor || '#8b5cf6',
      secondary: input.secondaryColor || '#3b82f6',
    };
  }
  const preset = PALETTES.find((p) => p.id === input.palette);
  return {
    primary: input.primaryColor || preset?.primary || '#7c3aed',
    secondary: input.secondaryColor || preset?.secondary || '#3b82f6',
  };
}

export function buildColors(primary: string, secondary: string): Colors {
  const lum = luminance(primary);
  const ink = lum < 0.08 ? '#111827' : mix(primary, '#0f172a', 0.72);
  const tint = mix(primary, '#ffffff', 0.78);
  const accent = shiftHue(secondary, 28);
  return {
    primary,
    secondary,
    ink,
    tint,
    accent,
    onPrimary: readableOn(primary, '#0f172a', '#ffffff'),
    onSecondary: readableOn(secondary, '#0f172a', '#ffffff'),
  };
}

export function extractInitials(brandName: string): string {
  const clean = brandName.trim().replace(/[^\p{L}\p{N}\s]/gu, ' ');
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (Array.from(words[0])[0] + Array.from(words[1])[0]).toUpperCase();
  }
  const chars = Array.from(words[0] || brandName.trim());
  return (chars.slice(0, 2).join('') || 'LM').toUpperCase();
}

export function extractTagline(description?: string): string {
  if (!description) return '';
  const cleaned = description.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  // Keep taglines crisp (up to ~34 chars or 5 words)
  const firstClause = cleaned.split(/[.,;!?—–\-|]/)[0].trim();
  const words = firstClause.split(' ');
  let out = '';
  for (const w of words.slice(0, 5)) {
    if ((out + ' ' + w).trim().length > 34) break;
    out = (out + ' ' + w).trim();
  }
  return out || firstClause.slice(0, 32);
}

/** Keyword scanning in brand name + description to pick extra relevant icons. */
const KEYWORD_ICONS: [RegExp, string][] = [
  [/coffee|cafe|espresso|qahva|kofe/i, 'cup'],
  [/code|dev|soft|ai|cyber|cloud|data|dastur|texno/i, 'code'],
  [/rocket|launch|space|start|raketa/i, 'rocket'],
  [/crown|king|royal|gold|lux|qirol|toj/i, 'crown'],
  [/diamond|jewel|gem|olmos/i, 'diamond'],
  [/leaf|eco|bio|green|organic|tabiat|barg/i, 'leaf'],
  [/fire|flame|grill|hot|olov/i, 'flame'],
  [/game|play|esport|arena|oyin|o'yin/i, 'controller'],
  [/book|learn|edu|school|kitob|talim|ta'lim/i, 'book'],
  [/home|house|estate|uy|mulk/i, 'house'],
  [/photo|cam|studio|lens|foto/i, 'camera'],
  [/music|sound|audio|beat|musiqa/i, 'note'],
  [/pet|dog|cat|vet|hayvon|mushuk/i, 'paw'],
  [/health|med|clinic|care|tibbiyot|shifo/i, 'heartpulse'],
  [/shop|store|mart|market|savdo|dokon|do'kon/i, 'bag'],
  [/fox|tulki/i, 'fox'],
  [/owl|boyqush/i, 'owl'],
  [/bear|ayiq/i, 'bear'],
  [/robot|bot/i, 'robot'],
];

function candidateIcons(input: LogoInput, rng: () => number): IconDef[] {
  if (input.iconPreference === 'monogram') return [MONOGRAM_ICON];
  if (input.iconPreference === 'mascot') {
    const ind = (INDUSTRY_MASCOTS[input.industry] || []).map((id) => ICONS_BY_ID.get(id)!).filter(Boolean);
    return [...ind, ...shuffle(rng, MASCOT_ICONS)];
  }
  if (input.iconPreference === 'abstract') return shuffle(rng, ABSTRACT_ICONS);
  if (input.iconPreference === 'geometric') return shuffle(rng, GEOMETRIC_ICONS);

  const pool: IconDef[] = [];
  const textBlob = `${input.brandName} ${input.description ?? ''}`;
  for (const [re, id] of KEYWORD_ICONS) {
    if (re.test(textBlob)) {
      const found = ICONS_BY_ID.get(id);
      if (found) pool.push(found);
    }
  }

  if (input.style === 'mascot') {
    const indM = (INDUSTRY_MASCOTS[input.industry] || []).map((id) => ICONS_BY_ID.get(id)!).filter(Boolean);
    pool.push(...indM, ...shuffle(rng, MASCOT_ICONS));
  }

  const indIds = INDUSTRY_ICONS[input.industry] || INDUSTRY_ICONS.other;
  for (const id of shuffle(rng, indIds)) {
    const icon = ICONS_BY_ID.get(id);
    if (icon) pool.push(icon);
  }

  const styleIds = STYLE_ICONS[input.style] || [];
  for (const id of shuffle(rng, styleIds)) {
    const icon = ICONS_BY_ID.get(id);
    if (icon) pool.push(icon);
  }

  if (input.iconPreference === 'auto') {
    if (input.style === 'abstract') pool.unshift(...shuffle(rng, ABSTRACT_ICONS).slice(0, 3));
    if (input.style === 'geometric') pool.unshift(...shuffle(rng, GEOMETRIC_ICONS).slice(0, 3));
    pool.push(...shuffle(rng, ABSTRACT_ICONS).slice(0, 2), ...shuffle(rng, GEOMETRIC_ICONS).slice(0, 2));
  }

  // Deduplicate keeping priority order
  const seen = new Set<string>();
  return pool.filter((i) => {
    if (seen.has(i.id)) return false;
    seen.add(i.id);
    return true;
  });
}

function selectTemplates(input: LogoInput, count: number, rng: () => number): LogoTemplate[] {
  let eligible = TEMPLATES.filter((t) => {
    if (input.iconPreference === 'none') return t.iconMode === 'none';
    if (input.iconPreference === 'monogram') return t.iconMode === 'monogram';
    if (input.iconPreference === 'mascot') return t.iconMode === 'icon';
    if (input.iconPreference !== 'auto') return t.iconMode === 'icon';
    return true;
  });

  if (eligible.length < count) eligible = TEMPLATES.slice();

  // Score each template by style match + preference
  const scored = shuffle(rng, eligible).map((t) => {
    let score = rng() * 0.4;
    if (t.styles.includes(input.style)) score += 3;
    if (input.style === 'mascot' && t.layout === 'mascot') score += 2.5;
    if (input.iconPreference === 'mascot' && t.prefers?.includes('mascot')) score += 2;
    if (input.style === 'vintage' && (t.layout === 'badge' || t.layout === 'emblem')) score += 1.5;
    if (input.style === 'minimal' && (t.layout === 'horizontal' || t.layout === 'wordmark')) score += 1;
    return { t, score };
  });
  scored.sort((a, b) => b.score - a.score);

  // Greedily pick templates with DISTINCT layout families first so the 4 results look genuinely different
  const chosen: LogoTemplate[] = [];
  const usedLayouts = new Set<string>();
  const usedIds = new Set<string>();

  for (const { t } of scored) {
    if (chosen.length >= count) break;
    if (!usedLayouts.has(t.layout)) {
      chosen.push(t);
      usedLayouts.add(t.layout);
      usedIds.add(t.id);
    }
  }
  for (const { t } of scored) {
    if (chosen.length >= count) break;
    if (!usedIds.has(t.id)) {
      chosen.push(t);
      usedIds.add(t.id);
    }
  }
  return chosen;
}

/** Shablon va stiker render uchun umumiy RenderContext quradi. */
function buildRenderContext(input: LogoInput, params: VariantParams, textMode: TextMode, icon: IconDef): RenderContext {
  const { primary, secondary } = resolvePaletteColors(input);
  const colors = buildColors(primary, secondary);
  const text = createTextEngine(textMode);
  const rng = makeRng(params.seed);
  const uid = `lm${(params.seed >>> 0).toString(36).slice(0, 6)}`;
  const defs: string[] = [];

  let markFill = colors.primary;
  if (params.colorMode === 'gradient' && input.palette !== 'bw') {
    const gid = `${uid}-grad`;
    defs.push(
      `<linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%">` +
        `<stop offset="0%" stop-color="${colors.primary}"/>` +
        `<stop offset="100%" stop-color="${colors.secondary}"/>` +
        `</linearGradient>`,
    );
    markFill = `url(#${gid})`;
  }

  const cleanName = input.brandName.trim().replace(/\s+/g, ' ');
  const display = params.font.caps ? cleanName.toUpperCase() : cleanName;

  return {
    input,
    name: cleanName,
    display,
    initials: extractInitials(cleanName),
    tagline: extractTagline(input.description),
    colors,
    font: params.font,
    font2: params.font2,
    icon,
    colorMode: params.colorMode,
    text,
    rng,
    uid,
    id: (n: string) => `${uid}-${n}`,
    defs,
    markFill,
    year: new Date().getFullYear(),
  };
}

export function renderVariant(
  input: LogoInput,
  params: VariantParams,
  textMode: TextMode = 'path',
): { svg: string; width: number; height: number; templateName: string } {
  const template = TEMPLATES_BY_ID.get(params.templateId) || TEMPLATES[0];
  const icon = ICONS_BY_ID.get(params.iconId) || ALL_ICONS[0];
  const ctx = buildRenderContext(input, params, textMode, icon);
  const defs = ctx.defs;
  const cleanName = ctx.name;

  const { width, height, body } = template.render(ctx);
  const defsXml = defs.length ? `<defs>${defs.join('')}</defs>` : '';
  const titleXml = `<title>${escapeXml(cleanName)} — ${escapeXml(template.name)}</title>`;

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" fill="none" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">` +
    titleXml +
    defsXml +
    body +
    `</svg>`;

  return { svg, width, height, templateName: template.name };
}

export function generateLogos(
  rawInput: LogoInput,
  options: { count?: number; seed?: number; textMode?: TextMode } = {},
): { logos: GeneratedLogo[]; seed: number; normalizedInput: LogoInput } {
  const count = Math.min(6, Math.max(1, options.count ?? 4));
  const { primary, secondary } = resolvePaletteColors(rawInput);
  const input: LogoInput = {
    ...rawInput,
    brandName: rawInput.brandName.trim().slice(0, 30) || 'LogoMaker',
    description: rawInput.description?.trim().slice(0, 200) || '',
    primaryColor: primary,
    secondaryColor: secondary,
  };

  const baseSeed =
    options.seed !== undefined
      ? (options.seed & 0x7fffffff) || 1234567
      : (hashString(`${input.brandName}|${input.style}|${input.palette}|${Date.now()}|${Math.random()}`) &
          0x7fffffff) ||
        1234567;
  const rng = makeRng(baseSeed);

  const templates = selectTemplates(input, count, rng);
  const icons = candidateIcons(input, rng);
  const styleFonts = STYLE_FONTS[input.style] || STYLE_FONTS.modern;
  const colorModes: ('solid' | 'gradient' | 'duo')[] =
    input.palette === 'bw' ? ['solid', 'duo', 'solid', 'duo'] : ['gradient', 'solid', 'duo', 'gradient'];

  const taglineFont: FontChoice = { key: 'montserrat', weight: 500, caps: true };

  const logos: GeneratedLogo[] = templates.map((tpl, idx) => {
    // Pick distinct icon for each variation
    let chosenIcon = icons[idx % Math.max(1, icons.length)] || ALL_ICONS[0];
    if (tpl.iconMode === 'monogram') {
      chosenIcon = MONOGRAM_ICON;
    } else if (tpl.prefers?.length) {
      const preferred = icons.find((ic, i) => tpl.prefers!.includes(ic.kind) && i >= idx) ||
        icons.find((ic) => tpl.prefers!.includes(ic.kind));
      if (preferred) chosenIcon = preferred;
    }

    const font: FontChoice =
      input.typography !== 'auto'
        ? TYPOGRAPHY_MAP[input.typography]
        : styleFonts[idx % styleFonts.length] || pick(rng, styleFonts);

    const variantSeed = ((baseSeed + idx * 7919 + hashString(tpl.id)) & 0x7fffffff) || 1;
    const params: VariantParams = {
      templateId: tpl.id,
      iconId: chosenIcon.id,
      font,
      font2: taglineFont,
      colorMode: colorModes[idx % colorModes.length],
      seed: variantSeed,
    };

    const rendered = renderVariant(input, params, options.textMode ?? 'path');
    return {
      templateId: tpl.id,
      templateName: rendered.templateName,
      svg: rendered.svg,
      width: rendered.width,
      height: rendered.height,
      params,
    };
  });

  return { logos, seed: baseSeed, normalizedInput: input };
}

export type StickerArtKind = 'icon' | 'badge';

/**
 * Stiker uchun maxsus vektor art:
 * - `icon`  — faqat belgi (ikonka/monogramma), katta va aniq — Custom Emoji uchun ham ideal.
 * - `badge` — brend gradientli doira ichida oq belgi + brend nomi (dumaloq "sticker badge").
 * Matnli shablonlar (iconMode: none) uchun belgi o‘rniga monogramma ishlatiladi.
 */
export function renderStickerArt(input: LogoInput, params: VariantParams, kind: StickerArtKind): string {
  const template = TEMPLATES_BY_ID.get(params.templateId) || TEMPLATES[0];
  const icon =
    template.iconMode === 'icon' ? ICONS_BY_ID.get(params.iconId) || ALL_ICONS[0] : MONOGRAM_ICON;
  const ctx = buildRenderContext(input, params, 'path', icon);
  const { colors } = ctx;
  const head = (w: number, h: number) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">` +
    `<title>${escapeXml(ctx.name)} — ${kind === 'icon' ? 'Icon' : 'Badge'} sticker</title>`;

  if (kind === 'icon') {
    const body = icon.draw(
      { p: ctx.markFill, s: colors.secondary, a: colors.accent, d: '#111827', on: colors.onPrimary },
      ctx,
    );
    const defsXml = ctx.defs.length ? `<defs>${ctx.defs.join('')}</defs>` : '';
    return `${head(100, 100)}${defsXml}${body}</svg>`;
  }

  // Badge: 512×512
  const gid = ctx.id('badge');
  const bw = input.palette === 'bw';
  ctx.defs.push(
    `<linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${colors.primary}"/>` +
      `<stop offset="100%" stop-color="${bw ? mix(colors.primary, '#ffffff', 0.25) : colors.secondary}"/>` +
      `</linearGradient>`,
  );
  const white = '#ffffff';
  const iconSvg = icon.draw(
    {
      p: white,
      s: mix(colors.secondary, white, 0.55),
      a: mix(colors.accent, white, 0.45),
      d: '#111827',
      on: colors.primary,
    },
    ctx,
  );
  const name = ctx.display;
  const size = ctx.text.fit(name, ctx.font, 60, 320, 0.02, 22);
  const cap = ctx.text.capHeight(ctx.font);
  const nameSvg = ctx.text.draw(name, 256, 352 + (cap * size) / 2, {
    font: ctx.font,
    size,
    fill: white,
    anchor: 'middle',
    spacing: 0.02,
  });
  const body =
    `<circle cx="256" cy="256" r="246" fill="url(#${gid})"/>` +
    `<circle cx="256" cy="256" r="226" fill="none" stroke="${white}" stroke-opacity="0.35" stroke-width="5"/>` +
    `<g transform="translate(166 92) scale(1.8)">${iconSvg}</g>` +
    nameSvg;
  return `${head(512, 512)}<defs>${ctx.defs.join('')}</defs>${body}</svg>`;
}
