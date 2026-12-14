/**
 * Original vector icon library. Every icon is drawn inside a 100×100 box and
 * receives its colors at render time, so it adapts to any palette / gradient.
 */
import type { IndustryId } from './options';
import type { IconColors, IconDef, RenderContext } from './types';
type IndustryIdLike = IndustryId;
import { arcPath, polygon, r2, star } from './utils';

const st = (d: string, color: string, w: number, extra = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra ? ' ' + extra : ''}/>`;
const fl = (d: string, color: string, extra = '') => `<path d="${d}" fill="${color}"${extra ? ' ' + extra : ''}/>`;
const circ = (cx: number, cy: number, r: number, color: string, extra = '') =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"${extra ? ' ' + extra : ''}/>`;
const ring = (cx: number, cy: number, r: number, color: string, w: number) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
const rect = (x: number, y: number, w: number, h: number, rx: number, color: string, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${color}"${extra ? ' ' + extra : ''}/>`;
const poly = (pts: string, color: string, extra = '') => `<polygon points="${pts}" fill="${color}"${extra ? ' ' + extra : ''}/>`;

function gearPath(cx: number, cy: number, ro: number, ri: number, teeth: number) {
  const pts: string[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    const a1 = a - step * 0.22;
    const a2 = a + step * 0.22;
    const a3 = a + step * 0.32;
    const a4 = a + step * 0.68;
    pts.push(`${r2(cx + ro * Math.cos(a1))},${r2(cy + ro * Math.sin(a1))}`);
    pts.push(`${r2(cx + ro * Math.cos(a2))},${r2(cy + ro * Math.sin(a2))}`);
    pts.push(`${r2(cx + ri * Math.cos(a3))},${r2(cy + ri * Math.sin(a3))}`);
    pts.push(`${r2(cx + ri * Math.cos(a4))},${r2(cy + ri * Math.sin(a4))}`);
  }
  return pts.join(' ');
}

// ───────────────────────────── Industry symbols ─────────────────────────────
const symbols: IconDef[] = [
  {
    id: 'chip',
    name: 'Microchip',
    kind: 'symbol',
    draw: (c) => {
      let pins = '';
      for (let i = 0; i < 3; i++) {
        const o = 31 + i * 16;
        pins += rect(o, 10, 6, 13, 3, c.s) + rect(o, 77, 6, 13, 3, c.s) + rect(10, o, 13, 6, 3, c.s) + rect(77, o, 13, 6, 3, c.s);
      }
      return pins + rect(22, 22, 56, 56, 12, c.p) + rect(37, 37, 26, 26, 5, c.on);
    },
  },
  {
    id: 'code',
    name: 'Code brackets',
    kind: 'symbol',
    draw: (c) => st('M34 26 L12 50 L34 74', c.p, 10) + st('M66 26 L88 50 L66 74', c.p, 10) + st('M58 18 L42 82', c.s, 9),
  },
  {
    id: 'network',
    name: 'Network nodes',
    kind: 'symbol',
    draw: (c) =>
      st('M50 20 L20 76 L80 76 Z M50 20 L50 54 M20 76 L50 54 L80 76', c.s, 5) +
      circ(50, 20, 13, c.p) +
      circ(20, 76, 13, c.p) +
      circ(80, 76, 13, c.p) +
      circ(50, 54, 8, c.s),
  },
  {
    id: 'rocket',
    name: 'Rocket',
    kind: 'symbol',
    draw: (c) =>
      fl('M30 52 L14 74 L32 70 Z M70 52 L86 74 L68 70 Z', c.s) +
      fl('M41 70 L50 94 L59 70 Z', c.s) +
      fl('M50 6 C67 21 73 42 69 70 L31 70 C27 42 33 21 50 6 Z', c.p) +
      circ(50, 38, 9, c.on),
  },
  {
    id: 'chart',
    name: 'Growth chart',
    kind: 'symbol',
    draw: (c) =>
      rect(12, 60, 18, 30, 4, c.s) +
      rect(41, 44, 18, 46, 4, c.p) +
      rect(70, 26, 18, 64, 4, c.p) +
      st('M12 44 L36 26 L54 34 L84 10', c.s, 6) +
      poly('88,6 88,22 72,8', c.s),
  },
  {
    id: 'shield',
    name: 'Shield',
    kind: 'symbol',
    draw: (c) =>
      fl('M50 6 L86 20 V48 C86 72 70 88 50 96 C30 88 14 72 14 48 V20 Z', c.p) + st('M32 50 L45 63 L70 36', c.on, 9),
  },
  {
    id: 'coins',
    name: 'Coin stack',
    kind: 'symbol',
    draw: (c) => {
      let out = '';
      for (const cy of [80, 62, 44]) {
        out += fl(`M16 ${cy - 10} v10 a34 11 0 0 0 68 0 v-10 z`, c.s);
        out += `<ellipse cx="50" cy="${cy - 10}" rx="34" ry="11" fill="${c.p}"/>`;
      }
      return out + `<ellipse cx="50" cy="34" rx="20" ry="5.5" fill="none" stroke="${c.on}" stroke-width="3"/>`;
    },
  },
  {
    id: 'pillar',
    name: 'Classic pillars',
    kind: 'symbol',
    draw: (c) =>
      poly('8,30 50,8 92,30', c.p) +
      rect(10, 32, 80, 7, 2, c.s) +
      rect(16, 42, 11, 36, 2, c.p) +
      rect(34, 42, 11, 36, 2, c.p) +
      rect(55, 42, 11, 36, 2, c.p) +
      rect(73, 42, 11, 36, 2, c.p) +
      rect(8, 82, 84, 9, 2, c.s),
  },
  {
    id: 'chefhat',
    name: 'Chef hat',
    kind: 'symbol',
    draw: (c) =>
      fl('M28 60 C12 58 10 34 28 32 C30 16 48 10 56 22 C66 10 88 18 82 36 C96 40 92 62 72 60 Z', c.p) +
      rect(28, 64, 44, 22, 5, c.s) +
      st('M40 70 V80 M50 70 V80 M60 70 V80', c.on, 3),
  },
  {
    id: 'plate',
    name: 'Plate & cutlery',
    kind: 'symbol',
    draw: (c) =>
      ring(50, 52, 25, c.p, 7) +
      circ(50, 52, 12, c.p) +
      st('M12 18 V88 M6 18 V36 Q6 42 12 42 Q18 42 18 36 V18', c.s, 5) +
      st('M88 18 C78 26 78 48 88 54 V88', c.s, 5),
  },
  {
    id: 'flame',
    name: 'Flame',
    kind: 'symbol',
    draw: (c) =>
      fl('M50 6 C56 26 78 36 78 60 C78 78 65 94 50 94 C35 94 22 80 22 62 C22 48 30 40 37 31 C39 44 45 48 50 48 C46 34 46 20 50 6 Z', c.p) +
      fl('M50 94 C42 94 36 87 36 77 C36 67 44 62 50 53 C56 62 64 68 64 77 C64 87 58 94 50 94 Z', c.s),
  },
  {
    id: 'cup',
    name: 'Coffee cup',
    kind: 'symbol',
    draw: (c) =>
      st('M36 30 C30 22 42 18 36 8 M52 30 C46 22 58 18 52 8', c.s, 5) +
      st('M72 46 C90 46 90 70 72 70', c.p, 7) +
      fl('M18 38 H74 V60 C74 77 62 88 46 88 C30 88 18 77 18 60 Z', c.p) +
      st('M12 94 H80', c.s, 6),
  },
  {
    id: 'bean',
    name: 'Coffee bean',
    kind: 'symbol',
    draw: (c) =>
      `<g transform="rotate(32 50 50)"><ellipse cx="50" cy="50" rx="29" ry="42" fill="${c.p}"/>${st(
        'M50 12 C38 36 62 62 50 88',
        c.on,
        6,
      )}</g>`,
  },
  {
    id: 'leaf',
    name: 'Leaf',
    kind: 'symbol',
    draw: (c) =>
      fl('M16 84 C16 38 46 14 88 12 C88 56 62 86 16 84 Z', c.p) + st('M20 80 C40 60 56 44 76 26', c.on, 4) + st('M16 84 L8 92', c.s, 6),
  },
  {
    id: 'sprout',
    name: 'Sprout',
    kind: 'symbol',
    draw: (c) =>
      st('M50 92 V50', c.s, 6) +
      fl('M50 58 C30 60 16 46 16 28 C36 28 50 40 50 58 Z', c.p) +
      fl('M50 50 C54 28 68 14 88 14 C88 36 72 52 50 50 Z', c.s),
  },
  {
    id: 'hanger',
    name: 'Hanger',
    kind: 'symbol',
    draw: (c) =>
      st('M50 34 C50 26 59 22 59 14 C59 7 52 4 47 7 C44 9 43 12 43 14', c.p, 6) +
      st('M50 34 L10 68 C6 72 9 78 15 78 H85 C91 78 94 72 90 68 Z', c.p, 6) +
      circ(50, 34, 4, c.s),
  },
  {
    id: 'diamond',
    name: 'Diamond',
    kind: 'symbol',
    draw: (c) =>
      poly('28,16 72,16 92,38 8,38', c.s) +
      poly('8,38 92,38 50,92', c.p) +
      st('M28 16 L38 38 L50 92 L62 38 L72 16 M38 38 L50 16 L62 38', c.on, 2.5, 'opacity="0.8"'),
  },
  {
    id: 'crown',
    name: 'Crown',
    kind: 'symbol',
    draw: (c) =>
      fl('M12 74 L16 30 L35 52 L50 20 L65 52 L84 30 L88 74 Z', c.p) +
      rect(12, 78, 76, 11, 4, c.s) +
      circ(16, 28, 6, c.s) +
      circ(50, 18, 6, c.s) +
      circ(84, 28, 6, c.s),
  },
  {
    id: 'lotus',
    name: 'Lotus',
    kind: 'symbol',
    draw: (c) =>
      fl('M50 80 C30 84 14 76 4 62 C22 56 38 64 50 80 Z M50 80 C70 84 86 76 96 62 C78 56 62 64 50 80 Z', c.p, 'opacity="0.65"') +
      fl('M50 78 C34 74 18 60 16 40 C30 42 44 54 50 78 Z M50 78 C66 74 82 60 84 40 C70 42 56 54 50 78 Z', c.s) +
      fl('M50 16 C63 34 63 60 50 78 C37 60 37 34 50 16 Z', c.p),
  },
  {
    id: 'drop',
    name: 'Drop',
    kind: 'symbol',
    draw: (c) =>
      fl('M50 6 C66 30 80 46 80 63 C80 81 66 94 50 94 C34 94 20 81 20 63 C20 46 34 30 50 6 Z', c.p) +
      st('M35 63 C35 73 41 79 50 81', c.on, 5, 'opacity="0.85"'),
  },
  {
    id: 'medcross',
    name: 'Medical cross',
    kind: 'symbol',
    draw: (c) =>
      fl('M38 10 H62 V38 H90 V62 H62 V90 H38 V62 H10 V38 H38 Z', c.p, 'stroke-linejoin="round"') +
      st('M14 52 H34 L42 36 L54 68 L61 52 H86', c.on, 5),
  },
  {
    id: 'heartpulse',
    name: 'Heart pulse',
    kind: 'symbol',
    draw: (c) =>
      fl('M50 88 C20 68 8 52 8 34 C8 20 19 10 32 10 C40 10 46 14 50 22 C54 14 60 10 68 10 C81 10 92 20 92 34 C92 52 80 68 50 88 Z', c.p) +
      st('M18 46 H36 L43 32 L54 60 L61 46 H82', c.on, 5),
  },
  {
    id: 'book',
    name: 'Open book',
    kind: 'symbol',
    draw: (c) =>
      fl('M50 26 C40 18 24 16 8 18 V78 C24 76 40 78 50 86 Z', c.p) +
      fl('M50 26 C60 18 76 16 92 18 V78 C76 76 60 78 50 86 Z', c.s) +
      st('M18 32 C28 31 36 33 42 37 M18 46 C28 45 36 47 42 51 M58 37 C64 33 72 31 82 32', c.on, 3, 'opacity="0.8"'),
  },
  {
    id: 'gradcap',
    name: 'Graduation cap',
    kind: 'symbol',
    draw: (c) =>
      fl('M24 48 V66 C24 75 37 82 50 82 C63 82 76 75 76 66 V48 L50 60 Z', c.s) +
      poly('50,16 94,37 50,58 6,37', c.p) +
      st('M86 41 V68', c.p, 4) +
      circ(86, 72, 5, c.p),
  },
  {
    id: 'house',
    name: 'House',
    kind: 'symbol',
    draw: (c) =>
      rect(64, 18, 11, 20, 2, c.p) +
      st('M8 50 L50 14 L92 50', c.p, 9) +
      st('M22 46 V86 H78 V46', c.p, 9) +
      rect(42, 58, 16, 28, 3, c.s),
  },
  {
    id: 'skyline',
    name: 'Skyline',
    kind: 'symbol',
    draw: (c) => {
      let w = '';
      for (let r = 0; r < 4; r++) for (let k = 0; k < 2; k++) w += rect(43 + k * 9, 22 + r * 14, 5, 8, 1, c.on);
      return rect(10, 40, 24, 50, 3, c.s) + rect(66, 30, 24, 60, 3, c.s) + rect(37, 12, 26, 78, 3, c.p) + w;
    },
  },
  {
    id: 'helmet',
    name: 'Safety helmet',
    kind: 'symbol',
    draw: (c) => fl('M14 70 C14 42 30 24 50 24 C70 24 86 42 86 70 Z', c.p) + rect(44, 18, 12, 44, 5, c.s) + rect(6, 70, 88, 11, 5, c.s),
  },
  {
    id: 'gear',
    name: 'Gear',
    kind: 'symbol',
    draw: (c) => poly(gearPath(50, 50, 44, 34, 9), c.p) + circ(50, 50, 16, c.on) + circ(50, 50, 8, c.s),
  },
  {
    id: 'bolt',
    name: 'Lightning bolt',
    kind: 'symbol',
    draw: (c) => fl('M60 4 L18 56 H46 L36 96 L82 40 H54 Z', c.p) + fl('M60 4 L46 40 H54 Z', c.s, 'opacity="0.9"'),
  },
  {
    id: 'dumbbell',
    name: 'Dumbbell',
    kind: 'symbol',
    draw: (c) =>
      rect(24, 45, 52, 10, 3, c.s) +
      rect(14, 26, 12, 48, 4, c.p) +
      rect(4, 35, 9, 30, 4, c.p) +
      rect(74, 26, 12, 48, 4, c.p) +
      rect(87, 35, 9, 30, 4, c.p),
  },
  {
    id: 'controller',
    name: 'Game controller',
    kind: 'symbol',
    draw: (c) =>
      fl('M28 28 H72 C86 28 95 43 95 60 C95 74 87 80 79 80 C70 80 66 70 60 66 H40 C34 70 30 80 21 80 C13 80 5 74 5 60 C5 43 14 28 28 28 Z', c.p) +
      rect(20, 45, 18, 6, 2, c.on) +
      rect(26, 39, 6, 18, 2, c.on) +
      circ(67, 46, 4.5, c.s) +
      circ(77, 55, 4.5, c.on),
  },
  {
    id: 'target',
    name: 'Crosshair',
    kind: 'symbol',
    draw: (c) =>
      ring(50, 50, 34, c.p, 7) +
      ring(50, 50, 16, c.s, 6) +
      st('M50 4 V24 M50 76 V96 M4 50 H24 M76 50 H96', c.p, 7) +
      circ(50, 50, 5, c.p),
  },
  {
    id: 'plane',
    name: 'Paper plane',
    kind: 'symbol',
    draw: (c) => fl('M6 46 L94 10 L70 88 L50 62 Z', c.p) + fl('M50 62 L94 10 L40 68 L42 88 Z', c.s),
  },
  {
    id: 'globe',
    name: 'Globe',
    kind: 'symbol',
    draw: (c) =>
      circ(50, 50, 42, c.p) +
      `<ellipse cx="50" cy="50" rx="17" ry="42" fill="none" stroke="${c.on}" stroke-width="4"/>` +
      st('M10 36 H90 M10 64 H90 M50 8 V92', c.on, 4) +
      ring(50, 50, 42, c.s, 4),
  },
  {
    id: 'mountain',
    name: 'Mountain',
    kind: 'symbol',
    draw: (c) =>
      circ(76, 22, 11, c.s) +
      fl('M2 86 L36 28 L54 58 L66 42 L98 86 Z', c.p) +
      fl('M36 28 L46 45 L40 42 L34 48 L27 43 Z', c.on),
  },
  {
    id: 'wheel',
    name: 'Wheel',
    kind: 'symbol',
    draw: (c) => {
      let spokes = '';
      for (let i = 0; i < 5; i++) {
        const a = (i * 72 - 90) * (Math.PI / 180);
        spokes += st(`M50 50 L${r2(50 + 32 * Math.cos(a))} ${r2(50 + 32 * Math.sin(a))}`, c.p, 6);
      }
      return ring(50, 50, 40, c.p, 11) + spokes + circ(50, 50, 11, c.s);
    },
  },
  {
    id: 'gauge',
    name: 'Speedometer',
    kind: 'symbol',
    draw: (c) =>
      st(arcPath(50, 60, 38, 150, 390), c.p, 10) +
      st(arcPath(50, 60, 38, 330, 390), c.s, 10) +
      st('M50 60 L74 36', c.s, 6) +
      circ(50, 60, 8, c.p),
  },
  {
    id: 'note',
    name: 'Music note',
    kind: 'symbol',
    draw: (c) =>
      st('M38 76 V24 M82 66 V14', c.p, 7) +
      fl('M35 21 L85 10 V24 L35 35 Z', c.s) +
      `<ellipse cx="28" cy="76" rx="13" ry="10" fill="${c.p}"/><ellipse cx="72" cy="66" rx="13" ry="10" fill="${c.p}"/>`,
  },
  {
    id: 'play',
    name: 'Play button',
    kind: 'symbol',
    draw: (c) => circ(50, 50, 44, c.p) + ring(50, 50, 34, c.on, 2.5) + fl('M40 30 L72 50 L40 70 Z', c.on),
  },
  {
    id: 'aperture',
    name: 'Aperture',
    kind: 'symbol',
    draw: (c) => {
      let lines = '';
      for (let i = 0; i < 6; i++) {
        const a1 = (i * 60 - 90) * (Math.PI / 180);
        const a2 = (i * 60 - 30) * (Math.PI / 180);
        lines += st(
          `M${r2(50 + 15 * Math.cos(a1))} ${r2(50 + 15 * Math.sin(a1))} L${r2(50 + 41 * Math.cos(a2))} ${r2(50 + 41 * Math.sin(a2))}`,
          c.on,
          3.5,
        );
      }
      return circ(50, 50, 44, c.p) + lines + poly(polygon(50, 50, 15, 6), c.s);
    },
  },
  {
    id: 'camera',
    name: 'Camera',
    kind: 'symbol',
    draw: (c) =>
      fl('M34 28 L41 16 H59 L66 28 Z', c.p) + rect(6, 26, 88, 60, 12, c.p) + circ(50, 56, 20, c.on) + circ(50, 56, 12, c.s) + circ(80, 39, 4, c.on),
  },
  {
    id: 'paw',
    name: 'Paw',
    kind: 'symbol',
    draw: (c) =>
      `<ellipse cx="50" cy="68" rx="23" ry="19" fill="${c.p}"/>` +
      `<ellipse cx="22" cy="42" rx="9" ry="12" transform="rotate(-22 22 42)" fill="${c.s}"/>` +
      `<ellipse cx="39" cy="24" rx="9" ry="12" transform="rotate(-6 39 24)" fill="${c.p}"/>` +
      `<ellipse cx="61" cy="24" rx="9" ry="12" transform="rotate(6 61 24)" fill="${c.p}"/>` +
      `<ellipse cx="78" cy="42" rx="9" ry="12" transform="rotate(22 78 42)" fill="${c.s}"/>`,
  },
  {
    id: 'scales',
    name: 'Scales of justice',
    kind: 'symbol',
    draw: (c) =>
      st('M50 16 V84 M30 88 H70 M14 28 H86', c.p, 6) +
      st('M14 28 L4 58 M14 28 L26 58 M86 28 L74 58 M86 28 L96 58', c.s, 2.5) +
      fl('M2 58 A13 9 0 0 0 28 58 Z M72 58 A13 9 0 0 0 98 58 Z', c.s) +
      circ(50, 14, 6, c.p),
  },
  {
    id: 'bag',
    name: 'Shopping bag',
    kind: 'symbol',
    draw: (c) =>
      st('M36 42 V30 C36 14 64 14 64 30 V42', c.s, 6) + fl('M16 34 H84 L77 92 H23 Z', c.p) + circ(36, 44, 3.5, c.on) + circ(64, 44, 3.5, c.on),
  },
  {
    id: 'tag',
    name: 'Price tag',
    kind: 'symbol',
    draw: (c) => fl('M52 8 H90 V46 L46 90 L10 54 Z', c.p) + circ(74, 24, 7, c.on) + st('M38 56 L54 40', c.s, 6),
  },
  {
    id: 'star',
    name: 'Star',
    kind: 'symbol',
    draw: (c) => poly(star(50, 53, 46, 19, 5), c.p) + poly(star(50, 53, 18, 8, 5), c.s),
  },
  {
    id: 'heart',
    name: 'Heart',
    kind: 'symbol',
    draw: (c) =>
      fl('M50 88 C20 68 8 52 8 34 C8 20 19 10 32 10 C40 10 46 14 50 22 C54 14 60 10 68 10 C81 10 92 20 92 34 C92 52 80 68 50 88 Z', c.p) +
      fl('M26 26 C22 28 20 32 20 36', c.on, 'stroke="' + c.on + '" stroke-width="5" stroke-linecap="round" fill-opacity="0"'),
  },
];

// ───────────────────────────── Abstract marks ─────────────────────────────
const abstracts: IconDef[] = [
  {
    id: 'venn',
    name: 'Venn',
    kind: 'abstract',
    draw: (c) => circ(36, 38, 26, c.p, 'opacity="0.92"') + circ(64, 38, 26, c.s, 'opacity="0.85"') + circ(50, 63, 26, c.a, 'opacity="0.8"'),
  },
  {
    id: 'rosette',
    name: 'Rosette',
    kind: 'abstract',
    draw: (c, ctx) => {
      const n = 6 + Math.floor(ctx.rng() * 3);
      let out = '';
      for (let i = 0; i < n; i++) {
        out += `<ellipse cx="50" cy="28" rx="11" ry="24" fill="${i % 2 ? c.s : c.p}" opacity="0.88" transform="rotate(${r2(
          (360 / n) * i,
        )} 50 50)"/>`;
      }
      return out + circ(50, 50, 8, c.on);
    },
  },
  {
    id: 'swoosh',
    name: 'Swoosh',
    kind: 'abstract',
    draw: (c) =>
      fl('M8 72 C26 22 78 6 94 28 C70 20 40 36 24 76 Z', c.p) + fl('M18 88 C50 76 80 62 96 40 C90 72 60 94 18 88 Z', c.s),
  },
  {
    id: 'orbit',
    name: 'Orbit',
    kind: 'abstract',
    draw: (c) =>
      `<ellipse cx="50" cy="50" rx="44" ry="17" fill="none" stroke="${c.s}" stroke-width="5" transform="rotate(-28 50 50)"/>` +
      circ(50, 50, 19, c.p) +
      circ(86, 30, 7, c.p),
  },
  {
    id: 'infinity',
    name: 'Infinity loop',
    kind: 'abstract',
    draw: (c) =>
      st('M50 50 C38 28 10 28 10 50 C10 72 38 72 50 50 C62 28 90 28 90 50 C90 72 62 72 50 50 Z', c.p, 10) + circ(50, 50, 6, c.s),
  },
  {
    id: 'waves',
    name: 'Waves',
    kind: 'abstract',
    draw: (c) =>
      [28, 50, 72]
        .map((y, i) => st(`M8 ${y} C22 ${y - 14} 36 ${y - 14} 50 ${y} S78 ${y + 14} 92 ${y}`, [c.p, c.s, c.p][i], 8))
        .join(''),
  },
  {
    id: 'blob',
    name: 'Organic blob',
    kind: 'abstract',
    draw: (c) =>
      fl('M52 8 C74 8 92 24 90 46 C88 66 78 72 76 84 C72 96 48 96 34 88 C18 80 8 64 10 46 C12 26 30 8 52 8 Z', c.p) +
      circ(64, 36, 13, c.s) +
      circ(38, 62, 7, c.on, 'opacity="0.9"'),
  },
  {
    id: 'spiral',
    name: 'Spiral arcs',
    kind: 'abstract',
    draw: (c) => st(arcPath(50, 50, 40, -60, 200), c.p, 8) + st(arcPath(50, 50, 27, 120, 380), c.s, 8) + st(arcPath(50, 50, 14, -20, 240), c.p, 8),
  },
  {
    id: 'pinwheel',
    name: 'Pinwheel',
    kind: 'abstract',
    draw: (c) =>
      [0, 90, 180, 270].map((r, i) => poly('50,50 50,6 84,28', i % 2 ? c.s : c.p, `transform="rotate(${r} 50 50)"`)).join(''),
  },
  {
    id: 'crescent',
    name: 'Crescent',
    kind: 'abstract',
    draw: (c) => fl('M58 8 A42 42 0 1 0 92 68 A33 33 0 1 1 58 8 Z', c.p) + circ(74, 30, 9, c.s),
  },
];

// ───────────────────────────── Geometric marks ─────────────────────────────
const geometrics: IconDef[] = [
  {
    id: 'hexnest',
    name: 'Nested hexagons',
    kind: 'geometric',
    draw: (c) =>
      poly(polygon(50, 50, 46, 6), c.p) +
      `<polygon points="${polygon(50, 50, 29, 6)}" fill="none" stroke="${c.on}" stroke-width="5"/>` +
      poly(polygon(50, 50, 12, 6), c.s),
  },
  {
    id: 'cube',
    name: 'Isometric cube',
    kind: 'geometric',
    draw: (c) => poly('50,8 88,29 50,50 12,29', c.s) + poly('12,29 50,50 50,94 12,73', c.p) + poly('50,50 88,29 88,73 50,94', c.a),
  },
  {
    id: 'trisplit',
    name: 'Split triangle',
    kind: 'geometric',
    draw: (c) => poly('50,6 96,88 4,88', c.p) + poly('50,88 27,47 73,47', c.s),
  },
  {
    id: 'squares',
    name: 'Rotated squares',
    kind: 'geometric',
    draw: (c) =>
      `<rect x="20" y="20" width="60" height="60" rx="4" fill="none" stroke="${c.p}" stroke-width="7" transform="rotate(45 50 50)"/>` +
      rect(33, 33, 34, 34, 3, c.s),
  },
  {
    id: 'dotgrid',
    name: 'Dot grid',
    kind: 'geometric',
    draw: (c) => {
      let out = '';
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          const center = i === 1 && j === 1;
          out += circ(20 + i * 30, 20 + j * 30, center ? 13 : 9, (i + j) % 2 ? c.s : c.p);
        }
      return out;
    },
  },
  {
    id: 'chevrons',
    name: 'Chevrons',
    kind: 'geometric',
    draw: (c) => [36, 60, 84].map((y, i) => st(`M14 ${y} L50 ${y - 26} L86 ${y}`, i === 1 ? c.s : c.p, 9)).join(''),
  },
  {
    id: 'octastar',
    name: 'Eight-point star',
    kind: 'geometric',
    draw: (c) => poly(star(50, 50, 47, 30, 8, -90), c.p) + circ(50, 50, 18, c.on) + circ(50, 50, 9, c.s),
  },
  {
    id: 'quadrants',
    name: 'Quadrants',
    kind: 'geometric',
    draw: (c) =>
      fl('M47 47 L47 6 A41 41 0 0 0 6 47 Z', c.p) +
      fl('M53 47 L94 47 A41 41 0 0 0 53 6 Z', c.s) +
      fl('M53 53 L53 94 A41 41 0 0 0 94 53 Z', c.p) +
      fl('M47 53 L6 53 A41 41 0 0 0 47 94 Z', c.a),
  },
  {
    id: 'targetrings',
    name: 'Concentric rings',
    kind: 'geometric',
    draw: (c) => ring(50, 50, 43, c.p, 7) + ring(50, 50, 29, c.s, 7) + circ(50, 50, 13, c.p),
  },
  {
    id: 'diamondgrid',
    name: 'Diamond tiles',
    kind: 'geometric',
    draw: (c) =>
      poly('50,4 72,26 50,48 28,26', c.p) +
      poly('26,28 48,50 26,72 4,50', c.s) +
      poly('74,28 96,50 74,72 52,50', c.s) +
      poly('50,52 72,74 50,96 28,74', c.p),
  },
];

