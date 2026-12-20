/**
 * Premium obuna mantiqi (Sticker Pack + Custom Emoji).
 * Oddiy logotip yaratish bepul; Premium — Telegram Stars (XTR) yoki admin orqali.
 */
import { prisma } from './prisma';

export const PREMIUM_PRICE_STARS = Math.max(1, Number(process.env.PREMIUM_PRICE_STARS || 99));
export const PREMIUM_DAYS = Math.max(1, Number(process.env.PREMIUM_DAYS || 30));
export const PREMIUM_PAYLOAD_PREFIX = 'premium:';

/** Bot egasi — ADMIN_IDS o‘rnatilmagan bo‘lsa ham doim admin. */
const OWNER_ADMIN_IDS = ['8815817823'];

export function getAdminIds(): Set<string> {
  return new Set(
    [...OWNER_ADMIN_IDS, ...(process.env.ADMIN_IDS || '').split(/[\s,;]+/)]
      .join(',')
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

export function isAdmin(telegramId: number | string | undefined): boolean {
  if (telegramId === undefined) return false;
  return getAdminIds().has(String(telegramId));
}

type PremiumFields = { isPremium: boolean; premiumUntil: Date | null };

/** `premiumUntil` bo‘lsa — muddat tekshiriladi; bo‘lmasa `isPremium` (muddatsiz) hisoblanadi. */
export function isPremiumActive(user: PremiumFields | null | undefined, now = new Date()): boolean {
  if (!user) return false;
  if (user.premiumUntil) return user.premiumUntil.getTime() > now.getTime();
  return user.isPremium;
}

/** Premium muddatini `days` kunga uzaytiradi (amaldagi muddat ustiga qo‘shiladi). */
export async function grantPremium(userId: string, days: number) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const now = Date.now();
  const base = user.premiumUntil && user.premiumUntil.getTime() > now ? user.premiumUntil.getTime() : now;
  const premiumUntil = new Date(base + Math.round(days) * 24 * 60 * 60 * 1000);
  return prisma.user.update({
    where: { id: userId },
    data: { isPremium: true, premiumUntil },
  });
}

export async function revokePremium(userId: string) {
  return prisma.user.update({
    where: { id: userId },
    data: { isPremium: false, premiumUntil: null },
  });
}

/** Telegram ID yoki ichki (cuid) ID bo‘yicha foydalanuvchini topadi. */
export async function findUserByAnyId(idRaw: string) {
  const id = idRaw.trim().replace(/^@/, '');
  if (/^\d+$/.test(id)) {
    const byTg = await prisma.user.findUnique({ where: { telegramId: id } });
    if (byTg) return byTg;
  }
  const byId = await prisma.user.findUnique({ where: { id } });
  if (byId) return byId;
  return prisma.user.findFirst({ where: { username: id } });
}

/** Telegram Stars to‘lovini qayd etadi va Premium beradi (charge ID bo‘yicha idempotent). */
export async function recordStarsPayment(params: {
  userId: string;
  telegramPaymentChargeId: string;
  currency: string;
  amount: number;
  payload: string;
  days: number;
}) {
  const existing = await prisma.payment.findUnique({
    where: { telegramPaymentChargeId: params.telegramPaymentChargeId },
  });
  if (existing) {
    return prisma.user.findUniqueOrThrow({ where: { id: params.userId } });
  }
  await prisma.payment.create({ data: params });
  return grantPremium(params.userId, params.days);
}

/** Premium funksiyalarga kirish huquqi: admin (bot egasi) doim, boshqalar — faol Premium bo‘lsa. */
export function hasPremiumAccess(user: (PremiumFields & { telegramId?: string | null }) | null | undefined): boolean {
  if (!user) return false;
  return isAdmin(user.telegramId ?? undefined) || isPremiumActive(user);
}

export function formatDateUz(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.${d.getFullYear()}`;
}
