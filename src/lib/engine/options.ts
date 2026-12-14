/**
 * Shared, client-safe option catalogues used by the web form, the API validation,
 * the Telegram bot keyboards and the generation engine.
 * Keep this file free of Node-only imports.
 */

export const STYLES = [
  { id: 'minimal', label: 'Minimal', uz: 'Minimal', emoji: '◻️', hint: 'Clean, lots of white space' },
  { id: 'modern', label: 'Modern', uz: 'Zamonaviy', emoji: '✨', hint: 'Bold and contemporary' },
  { id: 'luxury', label: 'Luxury', uz: 'Hashamatli', emoji: '💎', hint: 'Premium, refined, serif' },
  { id: 'technology', label: 'Technology', uz: 'Texnologiya', emoji: '💻', hint: 'Digital and futuristic' },
  { id: 'abstract', label: 'Abstract', uz: 'Abstrakt', emoji: '🌀', hint: 'Expressive shapes' },
  { id: 'geometric', label: 'Geometric', uz: 'Geometrik', emoji: '🔷', hint: 'Precise forms and grids' },
  { id: 'mascot', label: 'Mascot', uz: 'Maskot', emoji: '🦊', hint: 'Friendly character' },
  { id: 'vintage', label: 'Vintage', uz: 'Vintaj', emoji: '🏷️', hint: 'Badges, seals and heritage' },
  { id: 'elegant', label: 'Elegant', uz: 'Nafis', emoji: '🌸', hint: 'Graceful and light' },
  { id: 'gaming', label: 'Gaming', uz: "O'yin (Gaming)", emoji: '🎮', hint: 'Aggressive esports look' },
] as const;
export type StyleId = (typeof STYLES)[number]['id'];

export const PALETTES = [
  { id: 'bw', label: 'Black & White', uz: 'Oq-qora', emoji: '⚫', primary: '#111111', secondary: '#6b7280' },
  { id: 'blue', label: 'Blue', uz: "Ko'k", emoji: '🔵', primary: '#2563eb', secondary: '#06b6d4' },
  { id: 'red', label: 'Red', uz: 'Qizil', emoji: '🔴', primary: '#dc2626', secondary: '#f97316' },
  { id: 'green', label: 'Green', uz: 'Yashil', emoji: '🟢', primary: '#15803d', secondary: '#84cc16' },
  { id: 'purple', label: 'Purple', uz: 'Binafsha', emoji: '🟣', primary: '#7c3aed', secondary: '#db2777' },
  { id: 'gold', label: 'Gold', uz: 'Oltin', emoji: '🟡', primary: '#c99a2e', secondary: '#6b4f12' },
  { id: 'orange', label: 'Orange', uz: "To'q sariq", emoji: '🟠', primary: '#f97316', secondary: '#eab308' },
  { id: 'custom', label: 'Custom', uz: 'Maxsus', emoji: '🎨', primary: '#8b5cf6', secondary: '#3b82f6' },
] as const;
export type PaletteId = (typeof PALETTES)[number]['id'];

