'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  FolderHeart,
  Heart,
  History,
  KeyRound,
  Loader2,
  Save,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { industryLabel, styleLabel } from '@/lib/engine/options';

interface ProfileResponse {
  user: {
    id: string;
    name: string;
    username: string | null;
    email: string;
    language: 'en' | 'uz';
    telegramConnected: boolean;
    telegramId: string | null;
    linkCode: string | null;
    createdAt: string;
  };
  stats: {
    totalLogos: number;
    favoriteLogos: number;
    totalGenerations: number;
  };
  recentHistory: {
    id: string;
    source: string;
    brandName: string;
    industry: string;
    style: string;
    palette: string;
    createdAt: string;
  }[];
}

export default function ProfilePage() {
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [language, setLanguage] = useState<'en' | 'uz'>('en');

  const [saving, setSaving] = useState(false);
  const [issuingCode, setIssuingCode] = useState(false);
  const [linkCode, setLinkCode] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3200);
  }

  useEffect(() => {
    fetch('/api/profile')
      .then((r) => r.json())
      .then((d: ProfileResponse) => {
        setData(d);
        setName(d.user?.name || '');
        setEmail(d.user?.email || '');
        setLanguage(d.user?.language === 'uz' ? 'uz' : 'en');
        setLinkCode(d.user?.linkCode || null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update', name, email, language }),
      });
      if (res.ok) {
        notify('Profile updated successfully!');
      } else {
        notify('Please enter a valid name and email.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerateLinkCode() {
    setIssuingCode(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'linkCode' }),
      });
      const out = await res.json();
      if (res.ok && out.linkCode) {
        setLinkCode(out.linkCode);
        notify('Generated 15-minute Telegram sync code!');
      }
    } finally {
      setIssuingCode(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/90 px-4 py-3 text-sm font-medium text-emerald-200 shadow-2xl backdrop-blur-xl">
          <Check className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 shadow-lg shadow-violet-600/30">
            <UserIcon className="h-7 w-7 text-white" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">{name || 'Brand Creator'}</h1>
            <p className="text-xs text-slate-400">
              Member since {new Date(data.user.createdAt).toLocaleDateString()} • ID: {data.user.id.slice(0, 10)}…
            </p>
          </div>
        </div>
        <Link href="/my-logos" className="btn-glass text-sm">
          <FolderHeart className="h-4 w-4 text-violet-400" />
          View My Logos
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-5 sm:grid-cols-3">
        <div className="glass-card flex items-center gap-4 p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <div className="font-display text-2xl font-bold text-white">{data.stats.totalLogos}</div>
            <div className="text-xs text-slate-400">Generated Logos</div>
          </div>
        </div>

        <div className="glass-card flex items-center gap-4 p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
            <Heart className="h-6 w-6" />
          </div>
          <div>
            <div className="font-display text-2xl font-bold text-white">{data.stats.favoriteLogos}</div>
            <div className="text-xs text-slate-400">Saved Favorites</div>
          </div>
        </div>

        <div className="glass-card flex items-center gap-4 p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
            <History className="h-6 w-6" />
          </div>
          <div>
            <div className="font-display text-2xl font-bold text-white">{data.stats.totalGenerations}</div>
            <div className="text-xs text-slate-400">Generation Batches</div>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Profile Settings Form */}
        <form onSubmit={handleSaveProfile} className="glass-card space-y-5 p-6 lg:col-span-6">
          <h2 className="font-display text-lg font-semibold text-white">Profile Preferences</h2>

          <div>
            <label htmlFor="profileName" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Display Name
            </label>
            <input
              id="profileName"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              required
              className="input-dark"
            />
          </div>

          <div>
            <label htmlFor="profileEmail" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Email Address (Optional)
            </label>
            <input
              id="profileEmail"
              type="email"
              placeholder="founder@yourbrand.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-dark"
            />
          </div>

          <div>
            <label htmlFor="profileLang" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Preferred Language
            </label>
            <select
              id="profileLang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'en' | 'uz')}
              className="input-dark"
            >
              <option value="en" className="bg-[#0b0c14]">English</option>
              <option value="uz" className="bg-[#0b0c14]">O‘zbek tili (Uzbek)</option>
            </select>
          </div>

          <button type="submit" disabled={saving} className="btn-gradient text-sm">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Profile
          </button>
        </form>

        {/* Telegram Account Sync */}
        <div className="glass-card space-y-5 p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Telegram Bot Synchronization</h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                data.user.telegramConnected
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              {data.user.telegramConnected ? 'Connected' : 'Not Linked'}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-slate-400">
            Link your Web Studio profile with our Uzbek Telegram Bot so logos generated in Telegram appear in{' '}
            <strong className="text-slate-200">My Logos</strong> on the web—and vice versa.
          </p>

          {data.user.telegramConnected ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
              <div className="flex items-center gap-2 font-semibold">
                <Bot className="h-4 w-4" /> Telegram ID: {data.user.telegramId}
              </div>
              <p className="mt-1 text-emerald-300/80">
                Your web session and Telegram bot history share the exact same workspace.
              </p>
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-white/10 bg-black/40 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">One-Time Sync Command</span>
                <button
                  type="button"
                  disabled={issuingCode}
                  onClick={handleGenerateLinkCode}
                  className="btn-glass !px-3 !py-1.5 text-xs"
                >
                  {issuingCode ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5 text-violet-400" />}
                  {linkCode ? 'Refresh Code' : 'Generate Sync Code'}
                </button>
              </div>

              {linkCode && (
                <div className="flex items-center justify-between rounded-lg border border-violet-500/30 bg-violet-950/30 px-4 py-3">
                  <code className="font-mono text-sm font-bold text-violet-200">/link {linkCode}</code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`/link ${linkCode}`);
                      notify('Copied command to clipboard!');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-white"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
              )}

              <p className="text-[11px] text-slate-500">
                Send <code className="text-slate-300">/link CODE</code> to the LogoMaker Telegram bot within 15 minutes
                to merge your logo libraries.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Recent Generation History */}
      <div className="glass-card mt-8 p-6">
        <h2 className="font-display text-lg font-semibold text-white">Recent Generation History</h2>
        {data.recentHistory.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">
            No generation batches recorded yet. Head over to the{' '}
            <Link href="/generator" className="text-violet-400 underline">
              Logo Generator
            </Link>{' '}
            to create your first batch!
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="pb-2.5 font-medium">Brand Name</th>
                  <th className="pb-2.5 font-medium">Industry</th>
                  <th className="pb-2.5 font-medium">Style</th>
                  <th className="pb-2.5 font-medium">Source</th>
                  <th className="pb-2.5 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {data.recentHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="py-3 font-semibold text-white">{h.brandName}</td>
                    <td className="py-3">{industryLabel(h.industry)}</td>
                    <td className="py-3">{styleLabel(h.style)}</td>
                    <td className="py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                          h.source === 'telegram'
                            ? 'bg-blue-500/20 text-blue-300'
                            : 'bg-violet-500/20 text-violet-300'
                        }`}
                      >
                        {h.source}
                      </span>
                    </td>
                    <td className="py-3 text-slate-400">{new Date(h.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
