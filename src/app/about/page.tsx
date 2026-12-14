import Link from 'next/link';
import { Bot, CheckCircle2, Code2, Cpu, Download, FileCode2, Layers, ShieldCheck, Wand2 } from 'lucide-react';
import { ALL_ICONS, STYLES, TEMPLATES } from '@/lib/engine';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      {/* Intro */}
      <div className="mx-auto max-w-3xl text-center">
        <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-violet-300">
          About LogoMaker
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold text-white sm:text-5xl">
          Precision Vector Logo Engineering — Web & Telegram
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-300">
          LogoMaker is an end-to-end brand identity platform uniting a responsive Next.js web studio and an Uzbek
          Telegram Bot around a single deterministic vector synthesis engine—requiring zero external paid AI APIs.
        </p>
      </div>

      {/* Live Engine Metrics */}
      <div className="mt-12 grid gap-5 sm:grid-cols-4">
        {[
          { label: 'Reusable SVG Templates', value: String(TEMPLATES.length) },
          { label: 'Original Vector Icons', value: `${ALL_ICONS.length}+` },
          { label: 'Curated Design Styles', value: String(STYLES.length) },
          { label: 'Max Transparent PNG', value: '4096×4096' },
        ].map((stat) => (
          <div key={stat.label} className="glass-card p-6 text-center">
            <div className="font-display text-3xl font-bold bg-gradient-to-r from-violet-400 to-blue-400 bg-clip-text text-transparent">
              {stat.value}
            </div>
            <div className="mt-1 text-xs text-slate-400">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Technical Pillars */}
      <div id="exports" className="mt-14 grid gap-6 md:grid-cols-2">
        <div className="glass-card p-7">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-600/20 ring-1 ring-violet-400/30">
            <Cpu className="h-5 w-5 text-violet-300" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-white">Original Template Synthesis Engine</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Rather than returning repetitive layouts, our selector scores all {TEMPLATES.length} vector templates by
            style affinity and enforces distinct layout families (horizontal lockups, vertical stacks, heritage seals,
            heraldic shields, pure wordmarks, monograms, and mascot crests) on every single batch.
          </p>
          <ul className="mt-4 space-y-2 text-xs text-slate-300">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Opentype.js glyph-to-path vector outlining across 11
              bundled open-source font families
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Automatic keyword & industry matching for icons and
              mascots
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Dynamic kerning, curved arc text, and contrast-safe
              color harmony
            </li>
          </ul>
        </div>

        <div className="glass-card p-7">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600/20 ring-1 ring-blue-400/30">
            <Download className="h-5 w-5 text-blue-300" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-white">
            True Transparent PNG & Real Scalable SVG
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Every logo is authored in clean SVG without opaque canvas backgrounds. When exporting to PNG, Sharp
            rasterizes at 300 DPI, trims excess margins, preserves exact proportions, and composites onto a pure RGBA
            <code className="mx-1 rounded bg-white/10 px-1.5 py-0.5 text-violet-300">alpha: 0</code> square canvas.
          </p>
          <ul className="mt-4 space-y-2 text-xs text-slate-300">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> High-res 1024×1024, 2048×2048, and 4096×4096
              transparent PNGs
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Zero white fill, zero baked-in checkerboard pixels
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Convert to SVG outputs authentic vector paths or
              editable <code className="rounded bg-white/10 px-1 text-violet-300">&lt;text&gt;</code> markup
            </li>
          </ul>
        </div>
      </div>

      {/* Telegram Bot Integration */}
      <div id="telegram" className="glass-card mt-8 p-7 sm:p-9">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-300">
              <Bot className="h-3.5 w-3.5" /> Uzbek Telegram Bot
            </div>
            <h2 className="mt-3 font-display text-2xl font-bold text-white">
              Synchronized Uzbek Telegram Bot Experience
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Built with <strong className="text-slate-200">grammY</strong> and connected directly to the same Prisma
              database and generation service. Users navigate an intuitive Uzbek inline keyboard flow—entering their
              brand name, tagline, category, colors, and style—to receive 4 previews and download transparent PNG or
              vector <code className="rounded bg-white/10 px-1 text-blue-300">.svg</code> documents right in chat.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-300">
              <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">✨ Logotip yaratish</span>
              <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">📁 Mening logotiplarim</span>
              <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">📥 PNG yuklab olish</span>
              <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">✒️ SVG formatga o‘girish</span>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-3">
            <Link href="/profile" className="btn-gradient text-sm">
              <Bot className="h-4 w-4" />
              Link Web & Telegram
            </Link>
            <Link href="/generator" className="btn-glass text-sm">
              <Wand2 className="h-4 w-4" />
              Open Web Generator
            </Link>
          </div>
        </div>
      </div>

      {/* Stack overview */}
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="glass-card p-5">
          <Layers className="h-5 w-5 text-violet-400" />
          <h3 className="mt-3 font-semibold text-white">Next.js + TypeScript + Tailwind</h3>
          <p className="mt-1 text-xs text-slate-400">
            Modular App Router architecture with server-rendered showcases and responsive dark glassmorphism UI.
          </p>
        </div>
        <div className="glass-card p-5">
          <FileCode2 className="h-5 w-5 text-blue-400" />
          <h3 className="mt-3 font-semibold text-white">Prisma + SQLite Database</h3>
          <p className="mt-1 text-xs text-slate-400">
            Structured persistence across <code>users</code>, <code>logos</code>, <code>logo_templates</code>, and{' '}
            <code>generation_history</code>.
          </p>
        </div>
        <div className="glass-card p-5">
          <ShieldCheck className="h-5 w-5 text-emerald-400" />
          <h3 className="mt-3 font-semibold text-white">Validated & Rate-Limited</h3>
          <p className="mt-1 text-xs text-slate-400">
            Zod schema validation, HTTP-only session cookies, safe XML escaping, and per-user rate protection.
          </p>
        </div>
      </div>

      <div className="mt-12 text-center">
        <Link href="/generator" className="btn-gradient !px-8 !py-4 text-base">
          <Code2 className="h-5 w-5" />
          Start Designing Now
        </Link>
      </div>
    </div>
  );
}