// ───────────────────────────── Mascots ─────────────────────────────
const mascots: IconDef[] = [
  {
    id: 'fox',
    name: 'Fox',
    kind: 'mascot',
    draw: (c) =>
      fl('M50 90 L17 56 L13 10 L39 30 H61 L87 10 L83 56 Z', c.p) +
      fl('M20 20 L34 32 L23 40 Z M80 20 L66 32 L77 40 Z', c.s) +
      fl('M50 90 L23 60 L40 57 L50 66 L60 57 L77 60 Z', '#ffffff') +
      circ(38, 47, 4.5, c.d) +
      circ(62, 47, 4.5, c.d) +
      circ(50, 82, 4.5, c.d),
  },
  {
    id: 'owl',
    name: 'Owl',
    kind: 'mascot',
    draw: (c) =>
      poly('14,30 26,6 40,24', c.p) +
      poly('86,30 74,6 60,24', c.p) +
      `<ellipse cx="50" cy="56" rx="36" ry="40" fill="${c.p}"/>` +
      `<ellipse cx="50" cy="80" rx="19" ry="13" fill="${c.s}" opacity="0.6"/>` +
      circ(35, 44, 14, '#ffffff') +
      circ(65, 44, 14, '#ffffff') +
      circ(37, 45, 6.5, c.d) +
      circ(63, 45, 6.5, c.d) +
      poly('45,58 55,58 50,69', c.s),
  },
  {
    id: 'bear',
    name: 'Bear',
    kind: 'mascot',
    draw: (c) =>
      circ(22, 24, 13, c.p) +
      circ(78, 24, 13, c.p) +
      circ(22, 24, 6.5, c.s) +
      circ(78, 24, 6.5, c.s) +
      circ(50, 55, 39, c.p) +
      `<ellipse cx="50" cy="68" rx="17" ry="13" fill="#ffffff"/>` +
      `<ellipse cx="50" cy="61" rx="6.5" ry="4.5" fill="${c.d}"/>` +
      circ(36, 46, 4.5, c.d) +
      circ(64, 46, 4.5, c.d),
  },
  {
    id: 'cat',
    name: 'Cat',
    kind: 'mascot',
    draw: (c) =>
      fl('M14 32 L20 6 L40 22 H60 L80 6 L86 32 C93 46 93 62 86 74 C78 90 22 90 14 74 C7 62 7 46 14 32 Z', c.p) +
      `<ellipse cx="36" cy="51" rx="7" ry="9" fill="#ffffff"/><ellipse cx="64" cy="51" rx="7" ry="9" fill="#ffffff"/>` +
      `<ellipse cx="36" cy="52" rx="2.8" ry="6.5" fill="${c.d}"/><ellipse cx="64" cy="52" rx="2.8" ry="6.5" fill="${c.d}"/>` +
      poly('45,64 55,64 50,70', c.s) +
      st('M8 64 L30 67 M8 74 L30 71 M92 64 L70 67 M92 74 L70 71', '#ffffff', 2),
  },
  {
    id: 'robot',
    name: 'Robot',
    kind: 'mascot',
    draw: (c) =>
      st('M50 8 V20', c.s, 4) +
      circ(50, 7, 5.5, c.s) +
      rect(6, 40, 10, 20, 3, c.s) +
      rect(84, 40, 10, 20, 3, c.s) +
      rect(15, 19, 70, 60, 15, c.p) +
      rect(25, 33, 50, 24, 12, c.d) +
      circ(39, 45, 5.5, c.s) +
      circ(61, 45, 5.5, c.s) +
      rect(39, 63, 22, 6, 3, '#ffffff') +
      rect(32, 82, 36, 10, 4, c.s),
  },
  {
    id: 'ninja',
    name: 'Ninja',
    kind: 'mascot',
    draw: (c) =>
      fl('M82 40 L98 30 L94 46 Z M82 48 L98 56 L88 60 Z', c.s) +
      circ(50, 52, 40, c.p) +
      rect(12, 38, 76, 24, 8, c.d) +
      fl('M26 46 L44 50 L42 55 L28 53 Z M74 46 L56 50 L58 55 L72 53 Z', '#ffffff'),
  },
];

