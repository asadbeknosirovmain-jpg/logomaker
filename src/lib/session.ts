import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { getOrCreateWebUser } from './logo-service';
import { prisma } from './prisma';

export const SESSION_COOKIE = 'lm_session';

export async function getSessionUser(): Promise<{
  user: Awaited<ReturnType<typeof getOrCreateWebUser>>;
  sessionId: string;
  isNewCookie: boolean;
}> {
  const store = await cookies();
  const existing = store.get(SESSION_COOKIE)?.value;
  if (existing && /^[a-zA-Z0-9_-]{16,80}$/.test(existing)) {
    const found = await prisma.user.findUnique({ where: { webSessionId: existing } });
    if (found) {
      return { user: found, sessionId: existing, isNewCookie: false };
    }
    const user = await getOrCreateWebUser(existing);
    return { user, sessionId: existing, isNewCookie: false };
  }

  const sessionId = crypto.randomBytes(24).toString('base64url');
  const user = await getOrCreateWebUser(sessionId);
  return { user, sessionId, isNewCookie: true };
}

export function attachSessionCookie(res: NextResponse, sessionId: string) {
  res.cookies.set(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
