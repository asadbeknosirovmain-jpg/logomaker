import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { checkRateLimit, createLogoGeneration } from '@/lib/logo-service';
import { attachSessionCookie, getSessionUser } from '@/lib/session';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const { user, sessionId, isNewCookie } = await getSessionUser();

    const rl = checkRateLimit(`web:${user.id}`);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${rl.retryAfterSec}s before generating again.` },
        { status: 429 },
      );
    }

    const body = await req.json();
    const { history, logos } = await createLogoGeneration({
      userId: user.id,
      source: 'web',
      rawInput: body,
      eagerPng: true,
    });

    const res = NextResponse.json({
      generationId: history.id,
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
    });

    return isNewCookie ? attachSessionCookie(res, sessionId) : res;
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || 'Validation error', issues: err.issues },
        { status: 400 },
      );
    }
    console.error('[POST /api/generate]', err);
    return NextResponse.json({ error: 'Failed to generate logos. Please try again.' }, { status: 500 });
  }
}
