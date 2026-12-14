import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Download,
  FileCode2,
  Layers,
  Palette,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';
import { generateLogos, STYLES, type LogoInput } from '@/lib/engine';

const HERO_SHOWCASE: { input: LogoInput; seed: number; badge: string }[] = [
  {
    seed: 10421,
    badge: 'Technology',
    input: {
      brandName: 'NovaPulse',
      description: 'Cloud AI Infrastructure',
      industry: 'technology',
      style: 'technology',
      palette: 'purple',
      primaryColor: '#7c3aed',
      secondaryColor: '#06b6d4',
      iconPreference: 'symbol',
      typography: 'tech',
    },
  },
  {
    seed: 20987,
    badge: 'Luxury',
    input: {
      brandName: 'Aurelia',
      description: 'Fine Jewelry Atelier',
      industry: 'fashion',
      style: 'luxury',
      palette: 'gold',
      primaryColor: '#c99a2e',
      secondaryColor: '#6b4f12',
      iconPreference: 'symbol',
      typography: 'serif',
    },
  },
  {
    seed: 33411,
    badge: 'Gaming',
    input: {
      brandName: 'KitsuneGG',
      description: 'Pro Esports Syndicate',
      industry: 'gaming',
      style: 'gaming',
      palette: 'red',
      primaryColor: '#dc2626',
      secondaryColor: '#f97316',
      iconPreference: 'mascot',
      typography: 'gaming',
    },
  },
  {
    seed: 44192,
    badge: 'Vintage',
    input: {
      brandName: 'Roast & Co',
      description: 'Artisan Coffee House',
      industry: 'coffee',
      style: 'vintage',
      palette: 'orange',
      primaryColor: '#ea580c',
      secondaryColor: '#eab308',
      iconPreference: 'symbol',
      typography: 'display',
    },
  },
  {
    seed: 55103,
    badge: 'Elegant',
    input: {
      brandName: 'Verdant',
      description: 'Botanical Skincare',
      industry: 'beauty',
      style: 'elegant',
      palette: 'green',
      primaryColor: '#15803d',
      secondaryColor: '#84cc16',
      iconPreference: 'symbol',
      typography: 'elegant',
    },
  },
  {
    seed: 66219,
    badge: 'Geometric',
    input: {
      brandName: 'Kinetix',
      description: 'Modular Architecture',
      industry: 'realestate',
      style: 'geometric',
      palette: 'blue',
      primaryColor: '#2563eb',
      secondaryColor: '#7c3aed',
      iconPreference: 'geometric',
      typography: 'geometric',
    },
  },
];

const FEATURES = [
  {
    icon: Layers,
    title: '42 Dynamic Vector Templates',
    desc: 'Every batch combines distinct layout families—horizontal lockups, medallions, crests, wordmarks, monograms, and mascots—so no two results look alike.',
  },
  {
    icon: Download,
    title: 'True Transparent PNG (1024px–4096px)',
    desc: 'Powered by Sharp with pure RGBA alpha transparency. Zero white backgrounds, zero baked-in checkerboards, centered with crisp proportions.',
  },
  {
    icon: FileCode2,
    title: 'Real Scalable SVG Conversion',
    desc: 'One-click Convert to SVG produces genuine XML vector geometry—choose universal outlined glyph paths or editable typography.',
  },
  {
    icon: Palette,
    title: '10 Styles & Custom Color Studio',
    desc: 'From Minimal and Luxury to Gaming and Vintage, paired with curated dual-tone palettes or your exact hex brand colors.',
  },
  {
    icon: Bot,
    title: 'Integrated Uzbek Telegram Bot',
    desc: 'Create, preview, download transparent PNGs, and convert to SVG directly inside Telegram—synchronized with the same database.',
  },
  {
    icon: Zap,
    title: 'Instant & Private — Zero Paid APIs',
    desc: 'Deterministic in-house vector synthesis generates 4 studio-grade variations in milliseconds without external API latency or fees.',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Describe Your Brand',
    desc: 'Enter your brand name, optional tagline, and industry category so the engine matches tailored iconography.',
  },
  {
    step: '02',
    title: 'Pick Style, Colors & Type',
    desc: 'Choose from 10 distinct design directions, curated color palettes or custom hex colors, and 12 font pairings.',
  },
  {
    step: '03',
    title: 'Compare 4 Unique Concepts',
    desc: 'Inspect 4 structurally different variations on light, dark, or alpha-grid surfaces and save your favorites.',
  },
  {
    step: '04',
    title: 'Export Transparent PNG & Vector SVG',
    desc: 'Download high-resolution 1024×1024+ transparent PNGs or convert to infinitely scalable SVG vector files.',
  },
];

