import { NextResponse } from 'next/server';
import { sanitizeFilename } from '@/lib/export';
import { getConvertedLogoSvg } from '@/lib/logo-service';

export const runtime = 'nodejs';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('mode') === 'text' ? 'text' : 'path';

    const result = await getConvertedLogoSvg(id, mode);
    if (!result) {
      return NextResponse.json({ error: 'Logo not found' }, { status: 404 });
    }

    const fileBase = sanitizeFilename(result.logo.brandName);
    const suffix = mode === 'text' ? '-editable' : '-vector';

    return new NextResponse(result.svg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Content-Disposition': `attachment; filename="${fileBase}${suffix}.svg"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[GET /api/logos/[id]/svg]', err);
    return NextResponse.json({ error: 'Failed to convert logo to SVG' }, { status: 500 });
  }
}