export const INDUSTRIES = [
  { id: 'technology', label: 'Technology & IT', uz: 'Texnologiya va IT', emoji: '💻' },
  { id: 'finance', label: 'Finance & Banking', uz: 'Moliya va bank', emoji: '💰' },
  { id: 'food', label: 'Food & Restaurant', uz: 'Oziq-ovqat, restoran', emoji: '🍽️' },
  { id: 'coffee', label: 'Coffee & Café', uz: 'Qahvaxona', emoji: '☕' },
  { id: 'fashion', label: 'Fashion & Apparel', uz: 'Moda va kiyim', emoji: '👗' },
  { id: 'beauty', label: 'Beauty & Spa', uz: "Go'zallik va spa", emoji: '💄' },
  { id: 'health', label: 'Health & Medical', uz: "Sog'liq va tibbiyot", emoji: '🩺' },
  { id: 'education', label: 'Education', uz: "Ta'lim", emoji: '🎓' },
  { id: 'realestate', label: 'Real Estate', uz: "Ko'chmas mulk", emoji: '🏠' },
  { id: 'construction', label: 'Construction', uz: 'Qurilish', emoji: '🏗️' },
  { id: 'sports', label: 'Sports & Fitness', uz: 'Sport va fitnes', emoji: '🏋️' },
  { id: 'gaming', label: 'Gaming & Esports', uz: "O'yinlar va kibersport", emoji: '🎮' },
  { id: 'travel', label: 'Travel & Tourism', uz: 'Sayohat va turizm', emoji: '✈️' },
  { id: 'automotive', label: 'Automotive', uz: 'Avtomobil', emoji: '🚗' },
  { id: 'music', label: 'Music & Entertainment', uz: "Musiqa va ko'ngilochar", emoji: '🎵' },
  { id: 'photography', label: 'Photography & Media', uz: 'Foto va media', emoji: '📷' },
  { id: 'nature', label: 'Agriculture & Nature', uz: 'Qishloq xo‘jaligi, tabiat', emoji: '🌿' },
  { id: 'pets', label: 'Pets & Animals', uz: 'Uy hayvonlari', emoji: '🐾' },
  { id: 'legal', label: 'Legal & Consulting', uz: 'Yuridik va konsalting', emoji: '⚖️' },
  { id: 'retail', label: 'E-commerce & Retail', uz: 'Savdo va e-commerce', emoji: '🛍️' },
  { id: 'other', label: 'Other', uz: 'Boshqa', emoji: '⭐' },
] as const;
export type IndustryId = (typeof INDUSTRIES)[number]['id'];

export const ICON_PREFERENCES = [
  { id: 'auto', label: 'Auto (recommended)', uz: 'Avtomatik' },
  { id: 'symbol', label: 'Industry symbol', uz: 'Soha belgisi' },
  { id: 'abstract', label: 'Abstract mark', uz: 'Abstrakt belgi' },
  { id: 'geometric', label: 'Geometric shape', uz: 'Geometrik shakl' },
  { id: 'monogram', label: 'Monogram / initials', uz: 'Monogramma (bosh harflar)' },
  { id: 'mascot', label: 'Mascot character', uz: 'Maskot qahramon' },
  { id: 'none', label: 'No icon (text only)', uz: "Belgisiz (faqat matn)" },
] as const;
export type IconPreferenceId = (typeof ICON_PREFERENCES)[number]['id'];

export const TYPOGRAPHY = [
  { id: 'auto', label: 'Auto (match style)', sample: 'Aa' },
  { id: 'sans', label: 'Modern Sans — Montserrat', sample: 'Aa' },
  { id: 'geometric', label: 'Geometric — Poppins', sample: 'Aa' },
  { id: 'light', label: 'Light & Airy — Raleway', sample: 'Aa' },
  { id: 'serif', label: 'Classic Serif — Playfair Display', sample: 'Aa' },
  { id: 'elegant', label: 'Elegant Serif — Cormorant', sample: 'Aa' },
  { id: 'tech', label: 'Futuristic — Orbitron', sample: 'Aa' },
  { id: 'display', label: 'Condensed Display — Bebas Neue', sample: 'Aa' },
  { id: 'rounded', label: 'Rounded & Friendly — Nunito', sample: 'Aa' },
  { id: 'fatface', label: 'Bold Retro — Abril Fatface', sample: 'Aa' },
  { id: 'gaming', label: 'Gaming — Russo One', sample: 'Aa' },
  { id: 'script', label: 'Script — Great Vibes', sample: 'Aa' },
] as const;
export type TypographyId = (typeof TYPOGRAPHY)[number]['id'];

export const PNG_SIZES = [1024, 2048, 4096] as const;
export type PngSize = (typeof PNG_SIZES)[number];

export const LIMITS = {
  brandName: 30,
  description: 200,
} as const;

export const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function styleLabel(id: string) {
  return STYLES.find((s) => s.id === id)?.label ?? id;
}
export function industryLabel(id: string) {
  return INDUSTRIES.find((s) => s.id === id)?.label ?? id;
}
export function paletteLabel(id: string) {
  return PALETTES.find((s) => s.id === id)?.label ?? id;
}
