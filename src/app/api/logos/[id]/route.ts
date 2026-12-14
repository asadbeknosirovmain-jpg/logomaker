import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { attachSessionCookie, getSessionUser } from '@/lib/session';

export const runtime = 'nodejs';

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { user, sessionId, isNewCookie } = await getSessionUser();

    const logo = await prisma.logo.findUnique({
      where: { id },
      include: { template: true },
    });

    if (!logo) {
      return NextResponse.json({ error: 'Logo not found' }, { status: 404 });
    }

    const siblings = logo.generationId
      ? await prisma.logo.findMany({
          where: { generationId: logo.generationId, NOT: { id: logo.id } },
          include: { template: true },
          orderBy: { createdAt: 'asc' },
        })
      : [];

    const res = NextResponse.json({
      logo: {
        id: logo.id,
        isOwner: logo.userId === user.id,
        templateId: logo.templateId,
        templateName: logo.template.name,
        layout: logo.template.layout,
        brandName: logo.brandName,
        description: logo.description,
        industry: logo.industry,
        style: logo.style,
        palette: logo.palette,
        primaryColor: logo.primaryColor,
        secondaryColor: logo.secondaryColor,
        svgData: logo.svgData,
        width: logo.width,
        height: logo.height,
        pngPath: logo.pngPath,
        isFavorite: logo.isFavorite,
        createdAt: logo.createdAt,
      },
      siblings: siblings.map((s) => ({
        id: s.id,
        templateName: s.template.name,
        layout: s.template.layout,
        brandName: s.brandName,
        svgData: s.svgData,
        isFavorite: s.isFavorite,
      })),
    });

    return isNewCookie ? attachSessionCookie(res, sessionId) : res;
  } catch (err) {
    console.error('[GET /api/logos/[id]]', err);
    return NextResponse.json({ error: 'Failed to load logo' }, { status: 500 });
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { user } = await getSessionUser();
    const existing = await prisma.logo.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return NextResponse.json({ error: 'Logo not found' }, { status: 404 });
    }

    const body = (await req.json()) as { isFavorite?: boolean };
    const updated = await prisma.logo.update({
      where: { id },
      data: {
        isFavorite: typeof body.isFavorite === 'boolean' ? body.isFavorite : !existing.isFavorite,
      },
    });

    return NextResponse.json({ id: updated.id, isFavorite: updated.isFavorite });
  } catch (err) {
    console.error('[PATCH /api/logos/[id]]', err);
    return NextResponse.json({ error: 'Failed to update logo' }, { status: 500 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { user } = await getSessionUser();
    const existing = await prisma.logo.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return NextResponse.json({ error: 'Logo not found' }, { status: 404 });
    }

    await prisma.logo.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error('[DELETE /api/logos/[id]]', err);
    return NextResponse.json({ error: 'Failed to delete logo' }, { status: 500 });
  }
}
