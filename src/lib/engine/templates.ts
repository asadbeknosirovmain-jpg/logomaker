/**
 * 42 reusable, dynamic SVG logo templates across 7 layout families:
 * horizontal, stacked, emblem, badge, wordmark, lettermark, mascot.
 *
 * Every template has a transparent background (no full-canvas white rect),
 * dynamically adapts to brand name length, colors, gradient mode, icon and typography.
 */
import type { IconColors, LogoTemplate, RenderContext } from './types';
import { arcPath, polygon, r2, star } from './utils';

function drawIcon(ctx: RenderContext, x: number, y: number, size: number, colors?: Partial<IconColors>) {
  const c: IconColors = {
    p: colors?.p ?? ctx.markFill,
    s: colors?.s ?? ctx.colors.secondary,
    a: colors?.a ?? ctx.colors.accent,
    d: colors?.d ?? '#111827',
    on: colors?.on ?? ctx.colors.onPrimary,
  };
  const scale = r2(size / 100);
  return `<g transform="translate(${r2(x)} ${r2(y)}) scale(${scale})">${ctx.icon.draw(c, ctx)}</g>`;
}

function drawMonogramText(
  ctx: RenderContext,
  cx: number,
  cy: number,
  maxBox: number,
  fill: string,
  spacing = -0.02,
) {
  const letters = ctx.initials;
  const cap = ctx.text.capHeight(ctx.font);
  let size = (maxBox * 0.78) / Math.max(cap, 0.5);
  size = ctx.text.fit(letters, ctx.font, size, maxBox * 0.85, letters.length > 1 ? spacing : 0, 14);
  const h = cap * size;
  return ctx.text.draw(letters, cx, cy + h / 2, {
    font: ctx.font,
    size,
    fill,
    anchor: 'middle',
    spacing: letters.length > 1 ? spacing : 0,
  });
}

function splitWords(name: string): [string, string] {
  const trimmed = name.trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    const mid = Math.ceil(parts.length / 2);
    return [parts.slice(0, mid).join(' '), parts.slice(mid).join(' ')];
  }
  const mid = Math.ceil(trimmed.length / 2);
  return [trimmed.slice(0, mid), trimmed.slice(mid)];
}

