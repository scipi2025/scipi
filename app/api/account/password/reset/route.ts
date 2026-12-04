import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { resetPasswordWithToken } from '@/lib/password-reset';

const schema = z.object({
  token: z.string().min(1).max(200),
  password: z.string(),
});

// POST /api/account/password/reset - set a new password with a reset link; every device is logged out
export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid' }, { status: 400 });

  // Same rule as at registration
  const { token, password } = parsed.data;
  if (password.length < 8) return NextResponse.json({ error: 'password_short' }, { status: 400 });
  if (password.length > 200) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });

  try {
    const result = await resetPasswordWithToken(token, password);
    if (!result.ok) return NextResponse.json({ error: result.status }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Password reset error:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
