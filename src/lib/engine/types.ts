import type { IconPreferenceId, IndustryId, PaletteId, StyleId, TypographyId } from './options';

export interface LogoInput {
  brandName: string;
  description?: string;
  industry: IndustryId;
  style: StyleId;
  palette: PaletteId;
  primaryColor: string;
  secondaryColor: string;
  iconPreference: IconPreferenceId;
  typography: TypographyId;
}

export type TextMode = 'path' | 'text';

export type FontKey =
  | 'montserrat'
  | 'poppins'
  | 'raleway'
  | 'playfair'
  | 'cormorant'
  | 'orbitron'
  | 'bebas'
  | 'nunito'
  | 'abril'
  | 'russo'
  | 'greatvibes';

export interface FontChoice {
  key: FontKey;
  weight: number;
  /** Whether the brand name should be upper-cased for this font in templates that like caps. */
  caps: boolean;
}

export interface Colors {
  primary: string;
  secondary: string;
  /** dark readable neutral derived from primary — used for most text */
  ink: string;
  /** soft tint of primary */
  tint: string;
  /** a third harmonious accent */
  accent: string;
  /** readable color on top of a primary filled shape */
  onPrimary: string;
  /** readable color on top of a secondary filled shape */
  onSecondary: string;
}

export interface TextOptions {
  font: FontChoice;
  size: number;
  fill: string;
  /** letter spacing in em */
  spacing?: number;
  anchor?: 'start' | 'middle' | 'end';
  /** extra attributes for the generated element (e.g. opacity) */
  attrs?: string;
}

export interface ArcTextOptions extends Omit<TextOptions, 'anchor'> {
  cx: number;
  cy: number;
  r: number;
  /** 'top' reads clockwise over the top, 'bottom' reads left→right under the bottom */
  side: 'top' | 'bottom';
}

export interface TextEngine {
  mode: TextMode;
  measure(str: string, font: FontChoice, size: number, spacing?: number): number;
  /** Render text with its baseline at y. */
  draw(str: string, x: number, y: number, opts: TextOptions): string;
  /** Largest font size ≤ size such that the text fits maxWidth. */
  fit(str: string, font: FontChoice, size: number, maxWidth: number, spacing?: number, minSize?: number): number;
  arc(str: string, opts: ArcTextOptions): string;
  /** Cap height ratio (cap height / font size) for vertical centring. */
  capHeight(font: FontChoice): number;
}

export interface RenderContext {
  input: LogoInput;
  name: string;
  /** brand name transformed according to font caps preference */
  display: string;
  initials: string;
  tagline: string;
  colors: Colors;
  font: FontChoice;
  /** secondary font for taglines */
  font2: FontChoice;
  icon: IconDef;
  colorMode: 'solid' | 'gradient' | 'duo';
  text: TextEngine;
  rng: () => number;
  /** unique id prefix to keep gradient ids unique */
  uid: string;
  id(name: string): string;
  /** collects <defs> content */
  defs: string[];
  /** fill reference for the main mark (solid color or gradient url) */
  markFill: string;
  year: number;
}

export interface IconColors {
  p: string;
  s: string;
  a: string;
  /** dark contrast color for eyes/details */
  d: string;
  /** color for details drawn on top of a p-filled shape */
  on: string;
}

export interface IconDef {
  id: string;
  name: string;
  kind: 'symbol' | 'abstract' | 'geometric' | 'mascot' | 'monogram';
  /** Draw inside a 100×100 box. */
  draw(c: IconColors, ctx: RenderContext): string;
}

export type TemplateLayout = 'horizontal' | 'stacked' | 'emblem' | 'wordmark' | 'lettermark' | 'badge' | 'mascot';

export interface TemplateResult {
  width: number;
  height: number;
  body: string;
}

export interface LogoTemplate {
  id: string;
  name: string;
  description: string;
  layout: TemplateLayout;
  /** icon: needs an icon slot; monogram: draws initials itself; none: text only */
  iconMode: 'icon' | 'monogram' | 'none';
  styles: StyleId[];
  /** Preferred icon kinds for this template (optional bias). */
  prefers?: IconDef['kind'][];
  render(ctx: RenderContext): TemplateResult;
}

export interface VariantParams {
  templateId: string;
  iconId: string;
  font: FontChoice;
  font2: FontChoice;
  colorMode: 'solid' | 'gradient' | 'duo';
  seed: number;
}

export interface GeneratedLogo {
  templateId: string;
  templateName: string;
  svg: string;
  width: number;
  height: number;
  params: VariantParams;
}
