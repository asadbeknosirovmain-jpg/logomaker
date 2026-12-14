import { NextResponse } from 'next/server';
import { generateLogos, type LogoInput } from '@/lib/engine';

export const runtime = 'nodejs';

const SHOWCASE_PRESETS: { input: LogoInput; seed: number }[] = [
  {
    seed: 10421,
    input: {
      brandName: 'NovaPulse',
      description: 'Cloud AI Infrastructure',
      industry: 'technology',
      style: 'technology',
      palette: 'purple',
      primaryColor: '#8b5cf6',
      secondaryColor: '#06b6d4',
      iconPreference: 'symbol',
      typography: 'tech',
    },
  },
  {
    seed: 20987,
    input: {
      brandName: 'Aurelia',
      description: 'Fine Jewelry Atelier',
      industry: 'fashion',
      style: 'luxury',
      palette: 'gold',
      primaryColor: '#d4af37',
      secondaryColor: '#f59e0b',
      iconPreference: 'symbol',
      typography: 'serif',
    },
  },
  {
    seed: 33411,
    input: {
      brandName: 'KitsuneGG',
      description: 'Pro Esports Syndicate',
      industry: 'gaming',
      style: 'gaming',
      palette: 'red',
      primaryColor: '#ef4444',
      secondaryColor: '#f97316',
      iconPreference: 'mascot',
      typography: 'gaming',
    },
  },
  {
    seed: 44192,
    input: {
      brandName: 'Roast & Bloom',
      description: 'Artisan Coffee Roastery',
      industry: 'coffee',
      style: 'vintage',
      palette: 'orange',
      primaryColor: '#ea580c',
      secondaryColor: '#facc15',
      iconPreference: 'symbol',
      typography: 'display',
    },
  },
  {
    seed: 55103,
    input: {
      brandName: 'Verdant',
      description: 'Botanical Skincare',
      industry: 'beauty',
      style: 'elegant',
      palette: 'green',
      primaryColor: '#10b981',
      secondaryColor: '#84cc16',
      iconPreference: 'symbol',
      typography: 'elegant',
    },
  },
  {
    seed: 66219,
    input: {
      brandName: 'Kinetix',
      description: 'Modular Architecture',
      industry: 'realestate',
      style: 'geometric',
      palette: 'blue',
      primaryColor: '#3b82f6',
      secondaryColor: '#6366f1',
      iconPreference: 'geometric',
      typography: 'geometric',
    },
  },
];

let cachedShowcase: {
  brandName: string;
  style: string;
  industry: string;
  templateName: string;
  svg: string;
}[] | null = null;

export async function GET() {
  if (!cachedShowcase) {
    cachedShowcase = SHOWCASE_PRESETS.map(({ input, seed }) => {
      const { logos } = generateLogos(input, { count: 1, seed, textMode: 'path' });
      const first = logos[0];
      return {
        brandName: input.brandName,
        style: input.style,
        industry: input.industry,
        templateName: first.templateName,
        svg: first.svg,
      };
    });
  }
  return NextResponse.json({ items: cachedShowcase });
}
