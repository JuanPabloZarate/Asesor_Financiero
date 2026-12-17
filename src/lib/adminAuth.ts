import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

export const ADMIN_SESSION_COOKIE = 'asesor_admin_session';
const DEFAULT_TTL_SECONDS = 60 * 60 * 12; // 12 horas

export interface AdminSessionPayload {
  sub: string;
  iat: number;
  exp: number;
}

export function getAdminCredentials(): { username: string; password: string } {
  return {
    username: (process.env.ADMIN_USER ?? 'admi').trim() || 'admi',
    password: process.env.ADMIN_PASS ?? 'admi',
  };
}

function getSigningSecret(): string {
  const creds = getAdminCredentials();
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SESSION_SECRET ||
    `asesor-financiero-admin-secret:${creds.username}:${creds.password}`
  );
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const expected = getAdminCredentials();
  return (
    safeEqualStrings(username.trim(), expected.username) &&
    safeEqualStrings(password, expected.password)
  );
}

export function createAdminSessionToken(
  username: string,
  ttlSeconds = DEFAULT_TTL_SECONDS
): { token: string; payload: AdminSessionPayload } {
  const now = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = {
    sub: username,
    iat: now,
    exp: now + ttlSeconds,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url');

  return {
    token: `${payloadB64}.${sigB64}`,
    payload,
  };
}

export function verifyAdminSessionToken(
  token: string | undefined | null
): AdminSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSigB64 = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSigB64, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as Partial<AdminSessionPayload>;
    if (
      typeof parsed.sub !== 'string' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    const now = Math.floor(Date.now() / 1000);
    if (parsed.exp <= now) return null;
    return parsed as AdminSessionPayload;
  } catch {
    return null;
  }
}

export function getAdminSessionFromRequest(
  request: NextRequest
): AdminSessionPayload | null {
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}

export function requireAdminSession(
  request: NextRequest
): { session: AdminSessionPayload } | { response: NextResponse } {
  const session = getAdminSessionFromRequest(request);
  if (!session) {
    return {
      response: NextResponse.json(
        {
          ok: false,
          authenticated: false,
          error: 'No autorizado. Inicia sesión como administrador.',
        },
        { status: 401 }
      ),
    };
  }
  return { session };
}

export function buildAdminCookieConfig(maxAgeSeconds = DEFAULT_TTL_SECONDS) {
  return {
    name: ADMIN_SESSION_COOKIE,
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: maxAgeSeconds,
  };
}
