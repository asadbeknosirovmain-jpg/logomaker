'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  ExternalLink,
  FileCode2,
  Heart,
  Loader2,
  RefreshCw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  HEX_RE,
  ICON_PREFERENCES,
  INDUSTRIES,
  LIMITS,
  PALETTES,
  PNG_SIZES,
  STYLES,
  TYPOGRAPHY,
  type IconPreferenceId,
  type IndustryId,
  type PaletteId,
  type PngSize,
  type StyleId,
  type TypographyId,
} from '@/lib/engine/options';
import { LogoSvgCanvas, type PreviewSurface } from '@/components/LogoSvgCanvas';

export interface LogoRecordDTO {
  id: string;
  templateId: string;
  templateName: string;
  layout: string;
  brandName: string;
  description: string | null;
  industry: string;
  style: string;
  palette: string;
  primaryColor: string;
  secondaryColor: string;
  svgData: string;
  width: number;
  height: number;
  pngPath: string | null;
  isFavorite: boolean;
  createdAt: string;
}

function GeneratorStudio() {
  const searchParams = useSearchParams();

  const [brandName, setBrandName] = useState('');
  const [description, setDescription] = useState('');
  const [industry, setIndustry] = useState<IndustryId>('technology');
  const [style, setStyle] = useState<StyleId>('modern');
  const [palette, setPalette] = useState<PaletteId>('purple');
  const [primaryColor, setPrimaryColor] = useState('#7c3aed');
  const [secondaryColor, setSecondaryColor] = useState('#db2777');
  const [iconPreference, setIconPreference] = useState<IconPreferenceId>('auto');
  const [typography, setTypography] = useState<TypographyId>('auto');

  const [logos, setLogos] = useState<LogoRecordDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [surface, setSurface] = useState<PreviewSurface>('light');
  const [pngSize, setPngSize] = useState<PngSize>(1024);
  const [svgMode, setSvgMode] = useState<'path' | 'text'>('path');

  const [loading, setLoading] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Hydrate query presets from Home page links
  useEffect(() => {
    const qBrand = searchParams.get('brand');
    const qStyle = searchParams.get('style') as StyleId | null;
    const qInd = searchParams.get('industry') as IndustryId | null;
    const qPal = searchParams.get('palette') as PaletteId | null;

    if (qBrand) setBrandName(qBrand.slice(0, LIMITS.brandName));
    if (qStyle && STYLES.some((s) => s.id === qStyle)) setStyle(qStyle);
    if (qInd && INDUSTRIES.some((i) => i.id === qInd)) setIndustry(qInd);
    if (qPal && PALETTES.some((p) => p.id === qPal)) {
      const preset = PALETTES.find((p) => p.id === qPal)!;
      setPalette(qPal);
      setPrimaryColor(preset.primary);
      setSecondaryColor(preset.secondary);
    }
  }, [searchParams]);

  function handlePaletteSelect(id: PaletteId) {
    setPalette(id);
    const preset = PALETTES.find((p) => p.id === id);
    if (preset && id !== 'custom') {
      setPrimaryColor(preset.primary);
      setSecondaryColor(preset.secondary);
    }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }

  async function handleGenerate(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError(null);

    const trimmed = brandName.trim();
    if (!trimmed) {
      setError('Please enter your brand name.');
      return;
    }
    if (trimmed.length > LIMITS.brandName) {
      setError(`Brand name cannot exceed ${LIMITS.brandName} characters.`);
      return;
    }
    if (!HEX_RE.test(primaryColor) || !HEX_RE.test(secondaryColor)) {
      setError('Please enter valid 6-digit hex colors (e.g. #7c3aed).');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName: trimmed,
          description: description.trim(),
          industry,
          style,
          palette,
          primaryColor,
          secondaryColor,
          iconPreference,
          typography,
          count: 4,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate logos');
      }
      setLogos(data.logos || []);
      if (data.logos?.length) {
        setSelectedId(data.logos[0].id);
      }
      showToast(`Generated ${data.logos?.length || 4} unique logo variations!`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleFavorite(logo: LogoRecordDTO) {
    const nextVal = !logo.isFavorite;
    setLogos((prev) => prev.map((l) => (l.id === logo.id ? { ...l, isFavorite: nextVal } : l)));
    try {
      const res = await fetch(`/api/logos/${logo.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isFavorite: nextVal }),
      });
      if (!res.ok) throw new Error();
      showToast(nextVal ? 'Saved to favorites!' : 'Removed from favorites');
    } catch {
      setLogos((prev) => prev.map((l) => (l.id === logo.id ? { ...l, isFavorite: !nextVal } : l)));
    }
  }

  async function triggerDownload(url: string, fallbackName: string, key: string, successMsg: string) {
    setDownloadingKey(key);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const cd = res.headers.get('Content-Disposition') || '';
      const match = /filename="([^"]+)"/.exec(cd);
      const filename = match?.[1] || fallbackName;

      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
      showToast(successMsg);
    } catch (err) {
      setError((err as Error).message || 'Export failed');
    } finally {
      setDownloadingKey(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">Logo Generator Studio</h1>
          <p className="mt-1 text-sm text-slate-400">
            Configure your brand details on the left and receive 4 distinct vector logo designs with transparent PNG &
            SVG export.
          </p>
        </div>

        {/* Surface & export toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-white/10 bg-white/[0.03] p-1 text-xs">
            {(
              [
                { id: 'light', label: 'White Card' },
                { id: 'grid', label: 'Alpha Grid' },
                { id: 'dark', label: 'Dark Card' },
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

          <select
            aria-label="PNG Export Resolution"
            value={pngSize}
            onChange={(e) => setPngSize(Number(e.target.value) as PngSize)}
            className="rounded-xl border border-white/10 bg-black/70 px-3 py-2 text-xs font-medium text-slate-200 outline-none focus:border-violet-500"
          >
            {PNG_SIZES.map((sz) => (
              <option key={sz} value={sz}>
                PNG {sz}×{sz}px
              </option>
            ))}
          </select>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/90 px-4 py-3 text-sm font-medium text-emerald-200 shadow-2xl backdrop-blur-xl">
          <Check className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* ───────────────────────────── LEFT: INPUT FORM ───────────────────────────── */}
        <form onSubmit={handleGenerate} className="glass-card space-y-6 p-6 lg:col-span-5">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Brand Name */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="brandName" className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Brand Name <span className="text-rose-400">*</span>
              </label>
              <span className="text-[11px] text-slate-500">
                {brandName.length}/{LIMITS.brandName}
              </span>
            </div>
            <input
              id="brandName"
              type="text"
              required
              maxLength={LIMITS.brandName}
              placeholder="e.g. NovaPulse, Roast & Co, Aurelia"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="input-dark"
            />
          </div>

          {/* Brand Description */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="description" className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Tagline / Brand Description
              </label>
              <span className="text-[11px] text-slate-500">
                {description.length}/{LIMITS.description}
              </span>
            </div>
            <input
              id="description"
              type="text"
              maxLength={LIMITS.description}
              placeholder="e.g. Next-Gen Cloud Security (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-dark"
            />
          </div>

          {/* Industry */}
          <div>
            <label htmlFor="industry" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Industry / Category
            </label>
            <select
              id="industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value as IndustryId)}
              className="input-dark"
            >
              {INDUSTRIES.map((ind) => (
                <option key={ind.id} value={ind.id} className="bg-[#0b0c14]">
                  {ind.emoji} {ind.label}
                </option>
              ))}
            </select>
          </div>

          {/* Logo Style */}
          <div>
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-300">Logo Style</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
              {STYLES.map((s) => {
                const active = style === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStyle(s.id)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                      active
                        ? 'border-violet-500 bg-violet-600/20 text-white shadow-sm shadow-violet-500/20'
                        : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/25 hover:bg-white/[0.05]'
                    }`}
                  >
                    <span className="text-sm">{s.emoji}</span>
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{s.label}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Palette */}
          <div>
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Color Palette
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
              {PALETTES.map((p) => {
                const active = palette === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePaletteSelect(p.id)}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition ${
                      active
                        ? 'border-violet-500 bg-violet-600/20 text-white'
                        : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span className="flex shrink-0 -space-x-1">
                      <span
                        className="inline-block h-4 w-4 rounded-full ring-1 ring-white/30"
                        style={{ backgroundColor: p.id === 'custom' ? primaryColor : p.primary }}
                      />
                      <span
                        className="inline-block h-4 w-4 rounded-full ring-1 ring-white/30"
                        style={{ backgroundColor: p.id === 'custom' ? secondaryColor : p.secondary }}
                      />
                    </span>
                    <span className="truncate font-medium">{p.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Primary & Secondary Custom Color Pickers (always editable, switches palette to custom if tweaked) */}
            <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-black/40 p-3">
              <div>
                <label htmlFor="primaryColor" className="mb-1 block text-[11px] font-medium text-slate-400">
                  Primary Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="primaryColor"
                    type="color"
                    value={HEX_RE.test(primaryColor) ? primaryColor : '#7c3aed'}
                    onChange={(e) => {
                      setPrimaryColor(e.target.value);
                      setPalette('custom');
                    }}
                    className="h-8 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    maxLength={7}
                    onChange={(e) => {
                      setPrimaryColor(e.target.value);
                      setPalette('custom');
                    }}
                    className="input-dark !px-2.5 !py-1.5 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="secondaryColor" className="mb-1 block text-[11px] font-medium text-slate-400">
                  Secondary Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="secondaryColor"
                    type="color"
                    value={HEX_RE.test(secondaryColor) ? secondaryColor : '#3b82f6'}
                    onChange={(e) => {
                      setSecondaryColor(e.target.value);
                      setPalette('custom');
                    }}
                    className="h-8 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    value={secondaryColor}
                    maxLength={7}
                    onChange={(e) => {
                      setSecondaryColor(e.target.value);
                      setPalette('custom');
                    }}
                    className="input-dark !px-2.5 !py-1.5 font-mono text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Icon Preference & Typography */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div>
              <label htmlFor="iconPref" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Icon Preference
              </label>
              <select
                id="iconPref"
                value={iconPreference}
                onChange={(e) => setIconPreference(e.target.value as IconPreferenceId)}
                className="input-dark"
              >
                {ICON_PREFERENCES.map((ic) => (
                  <option key={ic.id} value={ic.id} className="bg-[#0b0c14]">
                    {ic.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="typography" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Typography
              </label>
              <select
                id="typography"
                value={typography}
                onChange={(e) => setTypography(e.target.value as TypographyId)}
                className="input-dark"
              >
                {TYPOGRAPHY.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#0b0c14]">
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-gradient w-full !py-3.5 text-sm">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating 4 Unique Variations...
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                {logos.length > 0 ? 'Regenerate Logos' : 'Generate Logos'}
              </>
            )}
          </button>
        </form>

        {/* ───────────────────────────── RIGHT: LOGO PREVIEWS GALLERY ───────────────────────────── */}
        <div className="lg:col-span-7">
          {loading && logos.length === 0 ? (
            <div className="grid gap-6 sm:grid-cols-2">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="glass-card animate-pulse p-5">
                  <div className="h-56 rounded-xl bg-white/5" />
                  <div className="mt-4 h-4 w-1/2 rounded bg-white/10" />
                  <div className="mt-4 flex gap-2">
                    <div className="h-10 flex-1 rounded-xl bg-white/10" />
                    <div className="h-10 flex-1 rounded-xl bg-white/10" />
                  </div>
                </div>
              ))}
            </div>
          ) : logos.length === 0 ? (
            <div className="glass-card flex min-h-[540px] flex-col items-center justify-center p-10 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600/20 to-blue-600/20 ring-1 ring-violet-500/30">
                <Sparkles className="h-8 w-8 text-violet-400" />
              </div>
              <h2 className="mt-5 font-display text-xl font-semibold text-white">Your Logo Gallery Awaits</h2>
              <p className="mt-2 max-w-md text-sm text-slate-400">
                Enter your brand name on the left and click <strong className="text-slate-200">Generate Logos</strong>{' '}
                to create 4 structurally distinct vector concepts with instant transparent PNG and SVG downloads.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2 text-xs text-slate-400">
                {['NovaPulse', 'Aurelia', 'KitsuneGG', 'Verdant'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setBrandName(sample)}
                    className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 hover:border-violet-400/50 hover:text-white"
                  >
                    Try “{sample}”
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Top bar above generated variations */}
              <div className="glass-card flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div className="text-xs text-slate-300">
                  Showing <strong className="text-white">{logos.length} variations</strong> for{' '}
                  <strong className="text-violet-300">{logos[0]?.brandName}</strong> • Click any card to select
                </div>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span>SVG Mode:</span>
                    <select
                      value={svgMode}
                      onChange={(e) => setSvgMode(e.target.value as 'path' | 'text')}
                      className="rounded-lg border border-white/10 bg-black/70 px-2 py-1 text-xs text-slate-200 outline-none"
                    >
                      <option value="path">Vector Paths (Universal)</option>
                      <option value="text">Editable Text</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleGenerate()}
                    disabled={loading}
                    className="btn-glass !px-3 !py-1.5 text-xs"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                    New Batch
                  </button>
                </div>
              </div>

              {/* 4 Logo Cards */}
              <div className="grid gap-6 sm:grid-cols-2">
                {logos.map((logo, idx) => {
                  const isSelected = selectedId === logo.id;
                  const pngBusy = downloadingKey === `png-${logo.id}`;
                  const svgBusy = downloadingKey === `svg-${logo.id}`;

                  return (
                    <div
                      key={logo.id}
                      onClick={() => setSelectedId(logo.id)}
                      className={`glass-card cursor-pointer p-5 transition-all duration-200 ${
                        isSelected
                          ? 'border-violet-500 ring-2 ring-violet-500/30 bg-white/[0.055]'
                          : 'hover:border-white/25'
                      }`}
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-violet-500/20 px-2 py-0.5 text-[11px] font-semibold text-violet-300">
                            #{idx + 1}
                          </span>
                          <span className="truncate text-xs font-medium text-slate-300">{logo.templateName}</span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            title={logo.isFavorite ? 'Remove favorite' : 'Save as favorite'}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(logo);
                            }}
                            className={`rounded-lg border p-1.5 transition ${
                              logo.isFavorite
                                ? 'border-rose-500/40 bg-rose-500/20 text-rose-400'
                                : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                            }`}
                          >
                            <Heart className={`h-4 w-4 ${logo.isFavorite ? 'fill-current' : ''}`} />
                          </button>
                          <Link
                            href={`/logos/${logo.id}`}
                            title="Open full Logo Preview & Mockups"
                            onClick={(e) => e.stopPropagation()}
                            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-400 transition hover:text-white"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                        </div>
                      </div>

                      <LogoSvgCanvas svg={logo.svgData} surface={surface} className="h-56" />

                      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="capitalize">Layout: {logo.layout}</span>
                        <span>Transparent {pngSize}×{pngSize} PNG</span>
                      </div>

                      {/* Export buttons: Download PNG & separate Convert to SVG */}
                      <div className="mt-4 grid grid-cols-2 gap-2.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          disabled={pngBusy}
                          onClick={() =>
                            triggerDownload(
                              `/api/logos/${logo.id}/png?size=${pngSize}`,
                              `${logo.brandName}-${pngSize}px.png`,
                              `png-${logo.id}`,
                              `Downloaded transparent ${pngSize}×${pngSize} PNG!`,
                            )
                          }
                          className="btn-gradient !px-3 !py-2.5 text-xs"
                        >
                          {pngBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                          Download PNG
                        </button>

                        <button
                          type="button"
                          disabled={svgBusy}
                          onClick={() =>
                            triggerDownload(
                              `/api/logos/${logo.id}/svg?mode=${svgMode}`,
                              `${logo.brandName}.svg`,
                              `svg-${logo.id}`,
                              'Converted & downloaded scalable vector SVG!',
                            )
                          }
                          className="btn-glass !px-3 !py-2.5 text-xs"
                        >
                          {svgBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FileCode2 className="h-3.5 w-3.5 text-violet-400" />
                          )}
                          Convert to SVG
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function GeneratorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
        </div>
      }
    >
      <GeneratorStudio />
    </Suspense>
  );
}
