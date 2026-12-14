import { NextResponse } from 'next/server';
import { sanitizeFilename } from '@/lib/export';
import { getOrRenderLogoPng } from '@/lib/logo-service';

export const runtime = 'nodejs';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const rawSize = Number(searchParams.get('size') || 1024);
    const size = [1024, 2048, 4096].includes(rawSize) ? rawSize : 1024;
    const inline = searchParams.get('inline') === '1';

    const result = await getOrRenderLogoPng(id, size);
    if (!result) {
      return NextResponse.json({ error: 'Logo not found' }, { status: 404 });
    }

    const fileBase = sanitizeFilename(result.logo.brandName);
    const disposition = inline
      ? `inline; filename="${fileBase}-${size}px.png"`
      : `attachment; filename="${fileBase}-${size}px-transparent.png"`;

    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': disposition,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err) {
    console.error('[GET /api/logos/[id]/png]', err);
    return NextResponse.json({ error: 'Failed to export transparent PNG' }, { status: 500 });
  }
}
