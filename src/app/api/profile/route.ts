import { NextResponse } from 'next/server';
import { z } from 'zod';
import { issueTelegramLinkCode } from '@/lib/logo-service';
import { prisma } from '@/lib/prisma';
import { attachSessionCookie, getSessionUser } from '@/lib/session';

export const runtime = 'nodejs';

const UpdateProfileSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  email: z.union([z.string().trim().email(), z.literal('')]).optional(),
  language: z.enum(['en', 'uz']).optional(),
  action: z.enum(['update', 'linkCode']).optional().default('update'),
});

export async function GET() {
  try {
    const { user, sessionId, isNewCookie } = await getSessionUser();

    const [totalLogos, favoriteLogos, totalGenerations, recentHistory] = await Promise.all([
      prisma.logo.count({ where: { userId: user.id } }),
      prisma.logo.count({ where: { userId: user.id, isFavorite: true } }),
      prisma.generationHistory.count({ where: { userId: user.id } }),
      prisma.generationHistory.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    const res = NextResponse.json({
      user: {
        id: user.id,
        name: user.name || 'Brand Creator',
        username: user.username,
        email: user.email || '',
        language: user.language,
        telegramConnected: Boolean(user.telegramId),
        telegramId: user.telegramId,
        linkCode: user.linkCode && user.linkCodeExpiry && user.linkCodeExpiry > new Date() ? user.linkCode : null,
        linkCodeExpiry: user.linkCodeExpiry,
        createdAt: user.createdAt,
      },
      stats: {
        totalLogos,
        favoriteLogos,
        totalGenerations,
      },
      recentHistory,
    });

    return isNewCookie ? attachSessionCookie(res, sessionId) : res;
  } catch (err) {
    console.error('[GET /api/profile]', err);
    return NextResponse.json({ error: 'Failed to load user profile' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { user } = await getSessionUser();
    const body = UpdateProfileSchema.parse(await req.json());

    if (body.action === 'linkCode') {
      const code = await issueTelegramLinkCode(user.id);
      return NextResponse.json({ linkCode: code });
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.email !== undefined ? { email: body.email || null } : {}),
        ...(body.language !== undefined ? { language: body.language } : {}),
      },
    });

    return NextResponse.json({
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email || '',
        language: updated.language,
        telegramConnected: Boolean(updated.telegramId),
      },
    });
  } catch (err) {
    console.error('[PATCH /api/profile]', err);
    return NextResponse.json({ error: 'Invalid profile data' }, { status: 400 });
  }
}