export default function HomePage() {
  const showcaseCards = HERO_SHOWCASE.map((item) => {
    const { logos } = generateLogos(item.input, { count: 1, seed: item.seed, textMode: 'path' });
    return {
      ...item,
      logo: logos[0],
    };
  });

  return (
    <div className="relative">
      {/* ───────────────────────────── HERO SECTION ───────────────────────────── */}
      <section className="relative overflow-hidden pb-20 pt-16 sm:pb-28 sm:pt-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs font-medium text-violet-300 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-violet-400" />
              <span>42 Vector Templates • Transparent 1024px+ PNG • Real SVG • Telegram Bot</span>
            </div>

            <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-6xl lg:text-7xl">
              Create Your{' '}
              <span className="bg-gradient-to-r from-violet-400 via-indigo-400 to-blue-400 bg-clip-text text-transparent">
                Brand Identity
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-300 sm:text-xl">
              Design beautiful logos in seconds.
            </p>

            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-400">
              Generate 4 distinct, agency-crafted logo variations tailored to your industry—complete with transparent
              high-resolution PNG export and real vector SVG conversion.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href="/generator" className="btn-gradient w-full !px-8 !py-4 text-base sm:w-auto">
                <Wand2 className="h-5 w-5" />
                Create Your Logo
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/my-logos" className="btn-glass w-full !px-7 !py-4 text-base sm:w-auto">
                Explore My Logos
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Transparent PNG (1024×1024+)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Editable & Outlined Vector SVG
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Web + Uzbek Telegram Bot
              </span>
            </div>
          </div>

          {/* Style pills */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-2">
            {STYLES.map((s) => (
              <Link
                key={s.id}
                href={`/generator?style=${s.id}`}
                className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white"
              >
                <span className="mr-1.5">{s.emoji}</span>
                {s.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────────────── SHOWCASE SECTION ───────────────────────────── */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-violet-400">Live Engine Output</span>
              <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                Crafted by Our Vector Template Engine
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Every logo below is rendered live as pure vector SVG markup with transparent alpha backgrounds.
              </p>
            </div>
            <Link href="/generator" className="btn-glass text-xs">
              Try with your brand name <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {showcaseCards.map(({ badge, input, logo }) => (
              <Link
                key={input.brandName}
                href={`/generator?brand=${encodeURIComponent(input.brandName)}&style=${input.style}&industry=${input.industry}&palette=${input.palette}`}
                className="glass-card-hover group flex flex-col p-5"
              >
                <div
                  className="logo-svg-host flex h-52 items-center justify-center rounded-xl bg-white p-6 transition-transform duration-300 group-hover:scale-[1.01]"
                  dangerouslySetInnerHTML={{ __html: logo.svg }}
                />
                <div className="mt-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-white">{input.brandName}</h3>
                    <p className="text-xs text-slate-400">{logo.templateName}</p>
                  </div>
                  <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
                    {badge}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────────────── FEATURES SECTION ───────────────────────────── */}
      <section className="border-y border-white/10 bg-white/[0.015] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-widest text-blue-400">Platform Capabilities</span>
            <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
              Everything You Need to Launch a Brand
            </h2>
            <p className="mt-3 text-sm text-slate-400">
              Engineered for founders, agencies, creators, and Telegram communities.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="glass-card-hover p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/30 to-blue-600/30 ring-1 ring-violet-400/30">
                    <Icon className="h-5 w-5 text-violet-300" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold text-white">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ───────────────────────────── HOW IT WORKS SECTION ───────────────────────────── */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-widest text-violet-400">Workflow</span>
            <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">How It Works</h2>
            <p className="mt-3 text-sm text-slate-400">
              From blank canvas to production-ready vector & transparent PNG assets in four steps.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div key={s.step} className="glass-card relative p-6">
                <span className="font-display text-3xl font-bold bg-gradient-to-r from-violet-400 to-blue-400 bg-clip-text text-transparent">
                  {s.step}
                </span>
                <h3 className="mt-3 font-display text-base font-semibold text-white">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.desc}</p>
              </div>
            ))}
          </div>

          {/* CTA Banner */}
          <div className="glass-card mt-16 overflow-hidden border-violet-500/30 bg-gradient-to-r from-violet-950/50 via-indigo-950/40 to-blue-950/50 p-8 sm:p-12">
            <div className="flex flex-col items-center justify-between gap-6 lg:flex-row">
              <div>
                <h3 className="font-display text-2xl font-bold text-white sm:text-3xl">
                  Ready to design your signature logo?
                </h3>
                <p className="mt-2 max-w-xl text-sm text-slate-300">
                  Generate 4 unique concepts right now in the web studio or connect your Telegram account to design on
                  the go in Uzbek.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/generator" className="btn-gradient !px-7 !py-3.5">
                  <Wand2 className="h-4 w-4" />
                  Create Your Logo
                </Link>
                <Link href="/profile" className="btn-glass !px-6 !py-3.5">
                  <Bot className="h-4 w-4 text-blue-400" />
                  Connect Telegram Bot
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
