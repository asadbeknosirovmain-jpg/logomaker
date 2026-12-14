'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  FileCode2,
  FolderHeart,
  Heart,
  Loader2,
  Search,
  Trash2,
  Wand2,
} from 'lucide-react';
import { STYLES, styleLabel } from '@/lib/engine/options';
import { LogoSvgCanvas, type PreviewSurface } from '@/components/LogoSvgCanvas';
import type { LogoRecordDTO } from '@/app/generator/page';

export default function MyLogosPage() {
  const [logos, setLogos] = useState<LogoRecordDTO[]>([]);
  const [totalLogos, setTotalLogos] = useState(0);
  const [totalGenerations, setTotalGenerations] = useState(0);
  const [loading, setLoading] = useState(true);

  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [styleFilter, setStyleFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [surface, setSurface] = useState<PreviewSurface>('light');

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3000);
  }

  const fetchLogos = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (favoriteOnly) params.set('favorite', 'true');
      if (styleFilter !== 'all') params.set('style', styleFilter);
      if (query.trim()) params.set('q', query.trim());

      const res = await fetch(`/api/logos?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setLogos(data.logos || []);
        setTotalLogos(data.stats?.totalLogos ?? 0);
        setTotalGenerations(data.stats?.totalGenerations ?? 0);
      }
    } finally {
      setLoading(false);
    }
  }, [favoriteOnly, styleFilter, query]);

  useEffect(() => {
    fetchLogos();
  }, [fetchLogos]);

  async function handleToggleFavorite(logo: LogoRecordDTO) {
    const next = !logo.isFavorite;
    setLogos((prev) =>
      favoriteOnly && !next
        ? prev.filter((l) => l.id !== logo.id)
        : prev.map((l) => (l.id === logo.id ? { ...l, isFavorite: next } : l)),
    );
    await fetch(`/api/logos/${logo.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isFavorite: next }),
    });
    notify(next ? 'Added to favorites' : 'Removed from favorites');
  }

  async function handleDelete(logo: LogoRecordDTO) {
    setBusyKey(`del-${logo.id}`);
    try {
      const res = await fetch(`/api/logos/${logo.id}`, { method: 'DELETE' });
      if (res.ok) {
        setLogos((prev) => prev.filter((l) => l.id !== logo.id));
        setTotalLogos((c) => Math.max(0, c - 1));
        notify('Logo deleted');
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function downloadFile(url: string, fallback: string, key: string, msg: string) {
    setBusyKey(key);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const cd = res.headers.get('Content-Disposition') || '';
      const match = /filename="([^"]+)"/.exec(cd);
      const filename = match?.[1] || fallback;
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
      notify(msg);
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/90 px-4 py-3 text-sm font-medium text-emerald-200 shadow-2xl backdrop-blur-xl">
          <Check className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">My Logos</h1>
          <p className="mt-1 text-sm text-slate-400">
            {totalLogos} saved designs across {totalGenerations} generation batches (synchronized with Telegram when
            linked).
          </p>
        </div>
        <Link href="/generator" className="btn-gradient text-sm">
          <Wand2 className="h-4 w-4" />
          New Logo Batch
        </Link>
      </div>

      {/* Filters bar */}
      <div className="glass-card mt-6 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search brand name..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="input-dark !pl-10"
            />
          </div>

          <button
            type="button"
            onClick={() => setFavoriteOnly((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
              favoriteOnly
                ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                : 'border-white/10 bg-white/[0.03] text-slate-300 hover:text-white'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${favoriteOnly ? 'fill-current text-rose-400' : ''}`} />
            Favorites Only
          </button>

          <select
            aria-label="Filter by style"
            value={styleFilter}
            onChange={(e) => setStyleFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-black/60 px-3 py-2 text-xs text-slate-200 outline-none focus:border-violet-500"
          >
            <option value="all">All Styles</option>
            {STYLES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.emoji} {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center rounded-xl border border-white/10 bg-white/[0.03] p-1 text-xs">
          {(
            [
              { id: 'light', label: 'White' },
              { id: 'grid', label: 'Alpha' },
              { id: 'dark', label: 'Dark' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSurface(s.id)}
              className={`rounded-lg px-2.5 py-1 font-medium transition ${
                surface === s.id ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="mt-10 flex min-h-[320px] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
        </div>
      ) : logos.length === 0 ? (
        <div className="glass-card mt-8 flex min-h-[380px] flex-col items-center justify-center p-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/15 ring-1 ring-violet-500/30">
            <FolderHeart className="h-7 w-7 text-violet-400" />
          </div>
          <h2 className="mt-4 font-display text-xl font-semibold text-white">No Logos Found</h2>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            {favoriteOnly || query || styleFilter !== 'all'
              ? 'No saved logos match your active filters. Try clearing your filters or generating a new batch.'
              : 'You have not generated any logos yet. Launch the Logo Generator to create 4 unique brand marks in seconds.'}
          </p>
          <Link href="/generator" className="btn-gradient mt-6 text-sm">
            <Wand2 className="h-4 w-4" />
            Create Your First Logo
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {logos.map((logo) => (
            <div key={logo.id} className="glass-card-hover flex flex-col p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <Link href={`/logos/${logo.id}`} className="block truncate font-semibold text-white hover:text-violet-300">
                    {logo.brandName}
                  </Link>
                  <p className="truncate text-[11px] text-slate-400">
                    {logo.templateName} • {styleLabel(logo.style)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(logo)}
                    title="Favorite"
                    className={`rounded-lg border p-1.5 transition ${
                      logo.isFavorite
                        ? 'border-rose-500/40 bg-rose-500/20 text-rose-400'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${logo.isFavorite ? 'fill-current' : ''}`} />
                  </button>
                  <Link
                    href={`/logos/${logo.id}`}
                    title="Open Preview & Mockups"
                    className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-400 hover:text-white"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    disabled={busyKey === `del-${logo.id}`}
                    onClick={() => handleDelete(logo)}
                    title="Delete logo"
                    className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <Link href={`/logos/${logo.id}`}>
                <LogoSvgCanvas svg={logo.svgData} surface={surface} className="h-52" />
              </Link>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busyKey === `png-${logo.id}`}
                  onClick={() =>
                    downloadFile(
                      `/api/logos/${logo.id}/png?size=1024`,
                      `${logo.brandName}-1024px.png`,
                      `png-${logo.id}`,
                      'Downloaded transparent 1024×1024 PNG!',
                    )
                  }
                  className="btn-gradient !px-3 !py-2 text-xs"
                >
                  {busyKey === `png-${logo.id}` ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Download PNG
                </button>
                <button
                  type="button"
                  disabled={busyKey === `svg-${logo.id}`}
                  onClick={() =>
                    downloadFile(
                      `/api/logos/${logo.id}/svg?mode=path`,
                      `${logo.brandName}.svg`,
                      `svg-${logo.id}`,
                      'Converted & downloaded scalable SVG!',
                    )
                  }
                  className="btn-glass !px-3 !py-2 text-xs"
                >
                  {busyKey === `svg-${logo.id}` ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileCode2 className="h-3.5 w-3.5 text-violet-400" />
                  )}
                  Convert to SVG
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
