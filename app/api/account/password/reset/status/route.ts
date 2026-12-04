import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getTokenStatus } from '@/lib/password-reset';

const noStore = { 'Cache-Control': 'no-store' };
const schema = z.object({ token: z.string() });

/**
 * POST /api/account/password/reset/status { token } - is the reset link still usable?
 * Answers { status: valid | expired | used | invalid }, plus minPasswordLength for a valid link (10 for admin
 * accounts, 8 for platform users). A POST, so the token never appears in a URL or a request log.
 */
export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  const token = parsed.success ? parsed.data.token : '';

  try {
    const result = token ? await getTokenStatus(token) : { status: 'invalid' };
    return NextResponse.json(result, { headers: noStore });
  } catch (error) {
    console.error('Reset link check error:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500, headers: noStore });
  }
}
