import Link from 'next/link';
import { Bot, Layers, Sparkles } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-black/60 backdrop-blur-lg">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-500">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="font-display text-lg font-bold text-white">LogoMaker</span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
              Instant vector brand identity studio powered by 42 precision SVG templates, high-resolution transparent PNG
              rendering, and seamless Uzbek Telegram Bot integration.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-slate-300">
                <Layers className="h-3.5 w-3.5 text-violet-400" /> 100% Vector SVG + 1024px–4096px Transparent PNG
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-slate-300">
                <Bot className="h-3.5 w-3.5 text-blue-400" /> Telegram Bot Synced
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li><Link href="/" className="hover:text-white">Home</Link></li>
              <li><Link href="/generator" className="hover:text-white">Logo Generator</Link></li>
              <li><Link href="/my-logos" className="hover:text-white">My Logos</Link></li>
              <li><Link href="/profile" className="hover:text-white">User Profile</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">Resources</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li><Link href="/about" className="hover:text-white">About & Architecture</Link></li>
              <li><Link href="/about#telegram" className="hover:text-white">Telegram Bot (Uzbek)</Link></li>
              <li><Link href="/about#exports" className="hover:text-white">Transparent PNG & SVG Specs</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} LogoMaker Platform. Built with Next.js, Sharp & Prisma.</p>
          <p>Zero external paid AI APIs — 100% original vector generation engine.</p>
        </div>
      </div>
    </footer>
  );
}
