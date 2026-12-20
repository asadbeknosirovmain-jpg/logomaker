/**
 * Logotip → stiker aktivlari + tashqi sticker bot bilan integratsiya (ixtiyoriy hook).
 *
 * Uch xil uzatish usuli:
 *  1. Deep-link:   https://t.me/<STICKER_BOT_USERNAME>?start=logo_<id>
 *                  (tashqi bot `logo_<id>` ni olib, REST endpointdan WEBP ni yuklab oladi)
 *  2. REST API:    GET {WEB_URL}/api/logos/<id>/sticker?type=sticker|emoji&border=none|white|neon
 *                  (STICKER_API_KEY o‘rnatilgan bo‘lsa — `x-api-key` header yoki `?key=` talab qilinadi)
 *  3. Webhook:     POST STICKER_WEBHOOK_URL  — JSON (base64 WEBP) + `X-LogoMaker-Signature` (HMAC-SHA256)
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { renderStickerArt } from './engine';
import { getStorageRoot, type StoredLogoPayload } from './export';
import { prisma } from './prisma';
import { renderCustomEmojiWebp, renderStickerWebp, type StickerBorder } from './sticker';

/** sticker — to‘liq logotip; icon — faqat belgi; badge — dumaloq brend badge; emoji — 100×100 belgi */
export type StickerKind = 'sticker' | 'icon' | 'badge' | 'emoji';

export function parseStickerKind(v: string | null | undefined): StickerKind {
  if (v === 'icon' || v === 'i') return 'icon';
  if (v === 'badge' || v === 'b') return 'badge';
  if (v === 'emoji' || v === 'e') return 'emoji';
  return 'sticker';
}

/** Logo yozuvidan stiker uchun manba SVG ni oladi (icon/badge — qayta render, aks holda asl logo). */
function stickerSourceSvg(logo: { params: string; svgData: string }, kind: StickerKind): string {
  if (kind === 'sticker') return logo.svgData;
  try {
    const parsed = JSON.parse(logo.params) as StoredLogoPayload;
    if (parsed?.input && parsed?.variant) {
      return renderStickerArt(parsed.input, parsed.variant, kind === 'badge' ? 'badge' : 'icon');
    }
  } catch {
    /* eski yozuv — asl logodan foydalanamiz */
  }
  return logo.svgData;
}

export function parseBorder(v: string | null | undefined): StickerBorder {
  if (v === 'white' || v === 'w') return 'white';
  if (v === 'neon' || v === 'g' || v === 'n') return 'neon';
  return 'none';
}

/** Logotip uchun stiker/emoji WEBP ni render qiladi va diskda keshlaydi. */
export async function getLogoStickerAsset(logoId: string, kind: StickerKind, border: StickerBorder = 'none') {
  const logo = await prisma.logo.findUnique({ where: { id: logoId } });
  if (!logo) return null;

  const dir = path.join(getStorageRoot(), 'stickers');
  await fs.mkdir(dir, { recursive: true });
  const suffix = kind === 'emoji' ? 'emoji-100' : `${kind}-512-${border}`;
  const file = path.join(dir, `${logo.id}-${suffix}-v2.webp`);

  try {
    const cached = await fs.readFile(file);
    if (cached.length > 100) return { logo, buffer: cached };
  } catch {
    /* kesh yo‘q */
  }

  const source = stickerSourceSvg(logo, kind);
  const buffer =
    kind === 'emoji'
      ? await renderCustomEmojiWebp(source)
      : await renderStickerWebp(source, { border, neonColor: logo.primaryColor });
  await fs.writeFile(file, buffer);
  return { logo, buffer };
}

export function externalStickerBot(): string | null {
  const u = (process.env.STICKER_BOT_USERNAME || '').trim().replace(/^@/, '');
  return /^[A-Za-z0-9_]{5,32}$/.test(u) ? u : null;
}

/** Tashqi sticker botga deep-link (start parametri <= 64 belgi, [A-Za-z0-9_-]). */
export function externalStickerDeepLink(logoId: string): string | null {
  const bot = externalStickerBot();
  if (!bot) return null;
  const param = `logo_${logoId}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
  return `https://t.me/${bot}?start=${param}`;
}

export function signPayload(body: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

/** REST endpoint uchun API kalitini tekshiradi (kalit o‘rnatilmagan bo‘lsa — ochiq). */
export function checkStickerApiKey(provided: string | null | undefined): boolean {
  const key = process.env.STICKER_API_KEY?.trim();
  if (!key) return true;
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(key);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Tayyor 512×512 WEBP ni tashqi webhookga yuboradi (STICKER_WEBHOOK_URL bo‘lmasa — o‘tkazib yuboradi). */
export async function pushStickerToWebhook(params: {
  logoId: string;
  telegramUserId?: string | null;
  border?: StickerBorder;
}): Promise<{ sent: boolean; status?: number }> {
  const url = process.env.STICKER_WEBHOOK_URL?.trim();
  if (!url) return { sent: false };
  const asset = await getLogoStickerAsset(params.logoId, 'sticker', params.border ?? 'white');
  if (!asset) return { sent: false };

  const body = JSON.stringify({
    event: 'logo.sticker.ready',
    logoId: asset.logo.id,
    brandName: asset.logo.brandName,
    telegramUserId: params.telegramUserId ?? null,
    format: 'webp',
    width: 512,
    height: 512,
    bytes: asset.buffer.length,
    webpBase64: asset.buffer.toString('base64'),
    createdAt: new Date().toISOString(),
  });
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const secret = process.env.STICKER_WEBHOOK_SECRET?.trim();
  if (secret) headers['X-LogoMaker-Signature'] = `sha256=${signPayload(body, secret)}`;

  const res = await fetch(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(15_000) });
  return { sent: res.ok, status: res.status };
}
