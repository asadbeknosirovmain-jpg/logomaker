import { prisma } from './prisma';

/** Admin panel uchun ma’lumotlar: statistika, foydalanuvchilar, to‘lovlar, xabar yuborish ro‘yxati. */

function startOfToday(now = new Date()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d;
}

export interface AdminStats {
  usersTotal: number;
  usersTelegram: number;
  usersToday: number;
  usersWeek: number;
  logosTotal: number;
  logosToday: number;
  premiumActive: number;
  paymentsTotal: number;
  starsTotal: number;
  starsWeek: number;
}

export async function getAdminStats(now = new Date()): Promise<AdminStats> {
  const today = startOfToday(now);
  const week = new Date(now.getTime() - 7 * 86400000);
  const premiumWhere = {
    isPremium: true,
    OR: [{ premiumUntil: null }, { premiumUntil: { gt: now } }],
  };
  const [usersTotal, usersTelegram, usersToday, usersWeek, logosTotal, logosToday, premiumActive, pay, payWeek] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { telegramId: { not: null } } }),
      prisma.user.count({ where: { createdAt: { gte: today } } }),
      prisma.user.count({ where: { createdAt: { gte: week } } }),
      prisma.logo.count(),
      prisma.logo.count({ where: { createdAt: { gte: today } } }),
      prisma.user.count({ where: premiumWhere }),
      prisma.payment.aggregate({ _count: { _all: true }, _sum: { amount: true }, where: { currency: 'XTR' } }),
      prisma.payment.aggregate({ _sum: { amount: true }, where: { currency: 'XTR', createdAt: { gte: week } } }),
    ]);
  return {
    usersTotal,
    usersTelegram,
    usersToday,
    usersWeek,
    logosTotal,
    logosToday,
    premiumActive,
    paymentsTotal: pay._count._all,
    starsTotal: pay._sum.amount ?? 0,
    starsWeek: payWeek._sum.amount ?? 0,
  };
}

export const ADMIN_PAGE_SIZE = 8;

export async function listUsersPage(page: number) {
  const [total, users] = await Promise.all([
    prisma.user.count(),
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      skip: page * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      include: { _count: { select: { logos: true } } },
    }),
  ]);
  return { total, users, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) };
}

export async function getUserCard(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    include: {
      _count: { select: { logos: true, payments: true } },
      payments: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });
}

export async function listRecentPayments(limit = 10) {
  return prisma.payment.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { user: { select: { name: true, username: true, telegramId: true } } },
  });
}

/** Botga /start yuborgan barcha foydalanuvchilarning Telegram ID lari (xabar yuborish uchun). */
export async function listBroadcastTargets(): Promise<string[]> {
  const rows = await prisma.user.findMany({
    where: { telegramId: { not: null } },
    select: { telegramId: true },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map((r) => r.telegramId!).filter(Boolean);
}