// ───────────────────────────── Monogram ─────────────────────────────
export const MONOGRAM_ICON: IconDef = {
  id: 'monogram',
  name: 'Monogram',
  kind: 'monogram',
  draw: (c, ctx: RenderContext) => {
    const letters = ctx.initials;
    const cap = ctx.text.capHeight(ctx.font);
    let size = 82 / Math.max(cap, 0.5);
    size = Math.min(size, 120);
    size = ctx.text.fit(letters, ctx.font, size, 86, letters.length > 1 ? -0.02 : 0);
    const h = cap * size;
    return ctx.text.draw(letters, 50, 50 + h / 2, { font: ctx.font, size, fill: c.p, anchor: 'middle', spacing: letters.length > 1 ? -0.02 : 0 });
  },
};

export const ALL_ICONS: IconDef[] = [...symbols, ...abstracts, ...geometrics, ...mascots, MONOGRAM_ICON];
export const ICONS_BY_ID = new Map(ALL_ICONS.map((i) => [i.id, i]));
export const ABSTRACT_ICONS = abstracts;
export const GEOMETRIC_ICONS = geometrics;
export const MASCOT_ICONS = mascots;

export const INDUSTRY_ICONS: Record<IndustryIdLike, string[]> = {
  technology: ['chip', 'code', 'network', 'rocket'],
  finance: ['chart', 'shield', 'coins', 'pillar'],
  food: ['chefhat', 'plate', 'flame', 'leaf'],
  coffee: ['cup', 'bean', 'leaf'],
  fashion: ['hanger', 'diamond', 'crown', 'tag'],
  beauty: ['lotus', 'drop', 'leaf', 'diamond'],
  health: ['medcross', 'heartpulse', 'leaf', 'drop'],
  education: ['book', 'gradcap', 'rocket', 'star'],
  realestate: ['house', 'skyline', 'pillar'],
  construction: ['helmet', 'gear', 'skyline'],
  sports: ['bolt', 'dumbbell', 'flame', 'target'],
  gaming: ['controller', 'target', 'bolt', 'flame'],
  travel: ['plane', 'globe', 'mountain'],
  automotive: ['wheel', 'gauge', 'gear', 'bolt'],
  music: ['note', 'play', 'flame'],
  photography: ['aperture', 'camera', 'play'],
  nature: ['leaf', 'sprout', 'mountain'],
  pets: ['paw', 'heart', 'bone'].filter((x) => x !== 'bone'),
  legal: ['scales', 'pillar', 'shield'],
  retail: ['bag', 'tag', 'star'],
  other: ['star', 'heart', 'flame', 'mountain'],
};

export const STYLE_ICONS: Record<string, string[]> = {
  luxury: ['crown', 'diamond'],
  elegant: ['lotus', 'leaf', 'diamond'],
  gaming: ['controller', 'target', 'bolt'],
  technology: ['chip', 'network', 'code'],
  mascot: ['fox', 'owl', 'bear', 'cat', 'robot', 'ninja'],
};

export const INDUSTRY_MASCOTS: Partial<Record<IndustryIdLike, string[]>> = {
  technology: ['robot', 'owl'],
  gaming: ['ninja', 'fox', 'robot'],
  education: ['owl', 'bear'],
  pets: ['cat', 'bear', 'fox'],
  sports: ['ninja', 'bear', 'fox'],
  food: ['bear', 'cat'],
  coffee: ['bear', 'owl'],
};

export type { IconColors };
