'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { FolderHeart, Info, Menu, Sparkles, User, Wand2, X } from 'lucide-react';

const NAV_LINKS = [
  { href: '/', label: 'Home', icon: Sparkles },
  { href: '/generator', label: 'Logo Generator', icon: Wand2 },
  { href: '/my-logos', label: 'My Logos', icon: FolderHeart },
  { href: '/about', label: 'About', icon: Info },
  { href: '/profile', label: 'Profile', icon: User },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#05050a]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-500 shadow-lg shadow-violet-600/30 transition-transform duration-300 group-hover:scale-105">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              Logo<span className="bg-gradient-to-r from-violet-400 to-blue-400 bg-clip-text text-transparent">Maker</span>
            </span>
            <span className="ml-2 hidden rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-violet-300 sm:inline-block">
              Studio
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all ${
                  active
                    ? 'bg-white/10 text-white shadow-inner shadow-white/5'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-violet-400' : ''}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link href="/generator" className="btn-gradient !px-4 !py-2 text-sm">
            <Wand2 className="h-4 w-4" />
            Create Your Logo
          </Link>
        </div>

        <button
          type="button"
          aria-label="Toggle navigation"
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 hover:text-white md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#07070f] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1.5">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium ${
                    active ? 'bg-violet-600/20 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 text-violet-400" />
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/generator"
              onClick={() => setMobileOpen(false)}
              className="btn-gradient mt-2 w-full text-sm"
            >
              <Wand2 className="h-4 w-4" />
              Create Your Logo
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
