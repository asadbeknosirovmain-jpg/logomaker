/**
 * SVG sifat qatlami (Clean Vector).
 *
 * - Xiralik beruvchi filtrlar (`<filter>`, `feGaussianBlur`, `filter="..."`) va
 *   raster/base64 `<image>` elementlarini olib tashlaydi.
 * - Root `<svg>` ga `shape-rendering` / `text-rendering="geometricPrecision"` qo‘shadi.
 * - Istalgan o‘lchamdagi shablon chiqishini aniq `viewBox="0 0 1024 1024"` kvadrat
 *   kanvasga markazlab joylashtiradi (eksport, stiker va PNG uchun).
 */

export const CANVAS = 1024;

export interface SvgBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const ROOT_RE = /<svg\b([^>]*)>/i;

/** Root `<svg>` ning viewBox (yoki width/height) qiymatini o‘qiydi. */
export function readViewBox(svg: string): SvgBox {
  const root = ROOT_RE.exec(svg)?.[1] ?? '';
  const vb = /\bviewBox\s*=\s*"([^"]+)"/i.exec(root)?.[1];
  if (vb) {
    const [x, y, w, h] = vb.trim().split(/[\s,]+/).map(Number);
    if ([x, y, w, h].every(Number.isFinite) && w > 0 && h > 0) return { x, y, width: w, height: h };
  }
  const w = Number(/\bwidth\s*=\s*"([\d.]+)/i.exec(root)?.[1]);
  const h = Number(/\bheight\s*=\s*"([\d.]+)/i.exec(root)?.[1]);
  return { x: 0, y: 0, width: w > 0 ? w : CANVAS, height: h > 0 ? h : CANVAS };
}

/** Xiralik va past sifatli raster elementlarni olib tashlaydi. */
export function stripBlurAndRaster(svg: string): string {
  return (
    svg
      // <filter> ta'riflari (feGaussianBlur, feDropShadow va h.k.)
      .replace(/<filter\b[\s\S]*?<\/filter>/gi, '')
      .replace(/<filter\b[^>]*\/>/gi, '')
      .replace(/<fe[A-Z][\w]*\b[^>]*\/>/g, '')
      .replace(/<fe[A-Z][\w]*\b[\s\S]*?<\/fe[A-Z][\w]*>/g, '')
      // filter="url(#...)" va style ichidagi filter: ...
      .replace(/\sfilter\s*=\s*"[^"]*"/gi, '')
      .replace(/filter\s*:\s*[^;"]+;?/gi, '')
      // base64 / tashqi raster rasmlar
      .replace(/<image\b[\s\S]*?(?:\/>|<\/image>)/gi, '')
  );
}

/** Root `<svg>` atributlarini aniq geometrik render uchun yangilaydi. */
export function withPrecisionAttrs(svg: string): string {
  return svg.replace(ROOT_RE, (_m, attrs: string) => {
    let a = attrs
      .replace(/\sshape-rendering="[^"]*"/gi, '')
      .replace(/\stext-rendering="[^"]*"/gi, '')
      .replace(/\scolor-interpolation-filters="[^"]*"/gi, '');
    if (!/\bxmlns=/.test(a)) a = ` xmlns="http://www.w3.org/2000/svg"${a}`;
    return `<svg${a} shape-rendering="geometricPrecision" text-rendering="geometricPrecision">`;
  });
}

function r3(n: number) {
  return Math.round(n * 1000) / 1000;
}

/**
 * Shablon SVG ni `viewBox="0 0 1024 1024"` kvadrat kanvasga markazlab joylaydi.
 * `margin` — har tomondagi bo‘sh joy ulushi (0.08 = 8%).
 */
export function toSquareSvg(
  svg: string,
  opts: { size?: number; margin?: number; /** viewBox o‘rniga ishlatiladigan kontent chegarasi */ box?: SvgBox } = {},
): string {
  const size = opts.size ?? CANVAS;
  const margin = Math.min(0.4, Math.max(0, opts.margin ?? 0.08));
  const clean = stripBlurAndRaster(svg);
  const box = opts.box ?? readViewBox(clean);

  const m = /<svg\b[^>]*>([\s\S]*)<\/svg>\s*$/i.exec(clean.trim());
  let inner = m ? m[1] : clean;

  // <title> va <defs> ni root darajasida saqlaymiz (ID havolalari o‘zgarmaydi)
  const title = /<title>[\s\S]*?<\/title>/i.exec(inner)?.[0] ?? '';
  inner = inner.replace(title, '');
  const defsBlocks = inner.match(/<defs\b[\s\S]*?<\/defs>/gi) ?? [];
  for (const d of defsBlocks) inner = inner.replace(d, '');

  const avail = size * (1 - margin * 2);
  const scale = Math.min(avail / box.width, avail / box.height);
  const tx = (size - box.width * scale) / 2 - box.x * scale;
  const ty = (size - box.height * scale) / 2 - box.y * scale;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" ` +
    `fill="none" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">` +
    title +
    defsBlocks.join('') +
    `<g transform="translate(${r3(tx)} ${r3(ty)}) scale(${r3(scale)})">${inner}</g>` +
    `</svg>`
  );
}

/** Yakuniy toza vektor: filtrsiz, rastrsiz, aniq render atributlari bilan. */
export function cleanVectorSvg(svg: string): string {
  return withPrecisionAttrs(stripBlurAndRaster(svg));
}
