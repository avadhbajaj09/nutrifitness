import { NextResponse } from 'next/server';
import { processResendInboundEmail } from '@/lib/email/inbound-sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const payload = await req.json();
    const eventType = String(payload?.type || '');
    const emailData = payload?.data || {};

    // Only ingest inbound emails; ignore outbound telemetry events (email.sent, email.delivered, etc.)
    if (eventType && eventType !== 'email.received') {
      return NextResponse.json({ success: true, ignored: true, eventType });
    }

    const emailId = String(emailData.email_id || emailData.id || '').trim();
    if (!emailId) {
      return NextResponse.json(
        { error: 'Missing email_id in email.received webhook payload' },
        { status: 400 }
      );
    }

    const result = await processResendInboundEmail(emailId, {
      forwardToAdmin: true,
      source: 'resend_webhook',
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    console.error('[Resend Webhook Error]', err);
    return NextResponse.json({ error: err.message || 'Webhook error' }, { status: 500 });
  }
}
