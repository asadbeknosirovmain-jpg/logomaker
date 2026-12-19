import { NextResponse } from 'next/server';
import { sanitizeFilename } from '@/lib/export';
import { checkStickerApiKey, getLogoStickerAsset, parseBorder } from '@/lib/sticker-bridge';

export const runtime = 'nodejs';

/**
 * GET /api/logos/:id/sticker?type=sticker|emoji&border=none|white|neon
 * Tashqi sticker botlar uchun tayyor 512×512 (yoki 100×100 emoji) WEBP.
 */
export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    if (!checkStickerApiKey(req.headers.get('x-api-key') || searchParams.get('key'))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const kind = searchParams.get('type') === 'emoji' ? 'emoji' : 'sticker';
    const border = parseBorder(searchParams.get('border'));

    const asset = await getLogoStickerAsset(id, kind, border);
    if (!asset) return NextResponse.json({ error: 'Logo not found' }, { status: 404 });

    const base = sanitizeFilename(asset.logo.brandName);
    const name = kind === 'emoji' ? `${base}-emoji-100.webp` : `${base}-sticker-512.webp`;
    return new NextResponse(new Uint8Array(asset.buffer), {
      status: 200,
      headers: {
        'Content-Type': 'image/webp',
        'Content-Disposition': `inline; filename="${name}"`,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err) {
    console.error('[GET /api/logos/[id]/sticker]', err);
    return NextResponse.json({ error: 'Failed to render sticker' }, { status: 500 });
  }
}
