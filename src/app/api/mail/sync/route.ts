import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getMailCounts } from '@/lib/email/mail-db';
import { syncRecentResendInboundEmails } from '@/lib/email/inbound-sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const forceForward = Boolean(body?.forceForward);
    const limit = typeof body?.limit === 'number' ? body.limit : 50;

    const stats = await syncRecentResendInboundEmails({
      limit,
      bypassThrottle: true,
      forceForward,
      forwardOnlyNewerThanMinutes: 60,
    });

    const supabase = getAdminSupabase();
    const counts = await getMailCounts(supabase);

    return NextResponse.json({
      success: true,
      ...stats,
      counts,
    });
  } catch (err: any) {
    console.error('[Mail Sync API Error]', err);
    return NextResponse.json({ error: err.message || 'Sync error' }, { status: 500 });
  }
}