export const TEMPLATES: LogoTemplate[] = [
  // ───────────────────────────── 1–8: HORIZONTAL LOCKUPS ─────────────────────────────
  {
    id: 'hz-clean-left',
    name: 'Clean Left Mark',
    description: 'Balanced horizontal lockup with left icon and crisp brand title',
    layout: 'horizontal',
    iconMode: 'icon',
    styles: ['minimal', 'modern', 'technology'],
    render: (ctx) => {
      const W = 820, H = 300;
      const iconHtml = drawIcon(ctx, 64, 82, 136);
      const hasTag = Boolean(ctx.tagline);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 74, 510, 0.02, 26);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const baseY = hasTag ? 150 + cap * 0.28 : 150 + cap * 0.5;
      let textHtml = ctx.text.draw(ctx.display, 234, baseY, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        spacing: 0.02,
      });
      if (hasTag) {
        const tSize = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 19, 500, 0.22, 11);
        textHtml += ctx.text.draw(ctx.tagline.toUpperCase(), 236, baseY + 38, {
          font: ctx.font2,
          size: tSize,
          fill: ctx.colors.secondary,
          spacing: 0.22,
        });
      }
      return { width: W, height: H, body: iconHtml + textHtml };
    },
  },
  {
    id: 'hz-squircle-badge',
    name: 'Squircle App Tile',
    description: 'Modern rounded app-icon container beside bold typography',
    layout: 'horizontal',
    iconMode: 'icon',
    styles: ['modern', 'technology', 'gaming'],
    render: (ctx) => {
      const W = 840, H = 300;
      const tile = `<rect x="58" y="76" width="148" height="148" rx="38" fill="${ctx.markFill}"/>`;
      const innerIcon = drawIcon(ctx, 84, 102, 96, {
        p: ctx.colors.onPrimary,
        s: ctx.colors.tint,
        a: ctx.colors.onPrimary,
        on: ctx.colors.primary,
      });
      const fSize = ctx.text.fit(ctx.display, ctx.font, 72, 520, 0.01, 26);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const hasTag = Boolean(ctx.tagline);
      const y = hasTag ? 148 + cap * 0.26 : 150 + cap * 0.5;
      let txt = ctx.text.draw(ctx.display, 242, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        spacing: 0.01,
      });
      if (hasTag) {
        const ts = ctx.text.fit(ctx.tagline, ctx.font2, 21, 510, 0.08, 12);
        txt += ctx.text.draw(ctx.tagline, 244, y + 38, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          spacing: 0.08,
        });
      }
      return { width: W, height: H, body: tile + innerIcon + txt };
    },
  },
  {
    id: 'hz-divider-line',
    name: 'Editorial Divider',
    description: 'Icon separated from typography by a refined vertical accent rule',
    layout: 'horizontal',
    iconMode: 'icon',
    styles: ['minimal', 'luxury', 'elegant'],
    render: (ctx) => {
      const W = 860, H = 300;
      const icon = drawIcon(ctx, 62, 88, 124);
      const divider = `<rect x="216" y="84" width="3.5" height="132" rx="1.75" fill="${ctx.colors.secondary}" opacity="0.75"/>`;
      const fSize = ctx.text.fit(ctx.display, ctx.font, 68, 540, 0.06, 24);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const hasTag = Boolean(ctx.tagline);
      const y = hasTag ? 148 + cap * 0.25 : 150 + cap * 0.5;
      let txt = ctx.text.draw(ctx.display, 250, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        spacing: 0.06,
      });
      if (hasTag) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 17, 530, 0.28, 11);
        txt += ctx.text.draw(ctx.tagline.toUpperCase(), 252, y + 36, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.primary,
          spacing: 0.28,
        });
      }
      return { width: W, height: H, body: icon + divider + txt };
    },
  },
  {
    id: 'hz-circle-halo',
    name: 'Dual Ring Halo',
    description: 'Circular dual-tone ring framing the brand icon',
    layout: 'horizontal',
    iconMode: 'icon',
    styles: ['modern', 'abstract', 'elegant'],
    render: (ctx) => {
      const W = 840, H = 300;
      const rings =
        `<circle cx="134" cy="150" r="74" fill="none" stroke="${ctx.markFill}" stroke-width="7"/>` +
        `<path d="${arcPath(134, 150, 84, -45, 115)}" fill="none" stroke="${ctx.colors.secondary}" stroke-width="4" stroke-linecap="round"/>`;
      const icon = drawIcon(ctx, 90, 106, 88);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 70, 510, 0.03, 25);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = ctx.tagline ? 148 + cap * 0.25 : 150 + cap * 0.5;
      let txt = ctx.text.draw(ctx.display, 246, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        spacing: 0.03,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline, ctx.font2, 20, 500, 0.12, 11);
        txt += ctx.text.draw(ctx.tagline, 248, y + 36, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          spacing: 0.12,
        });
      }
      return { width: W, height: H, body: rings + icon + txt };
    },
  },
  {
    id: 'hz-split-color',
    name: 'Split Tone Title',
    description: 'Icon paired with a dual-colored two-part brand title',
    layout: 'horizontal',
    iconMode: 'icon',
    styles: ['modern', 'technology', 'gaming'],
    render: (ctx) => {
      const W = 860, H = 300;
      const icon = drawIcon(ctx, 58, 84, 132);
      const [p1, p2] = splitWords(ctx.display);
      let size = 72;
      const totalMeasure = (s: number) =>
        ctx.text.measure(p1, ctx.font, s, 0.01) +
        (ctx.display.includes(' ') ? s * 0.26 : 0) +
        ctx.text.measure(p2, ctx.font, s, 0.01);
      while (totalMeasure(size) > 560 && size > 26) size -= 2;
      const cap = ctx.text.capHeight(ctx.font) * size;
      const y = ctx.tagline ? 148 + cap * 0.28 : 150 + cap * 0.5;
      const w1 = ctx.text.measure(p1, ctx.font, size, 0.01);
      const gap = ctx.display.includes(' ') ? size * 0.26 : 2;
      let txt =
        ctx.text.draw(p1, 224, y, { font: ctx.font, size, fill: ctx.colors.ink, spacing: 0.01 }) +
        ctx.text.draw(p2, 224 + w1 + gap, y, { font: ctx.font, size, fill: ctx.markFill, spacing: 0.01 });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 18, 540, 0.2, 11);
        txt += ctx.text.draw(ctx.tagline.toUpperCase(), 226, y + 36, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          spacing: 0.2,
        });
      }
      return { width: W, height: H, body: icon + txt };
    },
  },
  {
    id: 'hz-hex-tech',
    name: 'Hexagon Tech Node',
    description: 'Precision hexagon housing the mark with futuristic accent bar',
    layout: 'horizontal',
    iconMode: 'icon',
    styles: ['technology', 'geometric', 'gaming'],
    prefers: ['symbol', 'geometric'],
    render: (ctx) => {
      const W = 860, H = 300;
      const hex =
        `<polygon points="${polygon(132, 150, 78, 6)}" fill="${ctx.markFill}"/>` +
        `<polygon points="${polygon(132, 150, 66, 6)}" fill="none" stroke="${ctx.colors.onPrimary}" stroke-width="2.5" opacity="0.45"/>`;
      const icon = drawIcon(ctx, 90, 108, 84, {
        p: ctx.colors.onPrimary,
        s: ctx.colors.tint,
        a: ctx.colors.onPrimary,
        on: ctx.colors.primary,
      });
      const fSize = ctx.text.fit(ctx.display, ctx.font, 68, 540, 0.05, 24);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = 148 + cap * 0.26;
      const txt = ctx.text.draw(ctx.display, 240, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        spacing: 0.05,
      });
      const w = ctx.text.measure(ctx.display, ctx.font, fSize, 0.05);
      const bar =
        `<rect x="240" y="${r2(y + 16)}" width="${r2(Math.min(w, 160))}" height="5" rx="2.5" fill="${ctx.colors.secondary}"/>` +
        (ctx.tagline
          ? ctx.text.draw(
              ctx.tagline.toUpperCase(),
              240,
              y + 44,
              {
                font: ctx.font2,
                size: ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 17, 520, 0.22, 11),
                fill: ctx.colors.secondary,
                spacing: 0.22,
              },
            )
          : '');
      return { width: W, height: H, body: hex + icon + txt + bar };
    },
  },
  {
    id: 'hz-right-emblem',
    name: 'Right Anchor Mark',
    description: 'Right-aligned brand title anchored by a bold emblem on the right',
    layout: 'horizontal',
    iconMode: 'icon',
    styles: ['modern', 'minimal', 'abstract'],
    render: (ctx) => {
      const W = 840, H = 300;
      const icon =
        `<circle cx="704" cy="150" r="72" fill="${ctx.colors.tint}" opacity="0.28"/>` +
        drawIcon(ctx, 642, 88, 124);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 70, 520, 0.02, 24);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = ctx.tagline ? 148 + cap * 0.26 : 150 + cap * 0.5;
      let txt = ctx.text.draw(ctx.display, 600, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'end',
        spacing: 0.02,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 18, 500, 0.2, 11);
        txt += ctx.text.draw(ctx.tagline.toUpperCase(), 600, y + 36, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.primary,
          anchor: 'end',
          spacing: 0.2,
        });
      }
      return { width: W, height: H, body: txt + icon };
    },
  },
  {
    id: 'hz-capsule-pill',
    name: 'Capsule Pill Banner',
    description: 'Full pill silhouette wrapping both icon and brand name',
    layout: 'horizontal',
    iconMode: 'icon',
    styles: ['modern', 'minimal', 'gaming'],
    render: (ctx) => {
      const W = 860, H = 300;
      const fSize = ctx.text.fit(ctx.display, ctx.font, 60, 470, 0.04, 24);
      const tw = ctx.text.measure(ctx.display, ctx.font, fSize, 0.04);
      const pillW = Math.min(780, Math.max(420, tw + 230));
      const x0 = (W - pillW) / 2;
      const pill =
        `<rect x="${r2(x0)}" y="78" width="${r2(pillW)}" height="144" rx="72" fill="${ctx.markFill}"/>` +
        `<circle cx="${r2(x0 + 72)}" cy="150" r="56" fill="${ctx.colors.onPrimary}"/>`;
      const icon = drawIcon(ctx, x0 + 34, 112, 76, {
        p: ctx.colors.primary,
        s: ctx.colors.secondary,
      });
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const txt = ctx.text.draw(ctx.display, x0 + 150, 150 + cap * 0.5, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.onPrimary,
        spacing: 0.04,
      });
      return { width: W, height: H, body: pill + icon + txt };
    },
  },

  // ───────────────────────────── 9–16: STACKED VERTICAL LOCKUPS ─────────────────────────────
  {
    id: 'st-centered-classic',
    name: 'Centered Hero Stack',
    description: 'Icon poised above a centered display wordmark and subtitle',
    layout: 'stacked',
    iconMode: 'icon',
    styles: ['minimal', 'modern', 'elegant'],
    render: (ctx) => {
      const W = 640, H = 640;
      const icon = drawIcon(ctx, 232, 108, 176);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 72, 540, 0.05, 24);
      let txt = ctx.text.draw(ctx.display, 320, 396, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.05,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 20, 480, 0.28, 11);
        txt +=
          `<line x1="250" y1="426" x2="390" y2="426" stroke="${ctx.colors.secondary}" stroke-width="2.5" opacity="0.7"/>` +
          ctx.text.draw(ctx.tagline.toUpperCase(), 320, 464, {
            font: ctx.font2,
            size: ts,
            fill: ctx.colors.secondary,
            anchor: 'middle',
            spacing: 0.28,
          });
      }
      return { width: W, height: H, body: icon + txt };
    },
  },
  {
    id: 'st-diamond-pedestal',
    name: 'Diamond Pedestal',
    description: 'Rotated diamond frame floating over luxury serif typography',
    layout: 'stacked',
    iconMode: 'icon',
    styles: ['luxury', 'geometric', 'elegant'],
    render: (ctx) => {
      const W = 640, H = 640;
      const frame =
        `<rect x="242" y="106" width="156" height="156" rx="18" transform="rotate(45 320 184)" fill="${ctx.markFill}"/>` +
        `<rect x="254" y="118" width="132" height="132" rx="12" transform="rotate(45 320 184)" fill="none" stroke="${ctx.colors.onPrimary}" stroke-width="2" opacity="0.55"/>`;
      const icon = drawIcon(ctx, 268, 132, 104, {
        p: ctx.colors.onPrimary,
        s: ctx.colors.tint,
        a: ctx.colors.onPrimary,
        on: ctx.colors.primary,
      });
      const fSize = ctx.text.fit(ctx.display, ctx.font, 66, 540, 0.08, 24);
      let txt = ctx.text.draw(ctx.display, 320, 408, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.08,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 18, 480, 0.3, 11);
        txt += ctx.text.draw(ctx.tagline.toUpperCase(), 320, 454, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.primary,
          anchor: 'middle',
          spacing: 0.3,
        });
      }
      return { width: W, height: H, body: frame + icon + txt };
    },
  },
  {
    id: 'st-circle-medallion',
    name: 'Circular Medallion Stack',
    description: 'Filled circular medallion atop bold centered lettering',
    layout: 'stacked',
    iconMode: 'icon',
    styles: ['modern', 'abstract', 'mascot'],
    render: (ctx) => {
      const W = 640, H = 640;
      const medal =
        `<circle cx="320" cy="196" r="102" fill="${ctx.markFill}"/>` +
        `<circle cx="320" cy="196" r="114" fill="none" stroke="${ctx.colors.secondary}" stroke-width="3.5" stroke-dasharray="12 10"/>`;
      const icon = drawIcon(ctx, 258, 134, 124, {
        p: ctx.colors.onPrimary,
        s: ctx.colors.tint,
        a: ctx.colors.onPrimary,
        on: ctx.colors.primary,
      });
      const fSize = ctx.text.fit(ctx.display, ctx.font, 68, 540, 0.04, 24);
      let txt = ctx.text.draw(ctx.display, 320, 412, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.04,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline, ctx.font2, 22, 480, 0.1, 12);
        txt += ctx.text.draw(ctx.tagline, 320, 456, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          anchor: 'middle',
          spacing: 0.1,
        });
      }
      return { width: W, height: H, body: medal + icon + txt };
    },
  },
  {
    id: 'st-crown-ornament',
    name: 'Atelier Ornament',
    description: 'Fine ornamental dividers and botanical dots framing a luxury stack',
    layout: 'stacked',
    iconMode: 'icon',
    styles: ['luxury', 'elegant', 'vintage'],
    render: (ctx) => {
      const W = 640, H = 640;
      const icon = drawIcon(ctx, 252, 108, 136);
      const ornament =
        `<line x1="170" y1="286" x2="296" y2="286" stroke="${ctx.colors.primary}" stroke-width="2"/>` +
        `<polygon points="320,276 330,286 320,296 310,286" fill="${ctx.colors.secondary}"/>` +
        `<line x1="344" y1="286" x2="470" y2="286" stroke="${ctx.colors.primary}" stroke-width="2"/>`;
      const fSize = ctx.text.fit(ctx.display, ctx.font, 66, 540, 0.1, 22);
      let txt = ctx.text.draw(ctx.display, 320, 382, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.1,
      });
      const sub = (ctx.tagline || `EST. ${ctx.year}`).toUpperCase();
      const ts = ctx.text.fit(sub, ctx.font2, 18, 480, 0.34, 11);
      txt += ctx.text.draw(sub, 320, 434, {
        font: ctx.font2,
        size: ts,
        fill: ctx.colors.secondary,
        anchor: 'middle',
        spacing: 0.34,
      });
      return { width: W, height: H, body: icon + ornament + txt };
    },
  },
  {
    id: 'st-floating-arch',
    name: 'Architectural Arch',
    description: 'Minimalist arch window framing the icon above clean type',
    layout: 'stacked',
    iconMode: 'icon',
    styles: ['elegant', 'minimal', 'luxury'],
    render: (ctx) => {
      const W = 640, H = 640;
      const arch =
        `<path d="M236 296 V178 A84 84 0 0 1 404 178 V296 Z" fill="none" stroke="${ctx.markFill}" stroke-width="6"/>` +
        `<line x1="212" y1="296" x2="428" y2="296" stroke="${ctx.colors.secondary}" stroke-width="4" stroke-linecap="round"/>`;
      const icon = drawIcon(ctx, 266, 148, 108);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 66, 540, 0.08, 22);
      let txt = ctx.text.draw(ctx.display, 320, 398, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.08,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 18, 480, 0.26, 11);
        txt += ctx.text.draw(ctx.tagline.toUpperCase(), 320, 444, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          anchor: 'middle',
          spacing: 0.26,
        });
      }
      return { width: W, height: H, body: arch + icon + txt };
    },
  },
  {
    id: 'st-abstract-halo',
    name: 'Offset Orbit Stack',
    description: 'Asymmetric overlapping color discs behind the central icon',
    layout: 'stacked',
    iconMode: 'icon',
    styles: ['abstract', 'modern', 'elegant'],
    prefers: ['abstract', 'symbol'],
    render: (ctx) => {
      const W = 640, H = 640;
      const blobs =
        `<circle cx="298" cy="192" r="88" fill="${ctx.markFill}" opacity="0.16"/>` +
        `<circle cx="348" cy="210" r="68" fill="${ctx.colors.secondary}" opacity="0.18"/>`;
      const icon = drawIcon(ctx, 244, 120, 152);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 70, 540, 0.03, 24);
      let txt = ctx.text.draw(ctx.display, 320, 396, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.03,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline, ctx.font2, 21, 480, 0.1, 12);
        txt += ctx.text.draw(ctx.tagline, 320, 442, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.primary,
          anchor: 'middle',
          spacing: 0.1,
        });
      }
      return { width: W, height: H, body: blobs + icon + txt };
    },
  },
  {
    id: 'st-tech-circuit',
    name: 'Cyber Bracket Stack',
    description: 'Tech corner brackets surrounding the mark above futuristic type',
    layout: 'stacked',
    iconMode: 'icon',
    styles: ['technology', 'geometric', 'gaming'],
    render: (ctx) => {
      const W = 640, H = 640;
      const br =
        `<path d="M216 142 V106 H252 M388 106 H424 V142 M424 254 V290 H388 M252 290 H216 V254" fill="none" stroke="${ctx.colors.secondary}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
      const icon = drawIcon(ctx, 246, 124, 148);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 66, 540, 0.08, 22);
      let txt = ctx.text.draw(ctx.display, 320, 398, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.08,
      });
      const sub = (ctx.tagline || ctx.input.industry).toUpperCase();
      const ts = ctx.text.fit(sub, ctx.font2, 18, 460, 0.3, 11);
      txt += ctx.text.draw(sub, 320, 444, {
        font: ctx.font2,
        size: ts,
        fill: ctx.colors.primary,
        anchor: 'middle',
        spacing: 0.3,
      });
      return { width: W, height: H, body: br + icon + txt };
    },
  },
  {
    id: 'st-ribbon-underline',
    name: 'Banner Underline Stack',
    description: 'Stacked mark with a bold color pill highlighting the tagline',
    layout: 'stacked',
    iconMode: 'icon',
    styles: ['modern', 'vintage', 'gaming'],
    render: (ctx) => {
      const W = 640, H = 640;
      const icon = drawIcon(ctx, 240, 96, 160);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 72, 540, 0.04, 24);
      const title = ctx.text.draw(ctx.display, 320, 368, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.04,
      });
      const sub = (ctx.tagline || ctx.input.industry).toUpperCase();
      const ts = ctx.text.fit(sub, ctx.font2, 20, 400, 0.22, 12);
      const sw = ctx.text.measure(sub, ctx.font2, ts, 0.22) + 56;
      const cap = ctx.text.capHeight(ctx.font2) * ts;
      const pill =
        `<rect x="${r2(320 - sw / 2)}" y="402" width="${r2(sw)}" height="46" rx="23" fill="${ctx.markFill}"/>` +
        ctx.text.draw(sub, 320, 425 + cap * 0.5, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.onPrimary,
          anchor: 'middle',
          spacing: 0.22,
        });
      return { width: W, height: H, body: icon + title + pill };
    },
  },

  // ───────────────────────────── 17–24: EMBLEMS, SEALS & BADGES ─────────────────────────────
  {
    id: 'em-vintage-seal',
    name: 'Heritage Circular Seal',
    description: 'Curved arc typography inside concentric heritage seal rings',
    layout: 'badge',
    iconMode: 'icon',
    styles: ['vintage', 'luxury', 'elegant'],
    render: (ctx) => {
      const W = 640, H = 640;
      const rings =
        `<circle cx="320" cy="320" r="246" fill="${ctx.markFill}"/>` +
        `<circle cx="320" cy="320" r="230" fill="none" stroke="${ctx.colors.onPrimary}" stroke-width="3" stroke-dasharray="6 8"/>` +
        `<circle cx="320" cy="320" r="152" fill="none" stroke="${ctx.colors.onPrimary}" stroke-width="2.5"/>`;
      const topStr = ctx.display.toUpperCase();
      const topSize = ctx.text.fit(topStr, ctx.font, 36, 440, 0.14, 16);
      const topArc = ctx.text.arc(topStr, {
        cx: 320,
        cy: 320,
        r: 186,
        side: 'top',
        font: ctx.font,
        size: topSize,
        fill: ctx.colors.onPrimary,
        spacing: 0.14,
      });
      const botStr = (ctx.tagline || `EST • ${ctx.year}`).toUpperCase();
      const botSize = ctx.text.fit(botStr, ctx.font2, 22, 360, 0.22, 12);
      const botArc = ctx.text.arc(botStr, {
        cx: 320,
        cy: 320,
        r: 196,
        side: 'bottom',
        font: ctx.font2,
        size: botSize,
        fill: ctx.colors.onPrimary,
        spacing: 0.22,
      });
      const stars =
        `<polygon points="${star(132, 320, 12, 5, 5)}" fill="${ctx.colors.secondary}"/>` +
        `<polygon points="${star(508, 320, 12, 5, 5)}" fill="${ctx.colors.secondary}"/>`;
      const icon = drawIcon(ctx, 250, 250, 140, {
        p: ctx.colors.onPrimary,
        s: ctx.colors.tint,
        a: ctx.colors.onPrimary,
        on: ctx.colors.primary,
      });
      return { width: W, height: H, body: rings + topArc + botArc + stars + icon };
    },
  },
  {
    id: 'em-shield-crest',
    name: 'Heraldic Shield Crest',
    description: 'Bold crest shield with ribbon nameplate across the lower front',
    layout: 'emblem',
    iconMode: 'icon',
    styles: ['gaming', 'vintage', 'luxury'],
    render: (ctx) => {
      const W = 640, H = 640;
      const shield =
        `<path d="M320 64 L510 132 V304 C510 442 424 532 320 578 C216 532 130 442 130 304 V132 Z" fill="${ctx.markFill}"/>` +
        `<path d="M320 88 L488 148 V302 C488 424 410 506 320 550 C230 506 152 424 152 302 V148 Z" fill="none" stroke="${ctx.colors.onPrimary}" stroke-width="4" opacity="0.6"/>`;
      const icon = drawIcon(ctx, 236, 152, 168, {
        p: ctx.colors.onPrimary,
        s: ctx.colors.tint,
        a: ctx.colors.onPrimary,
        on: ctx.colors.primary,
      });
      const fSize = ctx.text.fit(ctx.display.toUpperCase(), ctx.font, 52, 420, 0.06, 20);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const ribbon =
        `<rect x="84" y="366" width="472" height="92" rx="16" fill="${ctx.colors.ink}"/>` +
        `<rect x="92" y="374" width="456" height="76" rx="11" fill="none" stroke="${ctx.colors.secondary}" stroke-width="2.5"/>` +
        ctx.text.draw(ctx.display.toUpperCase(), 320, 412 + cap * 0.5, {
          font: ctx.font,
          size: fSize,
          fill: '#ffffff',
          anchor: 'middle',
          spacing: 0.06,
        });
      return { width: W, height: H, body: shield + icon + ribbon };
    },
  },
  {
    id: 'em-esports-banner',
    name: 'Esports Angular Crest',
    description: 'Aggressive angular polygon plate with skewed gaming banner',
    layout: 'emblem',
    iconMode: 'icon',
    styles: ['gaming', 'technology', 'modern'],
    prefers: ['mascot', 'symbol'],
    render: (ctx) => {
      const W = 640, H = 640;
      const plate =
        `<polygon points="320,58 522,148 484,424 320,564 156,424 118,148" fill="${ctx.colors.ink}"/>` +
        `<polygon points="320,82 496,162 464,410 320,534 176,410 144,162" fill="${ctx.markFill}"/>`;
      const icon = drawIcon(ctx, 224, 142, 192, {
        p: ctx.colors.onPrimary,
        s: ctx.colors.secondary,
        a: '#ffffff',
        on: ctx.colors.ink,
      });
      const fSize = ctx.text.fit(ctx.display.toUpperCase(), ctx.font, 58, 430, 0.05, 22);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const banner =
        `<polygon points="74,378 566,358 548,462 92,482" fill="${ctx.colors.ink}" stroke="${ctx.colors.secondary}" stroke-width="5"/>` +
        `<g transform="rotate(-2.3 320 420)">` +
        ctx.text.draw(ctx.display.toUpperCase(), 320, 420 + cap * 0.5, {
          font: ctx.font,
          size: fSize,
          fill: '#ffffff',
          anchor: 'middle',
          spacing: 0.05,
        }) +
        `</g>`;
      return { width: W, height: H, body: plate + icon + banner };
    },
  },
  {
    id: 'em-hex-badge',
    name: 'Industrial Hex Badge',
    description: 'Double-walled hexagon emblem with integrated crossbar title',
    layout: 'badge',
    iconMode: 'icon',
    styles: ['geometric', 'technology', 'vintage'],
    render: (ctx) => {
      const W = 640, H = 640;
      const hex =
        `<polygon points="${polygon(320, 320, 248, 6, -90)}" fill="none" stroke="${ctx.markFill}" stroke-width="14"/>` +
        `<polygon points="${polygon(320, 320, 224, 6, -90)}" fill="none" stroke="${ctx.colors.secondary}" stroke-width="4"/>`;
      const icon = drawIcon(ctx, 252, 148, 136);
      const fSize = ctx.text.fit(ctx.display.toUpperCase(), ctx.font, 54, 430, 0.07, 20);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const bar =
        `<rect x="74" y="324" width="492" height="92" rx="14" fill="${ctx.markFill}"/>` +
        ctx.text.draw(ctx.display.toUpperCase(), 320, 370 + cap * 0.5, {
          font: ctx.font,
          size: fSize,
          fill: ctx.colors.onPrimary,
          anchor: 'middle',
          spacing: 0.07,
        });
      const sub = (ctx.tagline || `SINCE ${ctx.year}`).toUpperCase();
      const ts = ctx.text.fit(sub, ctx.font2, 18, 280, 0.26, 11);
      const subTxt = ctx.text.draw(sub, 320, 468, {
        font: ctx.font2,
        size: ts,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.26,
      });
      return { width: W, height: H, body: hex + icon + bar + subTxt };
    },
  },
  {
    id: 'em-stamp-round',
    name: 'Artisan Sunburst Stamp',
    description: 'Scalloped multi-point stamp badge with crisp central icon',
    layout: 'badge',
    iconMode: 'icon',
    styles: ['vintage', 'modern', 'mascot'],
    render: (ctx) => {
      const W = 640, H = 640;
      const burst =
        `<polygon points="${star(320, 290, 224, 204, 24)}" fill="${ctx.markFill}"/>` +
        `<circle cx="320" cy="290" r="182" fill="none" stroke="${ctx.colors.onPrimary}" stroke-width="3.5"/>`;
      const icon = drawIcon(ctx, 246, 168, 148, {
        p: ctx.colors.onPrimary,
        s: ctx.colors.tint,
        a: ctx.colors.onPrimary,
        on: ctx.colors.primary,
      });
      const fSize = ctx.text.fit(ctx.display, ctx.font, 48, 320, 0.05, 18);
      const nameTxt = ctx.text.draw(ctx.display, 320, 382, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.onPrimary,
        anchor: 'middle',
        spacing: 0.05,
      });
      const sub = (ctx.tagline || ctx.input.industry).toUpperCase();
      const ts = ctx.text.fit(sub, ctx.font2, 16, 240, 0.24, 10);
      const subTxt = ctx.text.draw(sub, 320, 418, {
        font: ctx.font2,
        size: ts,
        fill: ctx.colors.tint,
        anchor: 'middle',
        spacing: 0.24,
      });
      return { width: W, height: H, body: burst + icon + nameTxt + subTxt };
    },
  },
  {
    id: 'em-laurel-luxury',
    name: 'Royal Laurel Crest',
    description: 'Stylized geometric laurel arcs embracing the central mark',
    layout: 'emblem',
    iconMode: 'icon',
    styles: ['luxury', 'elegant', 'vintage'],
    render: (ctx) => {
      const W = 640, H = 640;
      let leaves = '';
      for (let i = 0; i < 6; i++) {
        const aL = (135 + i * 16) * (Math.PI / 180);
        const lx = 320 + 148 * Math.cos(aL);
        const ly = 224 + 148 * Math.sin(aL);
        leaves += `<ellipse cx="${r2(lx)}" cy="${r2(ly)}" rx="18" ry="8" transform="rotate(${r2(40 + i * 16)} ${r2(lx)} ${r2(ly)})" fill="${ctx.colors.secondary}"/>`;
        const rx = 640 - lx;
        leaves += `<ellipse cx="${r2(rx)}" cy="${r2(ly)}" rx="18" ry="8" transform="rotate(${r2(-40 - i * 16)} ${r2(rx)} ${r2(ly)})" fill="${ctx.colors.secondary}"/>`;
      }
      const arcs =
        `<path d="${arcPath(320, 224, 148, 122, 242)}" fill="none" stroke="${ctx.markFill}" stroke-width="4" stroke-linecap="round"/>` +
        `<path d="${arcPath(320, 224, 148, -62, 58)}" fill="none" stroke="${ctx.markFill}" stroke-width="4" stroke-linecap="round"/>`;
      const icon = drawIcon(ctx, 252, 156, 136);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 64, 520, 0.1, 22);
      let txt = ctx.text.draw(ctx.display, 320, 452, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.1,
      });
      const sub = (ctx.tagline || 'PREMIUM QUALITY').toUpperCase();
      const ts = ctx.text.fit(sub, ctx.font2, 17, 440, 0.32, 11);
      txt += ctx.text.draw(sub, 320, 498, {
        font: ctx.font2,
        size: ts,
        fill: ctx.colors.primary,
        anchor: 'middle',
        spacing: 0.32,
      });
      return { width: W, height: H, body: arcs + leaves + icon + txt };
    },
  },
  {
    id: 'em-diamond-vintage',
    name: 'Heritage Lozenge',
    description: 'Wide vintage diamond lozenge with inset border and central mark',
    layout: 'badge',
    iconMode: 'icon',
    styles: ['vintage', 'geometric', 'luxury'],
    render: (ctx) => {
      const W = 720, H = 560;
      const loz =
        `<polygon points="360,44 664,280 360,516 56,280" fill="${ctx.markFill}"/>` +
        `<polygon points="360,68 634,280 360,492 86,280" fill="none" stroke="${ctx.colors.onPrimary}" stroke-width="3" opacity="0.7"/>`;
      const icon = drawIcon(ctx, 306, 120, 108, {
        p: ctx.colors.onPrimary,
        s: ctx.colors.tint,
        a: ctx.colors.onPrimary,
        on: ctx.colors.primary,
      });
      const fSize = ctx.text.fit(ctx.display.toUpperCase(), ctx.font, 54, 420, 0.08, 20);
      const txt = ctx.text.draw(ctx.display.toUpperCase(), 360, 316, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.onPrimary,
        anchor: 'middle',
        spacing: 0.08,
      });
      const sub = `• ${(ctx.tagline || `EST. ${ctx.year}`).toUpperCase()} •`;
      const ts = ctx.text.fit(sub, ctx.font2, 17, 300, 0.22, 10);
      const subTxt = ctx.text.draw(sub, 360, 366, {
        font: ctx.font2,
        size: ts,
        fill: ctx.colors.tint,
        anchor: 'middle',
        spacing: 0.22,
      });
      return { width: W, height: H, body: loz + icon + txt + subTxt };
    },
  },
  {
    id: 'em-octagon-frame',
    name: 'Octagon Atelier Plaque',
    description: 'Architectural octagon frame around centered brand mark and name',
    layout: 'emblem',
    iconMode: 'icon',
    styles: ['geometric', 'luxury', 'minimal'],
    render: (ctx) => {
      const W = 640, H = 640;
      const oct =
        `<polygon points="${polygon(320, 320, 250, 8, 22.5)}" fill="none" stroke="${ctx.markFill}" stroke-width="10"/>` +
        `<polygon points="${polygon(320, 320, 232, 8, 22.5)}" fill="none" stroke="${ctx.colors.secondary}" stroke-width="2.5"/>`;
      const icon = drawIcon(ctx, 258, 162, 124);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 54, 370, 0.07, 20);
      let txt = ctx.text.draw(ctx.display, 320, 368, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.07,
      });
      const sub = (ctx.tagline || ctx.input.industry).toUpperCase();
      const ts = ctx.text.fit(sub, ctx.font2, 16, 300, 0.28, 10);
      txt +=
        `<line x1="230" y1="396" x2="410" y2="396" stroke="${ctx.colors.secondary}" stroke-width="2"/>` +
        ctx.text.draw(sub, 320, 430, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.primary,
          anchor: 'middle',
          spacing: 0.28,
        });
      return { width: W, height: H, body: oct + icon + txt };
    },
  },

  // ───────────────────────────── 25–31: PURE WORDMARKS (NO ICON) ─────────────────────────────
  {
    id: 'wm-minimal-dot',
    name: 'Signature Accent Dot',
    description: 'Ultra-clean typographic wordmark punctuated by a signature color dot',
    layout: 'wordmark',
    iconMode: 'none',
    styles: ['minimal', 'modern', 'technology'],
    render: (ctx) => {
      const W = 820, H = 300;
      const fSize = ctx.text.fit(ctx.display, ctx.font, 96, 680, -0.01, 30);
      const tw = ctx.text.measure(ctx.display, ctx.font, fSize, -0.01);
      const dotR = Math.max(8, fSize * 0.11);
      const totalW = tw + dotR * 2.8;
      const x0 = (W - totalW) / 2;
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = ctx.tagline ? 150 + cap * 0.28 : 150 + cap * 0.5;
      let body =
        ctx.text.draw(ctx.display, x0, y, {
          font: ctx.font,
          size: fSize,
          fill: ctx.colors.ink,
          spacing: -0.01,
        }) +
        `<circle cx="${r2(x0 + tw + dotR * 1.6)}" cy="${r2(y - dotR)}" r="${r2(dotR)}" fill="${ctx.markFill}"/>`;
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 18, 620, 0.32, 11);
        body += ctx.text.draw(ctx.tagline.toUpperCase(), W / 2, y + 46, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          anchor: 'middle',
          spacing: 0.32,
        });
      }
      return { width: W, height: H, body };
    },
  },
  {
    id: 'wm-luxury-frame',
    name: 'Couture Double Frame',
    description: 'High-fashion wide-tracked wordmark enclosed in a double hairline border',
    layout: 'wordmark',
    iconMode: 'none',
    styles: ['luxury', 'elegant', 'minimal'],
    render: (ctx) => {
      const W = 860, H = 320;
      const frame =
        `<rect x="64" y="56" width="732" height="208" fill="none" stroke="${ctx.markFill}" stroke-width="4"/>` +
        `<rect x="76" y="68" width="708" height="184" fill="none" stroke="${ctx.colors.secondary}" stroke-width="1.5"/>`;
      const fSize = ctx.text.fit(ctx.display.toUpperCase(), ctx.font, 70, 620, 0.16, 22);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = ctx.tagline ? 152 + cap * 0.35 : 160 + cap * 0.5;
      let txt = ctx.text.draw(ctx.display.toUpperCase(), W / 2, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.16,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 16, 540, 0.36, 10);
        txt += ctx.text.draw(ctx.tagline.toUpperCase(), W / 2, y + 42, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.primary,
          anchor: 'middle',
          spacing: 0.36,
        });
      }
      return { width: W, height: H, body: frame + txt };
    },
  },
  {
    id: 'wm-bracket-code',
    name: 'Developer Brackets',
    description: 'Clean wordmark flanked by vibrant geometric code brackets',
    layout: 'wordmark',
    iconMode: 'none',
    styles: ['technology', 'modern', 'minimal'],
    render: (ctx) => {
      const W = 860, H = 300;
      const fSize = ctx.text.fit(ctx.display, ctx.font, 76, 560, 0.03, 26);
      const tw = ctx.text.measure(ctx.display, ctx.font, fSize, 0.03);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = 150 + cap * 0.5;
      const lx = W / 2 - tw / 2 - 38;
      const rx = W / 2 + tw / 2 + 38;
      const brackets =
        `<path d="M${r2(lx + 18)} ${r2(150 - cap * 0.72)} H${r2(lx)} V${r2(150 + cap * 0.72)} H${r2(lx + 18)}" fill="none" stroke="${ctx.markFill}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M${r2(rx - 18)} ${r2(150 - cap * 0.72)} H${r2(rx)} V${r2(150 + cap * 0.72)} H${r2(rx - 18)}" fill="none" stroke="${ctx.colors.secondary}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
      const txt = ctx.text.draw(ctx.display, W / 2, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.03,
      });
      return { width: W, height: H, body: brackets + txt };
    },
  },
  {
    id: 'wm-split-pill',
    name: 'Inverted Split Pill',
    description: 'First half in crisp ink, second half reversed inside a vibrant color block',
    layout: 'wordmark',
    iconMode: 'none',
    styles: ['modern', 'gaming', 'technology'],
    render: (ctx) => {
      const W = 860, H = 300;
      const [p1, p2] = splitWords(ctx.display);
      let size = 78;
      while (
        ctx.text.measure(p1, ctx.font, size, 0.02) + ctx.text.measure(p2, ctx.font, size, 0.02) + 80 > 740 &&
        size > 26
      ) {
        size -= 2;
      }
      const w1 = ctx.text.measure(p1, ctx.font, size, 0.02);
      const w2 = ctx.text.measure(p2, ctx.font, size, 0.02);
      const pad = 26;
      const total = w1 + 18 + w2 + pad * 2;
      const x0 = (W - total) / 2;
      const cap = ctx.text.capHeight(ctx.font) * size;
      const boxH = cap + 40;
      const y = 150 + cap * 0.5;
      const body =
        ctx.text.draw(p1, x0, y, { font: ctx.font, size, fill: ctx.colors.ink, spacing: 0.02 }) +
        `<rect x="${r2(x0 + w1 + 18)}" y="${r2(150 - boxH / 2)}" width="${r2(w2 + pad * 2)}" height="${r2(boxH)}" rx="18" fill="${ctx.markFill}"/>` +
        ctx.text.draw(p2, x0 + w1 + 18 + pad, y, {
          font: ctx.font,
          size,
          fill: ctx.colors.onPrimary,
          spacing: 0.02,
        });
      return { width: W, height: H, body };
    },
  },
  {
    id: 'wm-overline-accent',
    name: 'Architectural Overline',
    description: 'Precision dual-color bar spanning above a wide-set wordmark',
    layout: 'wordmark',
    iconMode: 'none',
    styles: ['minimal', 'geometric', 'modern'],
    render: (ctx) => {
      const W = 840, H = 300;
      const fSize = ctx.text.fit(ctx.display.toUpperCase(), ctx.font, 76, 700, 0.12, 24);
      const tw = ctx.text.measure(ctx.display.toUpperCase(), ctx.font, fSize, 0.12);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = 162 + cap * 0.5;
      const barY = y - cap - 24;
      const x0 = (W - tw) / 2;
      const bars =
        `<rect x="${r2(x0)}" y="${r2(barY)}" width="${r2(tw * 0.68)}" height="7" rx="3.5" fill="${ctx.markFill}"/>` +
        `<rect x="${r2(x0 + tw * 0.72)}" y="${r2(barY)}" width="${r2(tw * 0.28)}" height="7" rx="3.5" fill="${ctx.colors.secondary}"/>`;
      let txt = ctx.text.draw(ctx.display.toUpperCase(), W / 2, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.12,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline, ctx.font2, 20, 640, 0.18, 11);
        txt += ctx.text.draw(ctx.tagline, W / 2, y + 40, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          anchor: 'middle',
          spacing: 0.18,
        });
      }
      return { width: W, height: H, body: bars + txt };
    },
  },
  {
    id: 'wm-elegant-flourish',
    name: 'Signature Flourish',
    description: 'Graceful calligraphic swoosh curve underlining the wordmark',
    layout: 'wordmark',
    iconMode: 'none',
    styles: ['elegant', 'luxury', 'vintage'],
    render: (ctx) => {
      const W = 840, H = 320;
      const fSize = ctx.text.fit(ctx.name, ctx.font, 88, 680, 0.03, 28);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = 152 + cap * 0.4;
      const txt = ctx.text.draw(ctx.name, W / 2, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.03,
      });
      const swoosh =
        `<path d="M200 ${r2(y + 24)} Q420 ${r2(y + 56)} 640 ${r2(y + 16)}" fill="none" stroke="${ctx.markFill}" stroke-width="5" stroke-linecap="round"/>` +
        `<circle cx="420" cy="${r2(y + 42)}" r="5" fill="${ctx.colors.secondary}"/>`;
      return { width: W, height: H, body: txt + swoosh };
    },
  },
  {
    id: 'wm-bold-shadow',
    name: 'Layered Offset Display',
    description: 'High-impact display wordmark with crisp chromatic offset echo',
    layout: 'wordmark',
    iconMode: 'none',
    styles: ['gaming', 'modern', 'abstract'],
    render: (ctx) => {
      const W = 840, H = 300;
      const str = ctx.display.toUpperCase();
      const fSize = ctx.text.fit(str, ctx.font, 92, 700, 0.04, 28);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = 150 + cap * 0.5;
      const shadow = ctx.text.draw(str, W / 2 + 6, y + 6, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.secondary,
        anchor: 'middle',
        spacing: 0.04,
        attrs: 'opacity="0.55"',
      });
      const main = ctx.text.draw(str, W / 2, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.markFill,
        anchor: 'middle',
        spacing: 0.04,
      });
      return { width: W, height: H, body: shadow + main };
    },
  },

  // ───────────────────────────── 32–37: LETTERMARKS & MONOGRAMS ─────────────────────────────
  {
    id: 'lm-circle-monogram',
    name: 'Classic Ring Monogram',
    description: 'Sculpted brand initials centered inside a luxury ring above the name',
    layout: 'lettermark',
    iconMode: 'monogram',
    styles: ['luxury', 'minimal', 'elegant'],
    render: (ctx) => {
      const W = 640, H = 640;
      const ring =
        `<circle cx="320" cy="204" r="110" fill="none" stroke="${ctx.markFill}" stroke-width="8"/>` +
        `<circle cx="320" cy="204" r="96" fill="none" stroke="${ctx.colors.secondary}" stroke-width="2"/>`;
      const mono = drawMonogramText(ctx, 320, 204, 150, ctx.markFill);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 60, 520, 0.12, 22);
      let txt = ctx.text.draw(ctx.display, 320, 418, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.12,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 17, 460, 0.3, 10);
        txt += ctx.text.draw(ctx.tagline.toUpperCase(), 320, 462, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          anchor: 'middle',
          spacing: 0.3,
        });
      }
      return { width: W, height: H, body: ring + mono + txt };
    },
  },
  {
    id: 'lm-square-tile',
    name: 'Monogram Tile Lockup',
    description: 'Bold square monogram block beside the full brand title',
    layout: 'lettermark',
    iconMode: 'monogram',
    styles: ['modern', 'minimal', 'geometric'],
    render: (ctx) => {
      const W = 840, H = 300;
      const box =
        `<rect x="60" y="76" width="148" height="148" rx="24" fill="${ctx.markFill}"/>` +
        `<rect x="196" y="76" width="12" height="148" rx="6" fill="${ctx.colors.secondary}"/>`;
      const mono = drawMonogramText(ctx, 130, 150, 120, ctx.colors.onPrimary);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 70, 520, 0.03, 24);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = ctx.tagline ? 148 + cap * 0.26 : 150 + cap * 0.5;
      let txt = ctx.text.draw(ctx.display, 242, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        spacing: 0.03,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 18, 500, 0.22, 11);
        txt += ctx.text.draw(ctx.tagline.toUpperCase(), 244, y + 38, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          spacing: 0.22,
        });
      }
      return { width: W, height: H, body: box + mono + txt };
    },
  },
  {
    id: 'lm-hex-cube',
    name: 'Hexagon Monogram',
    description: 'Geometric hexagon monogram paired with contemporary typography',
    layout: 'lettermark',
    iconMode: 'monogram',
    styles: ['technology', 'geometric', 'modern'],
    render: (ctx) => {
      const W = 640, H = 640;
      const hex =
        `<polygon points="${polygon(320, 202, 116, 6)}" fill="${ctx.markFill}"/>` +
        `<polygon points="${polygon(320, 202, 98, 6)}" fill="none" stroke="${ctx.colors.onPrimary}" stroke-width="3" opacity="0.5"/>`;
      const mono = drawMonogramText(ctx, 320, 202, 140, ctx.colors.onPrimary);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 66, 520, 0.06, 22);
      let txt = ctx.text.draw(ctx.display, 320, 418, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.06,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 18, 460, 0.26, 11);
        txt += ctx.text.draw(ctx.tagline.toUpperCase(), 320, 462, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.primary,
          anchor: 'middle',
          spacing: 0.26,
        });
      }
      return { width: W, height: H, body: hex + mono + txt };
    },
  },
  {
    id: 'lm-diamond-crest',
    name: 'Royal Lozenge Monogram',
    description: 'Rotated diamond crest housing initials with gold-style corner accents',
    layout: 'lettermark',
    iconMode: 'monogram',
    styles: ['luxury', 'vintage', 'elegant'],
    render: (ctx) => {
      const W = 640, H = 640;
      const crest =
        `<rect x="230" y="106" width="180" height="180" rx="14" transform="rotate(45 320 196)" fill="none" stroke="${ctx.markFill}" stroke-width="8"/>` +
        `<rect x="244" y="120" width="152" height="152" rx="10" transform="rotate(45 320 196)" fill="none" stroke="${ctx.colors.secondary}" stroke-width="2.5"/>`;
      const mono = drawMonogramText(ctx, 320, 196, 138, ctx.colors.ink);
      const fSize = ctx.text.fit(ctx.display.toUpperCase(), ctx.font, 58, 520, 0.14, 20);
      let txt = ctx.text.draw(ctx.display.toUpperCase(), 320, 424, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.14,
      });
      const sub = (ctx.tagline || `EST. ${ctx.year}`).toUpperCase();
      const ts = ctx.text.fit(sub, ctx.font2, 17, 440, 0.32, 10);
      txt += ctx.text.draw(sub, 320, 468, {
        font: ctx.font2,
        size: ts,
        fill: ctx.colors.secondary,
        anchor: 'middle',
        spacing: 0.32,
      });
      return { width: W, height: H, body: crest + mono + txt };
    },
  },
  {
    id: 'lm-overlap-duotone',
    name: 'Duotone Overlap Initials',
    description: 'Two overlapping translucent circles framing the brand monogram',
    layout: 'lettermark',
    iconMode: 'monogram',
    styles: ['abstract', 'modern', 'elegant'],
    render: (ctx) => {
      const W = 840, H = 300;
      const circles =
        `<circle cx="118" cy="150" r="68" fill="${ctx.markFill}" opacity="0.88"/>` +
        `<circle cx="168" cy="150" r="68" fill="${ctx.colors.secondary}" opacity="0.78"/>`;
      const mono = drawMonogramText(ctx, 143, 150, 108, '#ffffff');
      const fSize = ctx.text.fit(ctx.display, ctx.font, 70, 500, 0.03, 24);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = ctx.tagline ? 148 + cap * 0.26 : 150 + cap * 0.5;
      let txt = ctx.text.draw(ctx.display, 266, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        spacing: 0.03,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline, ctx.font2, 20, 480, 0.12, 11);
        txt += ctx.text.draw(ctx.tagline, 268, y + 38, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          spacing: 0.12,
        });
      }
      return { width: W, height: H, body: circles + mono + txt };
    },
  },
  {
    id: 'lm-shield-initial',
    name: 'Crest Initial Shield',
    description: 'Heraldic monogram shield beside authoritative brand lettering',
    layout: 'lettermark',
    iconMode: 'monogram',
    styles: ['luxury', 'gaming', 'vintage'],
    render: (ctx) => {
      const W = 840, H = 300;
      const sh = `<path d="M134 66 L206 94 V162 C206 206 176 236 134 252 C92 236 62 206 62 162 V94 Z" fill="${ctx.markFill}"/>`;
      const mono = drawMonogramText(ctx, 134, 152, 106, ctx.colors.onPrimary);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 70, 520, 0.05, 24);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = ctx.tagline ? 148 + cap * 0.26 : 150 + cap * 0.5;
      let txt = ctx.text.draw(ctx.display, 244, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        spacing: 0.05,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 18, 500, 0.24, 11);
        txt += ctx.text.draw(ctx.tagline.toUpperCase(), 246, y + 38, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          spacing: 0.24,
        });
      }
      return { width: W, height: H, body: sh + mono + txt };
    },
  },

  // ───────────────────────────── 38–42: MASCOT & DYNAMIC SHOWCASE ─────────────────────────────
  {
    id: 'ms-mascot-hero',
    name: 'Mascot Hero Crest',
    description: 'Expressive mascot character popping over a bold rounded title plate',
    layout: 'mascot',
    iconMode: 'icon',
    styles: ['mascot', 'gaming', 'modern'],
    prefers: ['mascot'],
    render: (ctx) => {
      const W = 640, H = 640;
      const bg =
        `<circle cx="320" cy="236" r="154" fill="${ctx.colors.secondary}" opacity="0.22"/>` +
        `<circle cx="320" cy="236" r="132" fill="${ctx.markFill}" opacity="0.16"/>`;
      const mascot = drawIcon(ctx, 206, 110, 228, {
        p: ctx.colors.primary,
        s: ctx.colors.secondary,
      });
      const fSize = ctx.text.fit(ctx.display, ctx.font, 64, 450, 0.03, 22);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const tw = Math.max(320, ctx.text.measure(ctx.display, ctx.font, fSize, 0.03) + 84);
      const plate =
        `<rect x="${r2(320 - tw / 2)}" y="352" width="${r2(tw)}" height="102" rx="30" fill="${ctx.markFill}" stroke="#ffffff" stroke-width="6"/>` +
        ctx.text.draw(ctx.display, 320, 403 + cap * 0.5, {
          font: ctx.font,
          size: fSize,
          fill: ctx.colors.onPrimary,
          anchor: 'middle',
          spacing: 0.03,
        });
      const sub = ctx.tagline
        ? ctx.text.draw(ctx.tagline.toUpperCase(), 320, 496, {
            font: ctx.font2,
            size: ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 19, 440, 0.22, 11),
            fill: ctx.colors.ink,
            anchor: 'middle',
            spacing: 0.22,
          })
        : '';
      return { width: W, height: H, body: bg + mascot + plate + sub };
    },
  },
  {
    id: 'ms-mascot-sidekick',
    name: 'Friendly Mascot Lockup',
    description: 'Character avatar badge alongside playful rounded brand typography',
    layout: 'mascot',
    iconMode: 'icon',
    styles: ['mascot', 'modern'],
    prefers: ['mascot'],
    render: (ctx) => {
      const W = 860, H = 320;
      const ring =
        `<circle cx="144" cy="160" r="90" fill="${ctx.colors.secondary}" opacity="0.2"/>` +
        `<circle cx="144" cy="160" r="78" fill="none" stroke="${ctx.markFill}" stroke-width="6"/>`;
      const mascot = drawIcon(ctx, 80, 96, 128, {
        p: ctx.colors.primary,
        s: ctx.colors.secondary,
      });
      const fSize = ctx.text.fit(ctx.display, ctx.font, 76, 530, 0.02, 26);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = ctx.tagline ? 156 + cap * 0.28 : 160 + cap * 0.5;
      let txt = ctx.text.draw(ctx.display, 262, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        spacing: 0.02,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline, ctx.font2, 22, 510, 0.08, 12);
        txt += ctx.text.draw(ctx.tagline, 264, y + 40, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.primary,
          spacing: 0.08,
        });
      }
      return { width: W, height: H, body: ring + mascot + txt };
    },
  },
  {
    id: 'ms-esports-slash',
    name: 'Slash Arena Crest',
    description: 'Dynamic diagonal energy slash behind character and bold title',
    layout: 'mascot',
    iconMode: 'icon',
    styles: ['gaming', 'mascot', 'modern'],
    prefers: ['mascot', 'symbol'],
    render: (ctx) => {
      const W = 640, H = 640;
      const slash =
        `<polygon points="116,324 512,112 534,228 138,440" fill="${ctx.colors.secondary}" opacity="0.88"/>` +
        `<polygon points="140,280 488,92 504,174 156,362" fill="${ctx.markFill}"/>`;
      const icon = drawIcon(ctx, 212, 118, 216, {
        p: ctx.colors.ink,
        s: '#ffffff',
        a: ctx.colors.secondary,
        on: '#ffffff',
      });
      const str = ctx.display.toUpperCase();
      const fSize = ctx.text.fit(str, ctx.font, 72, 520, 0.05, 24);
      const txtShadow = ctx.text.draw(str, 325, 453, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.secondary,
        anchor: 'middle',
        spacing: 0.05,
      });
      const txt = ctx.text.draw(str, 320, 448, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.05,
      });
      return { width: W, height: H, body: slash + icon + txtShadow + txt };
    },
  },
  {
    id: 'ab-golden-spiral',
    name: 'Prism Triangle Lockup',
    description: 'Layered geometric prism framing the icon above balanced lettering',
    layout: 'stacked',
    iconMode: 'icon',
    styles: ['geometric', 'abstract', 'technology'],
    prefers: ['geometric', 'abstract'],
    render: (ctx) => {
      const W = 640, H = 640;
      const tris =
        `<polygon points="320,82 456,306 184,306" fill="none" stroke="${ctx.markFill}" stroke-width="8" stroke-linejoin="round"/>` +
        `<polygon points="320,324 440,126 200,126" fill="none" stroke="${ctx.colors.secondary}" stroke-width="4" stroke-linejoin="round" opacity="0.75"/>`;
      const icon = drawIcon(ctx, 266, 152, 108);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 68, 540, 0.06, 22);
      let txt = ctx.text.draw(ctx.display, 320, 418, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        anchor: 'middle',
        spacing: 0.06,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline.toUpperCase(), ctx.font2, 18, 460, 0.26, 11);
        txt += ctx.text.draw(ctx.tagline.toUpperCase(), 320, 462, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          anchor: 'middle',
          spacing: 0.26,
        });
      }
      return { width: W, height: H, body: tris + icon + txt };
    },
  },
  {
    id: 'ab-fluid-capsule',
    name: 'Gradient Orbit Portal',
    description: 'Tilted orbital rings and glowing dot framing a modern brand mark',
    layout: 'horizontal',
    iconMode: 'icon',
    styles: ['abstract', 'technology', 'modern'],
    prefers: ['abstract', 'symbol'],
    render: (ctx) => {
      const W = 860, H = 300;
      const orbit =
        `<ellipse cx="140" cy="150" rx="84" ry="42" transform="rotate(-28 140 150)" fill="none" stroke="${ctx.colors.secondary}" stroke-width="5"/>` +
        `<ellipse cx="140" cy="150" rx="84" ry="42" transform="rotate(32 140 150)" fill="none" stroke="${ctx.markFill}" stroke-width="5" opacity="0.8"/>` +
        `<circle cx="212" cy="112" r="7" fill="${ctx.colors.secondary}"/>`;
      const icon = drawIcon(ctx, 94, 104, 92);
      const fSize = ctx.text.fit(ctx.display, ctx.font, 72, 520, 0.02, 24);
      const cap = ctx.text.capHeight(ctx.font) * fSize;
      const y = ctx.tagline ? 148 + cap * 0.26 : 150 + cap * 0.5;
      let txt = ctx.text.draw(ctx.display, 256, y, {
        font: ctx.font,
        size: fSize,
        fill: ctx.colors.ink,
        spacing: 0.02,
      });
      if (ctx.tagline) {
        const ts = ctx.text.fit(ctx.tagline, ctx.font2, 20, 500, 0.1, 11);
        txt += ctx.text.draw(ctx.tagline, 258, y + 38, {
          font: ctx.font2,
          size: ts,
          fill: ctx.colors.secondary,
          spacing: 0.1,
        });
      }
      return { width: W, height: H, body: orbit + icon + txt };
    },
  },
];

export const TEMPLATES_BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));
