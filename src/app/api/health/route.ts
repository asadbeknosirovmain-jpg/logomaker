import { NextResponse } from 'next/server';
import { TEMPLATES } from '@/lib/engine';

export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'logomaker',
    templates: TEMPLATES.length,
    timestamp: new Date().toISOString(),
  });
}
