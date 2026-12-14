import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { attachSessionCookie, getSessionUser } from '@/lib/session';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  try {
    const { user, sessionId, isNewCookie } = await getSessionUser();
    const { searchParams } = new URL(req.url);
    const favoriteOnly = searchParams.get('favorite') === 'true';
    const style = searchParams.get('style') || undefined;
    const q = searchParams.get('q')?.trim() || undefined;

    const where = {
      userId: user.id,
      ...(favoriteOnly ? { isFavorite: true } : {}),
      ...(style && style !== 'all' ? { style } : {}),
      ...(q ? { brandName: { contains: q } } : {}),
    };

    const [logos, totalCount, generationsCount] = await Promise.all([
      prisma.logo.findMany({
        where,
        include: { template: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.logo.count({ where: { userId: user.id } }),
      prisma.generationHistory.count({ where: { userId: user.id } }),
    ]);

    const res = NextResponse.json({
      logos: logos.map((l) => ({
        id: l.id,
        templateId: l.templateId,
        templateName: l.template.name,
        layout: l.template.layout,
        brandName: l.brandName,
        description: l.description,
        industry: l.industry,
        style: l.style,
        palette: l.palette,
        primaryColor: l.primaryColor,
        secondaryColor: l.secondaryColor,
        svgData: l.svgData,
        width: l.width,
        height: l.height,
        pngPath: l.pngPath,
        isFavorite: l.isFavorite,
        createdAt: l.createdAt,
      })),
      stats: {
        totalLogos: totalCount,
        totalGenerations: generationsCount,
      },
    });

    return isNewCookie ? attachSessionCookie(res, sessionId) : res;
  } catch (err) {
    console.error('[GET /api/logos]', err);
    return NextResponse.json({ error: 'Failed to load logos' }, { status: 500 });
  }
}
