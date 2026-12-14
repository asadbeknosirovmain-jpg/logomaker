'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CreditCard,
  Download,
  FileCode2,
  Globe,
  Heart,
  Loader2,
  Smartphone,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { industryLabel, PNG_SIZES, styleLabel, type PngSize } from '@/lib/engine/options';
import { LogoSvgCanvas, type PreviewSurface } from '@/components/LogoSvgCanvas';
import type { LogoRecordDTO } from '@/app/generator/page';

interface SiblingLogo {
  id: string;
  templateName: string;
  layout: string;
  brandName: string;
  svgData: string;
  isFavorite: boolean;
}

export default function LogoPreviewPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [logo, setLogo] = useState<(LogoRecordDTO & { isOwner: boolean }) | null>(null);
  const [siblings, setSiblings] = useState<SiblingLogo[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [surface, setSurface] = useState<PreviewSurface>('grid');
  const [pngSize, setPngSize] = useState<PngSize>(1024);
  const [svgMode, setSvgMode] = useState<'path' | 'text'>('path');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/logos/${id}`)
      .then(async (r) => {
        if (!r.ok) {
          if (active) setNotFound(true);
          return;
        }
        const data = await r.json();
        if (active) {
          setLogo(data.logo);
          setSiblings(data.siblings || []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3200);
  }

  async function toggleFavorite() {
    if (!logo || !logo.isOwner) return;
    const next = !logo.isFavorite;
    setLogo({ ...logo, isFavorite: next });
    await fetch(`/api/logos/${logo.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isFavorite: next }),
    });
    notify(next ? 'Saved to favorites!' : 'Removed from favorites');
  }

  async function downloadAsset(url: string, fallback: string, key: string, msg: string) {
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

  if (loading) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-violet-400" />
      </div>
    );
  }

  if (notFound || !logo) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="glass-card p-10">
          <h1 className="font-display text-2xl font-bold text-white">Logo Not Found</h1>
          <p className="mt-2 text-sm text-slate-400">
            This logo may have been deleted or does not exist. Create a new brand mark in the studio.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/generator" className="btn-gradient text-sm">
              <Wand2 className="h-4 w-4" />
              Open Logo Generator
            </Link>
            <Link href="/my-logos" className="btn-glass text-sm">
              Back to My Logos
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/90 px-4 py-3 text-sm font-medium text-emerald-200 shadow-2xl backdrop-blur-xl">
          <Check className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Breadcrumb bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link href="/my-logos" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" />
          Back to My Logos
        </Link>

        <div className="flex items-center gap-2">
          {logo.isOwner && (
            <button
              type="button"
              onClick={toggleFavorite}
              className={`btn-glass !px-3.5 !py-2 text-xs ${
                logo.isFavorite ? '!border-rose-500/40 !bg-rose-500/20 !text-rose-200' : ''
              }`}
            >
              <Heart className={`h-4 w-4 ${logo.isFavorite ? 'fill-current text-rose-400' : ''}`} />
              {logo.isFavorite ? 'Favorited' : 'Favorite'}
            </button>
          )}
          <Link
            href={`/generator?brand=${encodeURIComponent(logo.brandName)}&style=${logo.style}&industry=${logo.industry}`}
            className="btn-glass !px-3.5 !py-2 text-xs"
          >
            <Sparkles className="h-4 w-4 text-violet-400" />
            Customize Similar
          </Link>
        </div>
      </div>

      {/* Main Inspector Grid */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Large Stage */}
        <div className="glass-card p-6 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="font-display text-2xl font-bold text-white">{logo.brandName}</h1>
              <p className="text-xs text-slate-400">
                {logo.templateName} • {styleLabel(logo.style)} • {industryLabel(logo.industry)}
              </p>
            </div>

            <div className="flex items-center rounded-xl border border-white/10 bg-white/[0.03] p-1 text-xs">
              {(
                [
                  { id: 'grid', label: 'Transparency Grid' },
                  { id: 'light', label: 'White Surface' },
                  { id: 'dark', label: 'Dark Surface' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSurface(s.id)}
                  className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
                    surface === s.id ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <LogoSvgCanvas svg={logo.svgData} surface={surface} className="h-[360px] sm:h-[420px]" />

          <p className="mt-3 text-center text-[11px] text-slate-500">
            Note: The grid backdrop above is strictly a live preview aid — your exported PNG and SVG files always have a
            100% pure transparent background.
          </p>
        </div>

        {/* Export & Specs Panel */}
        <div className="space-y-6 lg:col-span-4">
          <div className="glass-card space-y-5 p-6">
            <h2 className="font-display text-lg font-semibold text-white">Export Brand Assets</h2>

            {/* PNG Export */}
            <div className="rounded-xl border border-white/10 bg-black/40 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Transparent PNG
                </span>
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  RGBA Alpha
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Centered, aspect-ratio preserved, zero white background.
              </p>

              <div className="mt-3 grid grid-cols-3 gap-1.5">
                {PNG_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPngSize(sz)}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                      pngSize === sz
                        ? 'border-violet-500 bg-violet-600/25 text-white'
                        : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white'
                    }`}
                  >
                    {sz}px
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={busyKey === 'png'}
                onClick={() =>
                  downloadAsset(
                    `/api/logos/${logo.id}/png?size=${pngSize}`,
                    `${logo.brandName}-${pngSize}px.png`,
                    'png',
                    `Downloaded ${pngSize}×${pngSize} transparent PNG!`,
                  )
                }
                className="btn-gradient mt-3 w-full text-sm"
              >
                {busyKey === 'png' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Download PNG ({pngSize}×{pngSize})
              </button>
            </div>

            {/* SVG Conversion */}
            <div className="rounded-xl border border-white/10 bg-black/40 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">Vector SVG</span>
                <span className="rounded bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
                  Infinite Scale
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                True XML vector geometry for print, Figma, Illustrator, and web.
              </p>

              <div className="mt-3 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSvgMode('path')}
                  className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                    svgMode === 'path'
                      ? 'border-violet-500 bg-violet-600/25 text-white'
                      : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white'
                  }`}
                >
                  Outlined Paths
                </button>
                <button
                  type="button"
                  onClick={() => setSvgMode('text')}
                  className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                    svgMode === 'text'
                      ? 'border-violet-500 bg-violet-600/25 text-white'
                      : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white'
                  }`}
                >
                  Editable Text
                </button>
              </div>

              <button
                type="button"
                disabled={busyKey === 'svg'}
                onClick={() =>
                  downloadAsset(
                    `/api/logos/${logo.id}/svg?mode=${svgMode}`,
                    `${logo.brandName}.svg`,
                    'svg',
                    'Converted & downloaded scalable vector SVG!',
                  )
                }
                className="btn-glass mt-3 w-full text-sm"
              >
                {busyKey === 'svg' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileCode2 className="h-4 w-4 text-violet-400" />
                )}
                Convert to SVG
              </button>
            </div>
          </div>

          {/* Color & Metadata Card */}
          <div className="glass-card space-y-3 p-6 text-xs">
            <h3 className="font-display text-sm font-semibold text-white">Brand Specifications</h3>
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <span className="text-slate-400">Brand Swatches</span>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-slate-200">
                  <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: logo.primaryColor }} />
                  {logo.primaryColor}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-slate-200">
                  <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: logo.secondaryColor }} />
                  {logo.secondaryColor}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <span className="text-slate-400">Layout Architecture</span>
              <span className="capitalize text-slate-200">{logo.layout}</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <span className="text-slate-400">Native Vector Box</span>
              <span className="font-mono text-slate-200">
                {logo.width} × {logo.height}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Created</span>
              <span className="text-slate-200">{new Date(logo.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ───────────────────────────── REAL-WORLD BRAND MOCKUPS ───────────────────────────── */}
      <section className="mt-12">
        <h2 className="font-display text-xl font-bold text-white">Brand Identity in Action</h2>
        <p className="mt-1 text-xs text-slate-400">
          See how your transparent logo adapts seamlessly across print, mobile, and digital touchpoints.
        </p>

        <div className="mt-5 grid gap-6 md:grid-cols-3">
          {/* Business Card Mockup */}
          <div className="glass-card p-5">
            <div className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-300">
              <CreditCard className="h-4 w-4 text-violet-400" /> Executive Business Card
            </div>
            <div className="flex h-48 flex-col justify-between rounded-xl bg-gradient-to-br from-slate-50 to-slate-200 p-5 text-slate-900 shadow-inner">
              <div className="logo-svg-host h-20 w-44" dangerouslySetInnerHTML={{ __html: logo.svgData }} />
              <div className="flex items-end justify-between border-t border-slate-300 pt-2.5 text-[11px]">
                <div>
                  <div className="font-semibold">{logo.brandName}</div>
                  <div className="text-slate-500">{logo.description || industryLabel(logo.industry)}</div>
                </div>
                <span className="font-mono text-[10px] text-slate-500">hello@{logo.brandName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'brand'}.com</span>
              </div>
            </div>
          </div>

          {/* Website Header Mockup */}
          <div className="glass-card p-5">
            <div className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-300">
              <Globe className="h-4 w-4 text-blue-400" /> Website Navigation Bar
            </div>
            <div className="flex h-48 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-800">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                <div className="logo-svg-host h-8 w-28" dangerouslySetInnerHTML={{ __html: logo.svgData }} />
                <div className="flex items-center gap-3 text-[10px] font-medium text-slate-500">
                  <span>Products</span>
                  <span>Pricing</span>
                  <span
                    className="rounded-md px-2.5 py-1 text-white"
                    style={{ backgroundColor: logo.primaryColor }}
                  >
                    Get Started
                  </span>
                </div>
              </div>
              <div className="flex flex-1 flex-col items-center justify-center bg-slate-50 px-4 text-center">
                <div className="text-sm font-bold text-slate-900">Welcome to {logo.brandName}</div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {logo.description || 'Crafted for modern digital experiences.'}
                </div>
              </div>
            </div>
          </div>

          {/* Mobile App Tile Mockup */}
          <div className="glass-card p-5">
            <div className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-300">
              <Smartphone className="h-4 w-4 text-indigo-400" /> Mobile App Launcher
            </div>
            <div className="flex h-48 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-5">
              <div className="logo-svg-host flex h-24 w-24 items-center justify-center rounded-3xl bg-white p-3 shadow-xl">
                <div className="h-full w-full" dangerouslySetInnerHTML={{ __html: logo.svgData }} />
              </div>
              <span className="mt-2.5 text-xs font-medium text-white">{logo.brandName}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Sibling variations from the same generation */}
      {siblings.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display text-lg font-bold text-white">Other Variations from This Batch</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-3">
            {siblings.map((sib) => (
              <Link key={sib.id} href={`/logos/${sib.id}`} className="glass-card-hover p-4">
                <LogoSvgCanvas svg={sib.svgData} surface="light" className="h-40" />
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="font-medium text-white">{sib.templateName}</span>
                  <span className="capitalize text-slate-400">{sib.layout}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
