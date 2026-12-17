import { NextRequest, NextResponse } from 'next/server';
import {
  buildAdminCookieConfig,
  createAdminSessionToken,
  getAdminCredentials,
  getAdminSessionFromRequest,
  verifyAdminCredentials,
} from '@/lib/adminAuth';

interface LoginBody {
  username?: string;
  user?: string;
  password?: string;
  pass?: string;
}

export async function GET(request: NextRequest) {
  const session = getAdminSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      {
        ok: false,
        authenticated: false,
        error: 'Sesión no iniciada o expirada.',
      },
      { status: 401 }
    );
  }

  return NextResponse.json({
    ok: true,
    authenticated: true,
    user: {
      username: session.sub,
      issuedAt: new Date(session.iat * 1000).toISOString(),
      expiresAt: new Date(session.exp * 1000).toISOString(),
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as LoginBody;
    const username = String(body.username ?? body.user ?? '').trim();
    const password = String(body.password ?? body.pass ?? '');

    if (!username || !password) {
      return NextResponse.json(
        {
          ok: false,
          authenticated: false,
          error: 'Ingresa usuario y contraseña.',
        },
        { status: 400 }
      );
    }

    if (!verifyAdminCredentials(username, password)) {
      return NextResponse.json(
        {
          ok: false,
          authenticated: false,
          error: 'Usuario o contraseña incorrectos.',
        },
        { status: 401 }
      );
    }

    const expected = getAdminCredentials();
    const { token, payload } = createAdminSessionToken(expected.username);

    const response = NextResponse.json({
      ok: true,
      authenticated: true,
      user: {
        username: payload.sub,
        issuedAt: new Date(payload.iat * 1000).toISOString(),
        expiresAt: new Date(payload.exp * 1000).toISOString(),
      },
    });

    response.cookies.set({
      ...buildAdminCookieConfig(),
      value: token,
    });

    return response;
  } catch (error) {
    console.error('[api/admin/auth POST] Error:', error);
    return NextResponse.json(
      {
        ok: false,
        authenticated: false,
        error: 'Error al iniciar sesión.',
      },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({
    ok: true,
    authenticated: false,
  });

  response.cookies.set({
    ...buildAdminCookieConfig(0),
    value: '',
  });

  return response;
}
