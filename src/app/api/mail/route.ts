import { NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { getPgPool } from '@/lib/pg-pool';
import { getMailCounts } from '@/lib/email/mail-db';
import { syncRecentResendInboundEmails } from '@/lib/email/inbound-sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_TOTAL_ATTACHMENTS_BYTES = 25 * 1024 * 1024;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[char] || char;
  });
}

function extractMediaFilename(att: Record<string, unknown>): string {
  if (typeof att.mediaFilename === 'string' && att.mediaFilename.trim()) {
    return att.mediaFilename.trim().replace(/[^a-zA-Z0-9._-]/g, '');
  }
  if (typeof att.url === 'string' && att.url.includes('/api/media/')) {
    const part = att.url.split('/api/media/').pop()?.split('?')[0] || '';
    return decodeURIComponent(part).replace(/[^a-zA-Z0-9._-]/g, '');
  }
  return '';
}

export async function GET(req: Request) {
  try {
    const supabase = getAdminSupabase();
    const { searchParams } = new URL(req.url);

    const folder = searchParams.get('folder') || 'inbox';
    const search = searchParams.get('search')?.trim();
    const skipSync = searchParams.get('sync') === '0';
    const limit = Math.min(100, Math.max(10, Number(searchParams.get('limit') || 50)));
    const offset = Math.max(0, Number(searchParams.get('offset') || 0));

    // Automatically pull any new Resend inbound emails when reading inbox (20s throttled)
    if (folder === 'inbox' && !skipSync && offset === 0 && !search) {
      await syncRecentResendInboundEmails({
        limit: 30,
        forwardOnlyNewerThanMinutes: 60,
      }).catch((err) => {
        console.warn('[Mail API GET Sync Warning]', err);
      });
    }

    let query = supabase
      .from('emails')
      .select('id, resend_id, folder, from_name, from_email, to_emails, subject, snippet, is_read, is_starred, attachments, created_at', { count: 'exact' });

    if (folder === 'trash') {
      query = query.or('folder.eq.trash,is_deleted.eq.true');
    } else {
      query = query.eq('folder', folder).eq('is_deleted', false);
    }

    if (search) {
      query = query.or(`subject.ilike.%${search}%,from_email.ilike.%${search}%,from_name.ilike.%${search}%,snippet.ilike.%${search}%`);
    }

    query = query.order('created_at', { ascending: false }).range(offset, offset + limit - 1);

    const { data: emails, count, error } = await query;
    if (error) {
      console.error('[Mail API] Query error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const counts = await getMailCounts(supabase);

    return NextResponse.json({
      emails: emails || [],
      total: count || 0,
      counts,
    });
  } catch (err: any) {
    console.error('[Mail API] Server error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const supabase = getAdminSupabase();
    const body = await req.json();

    const {
      to,
      cc,
      bcc,
      subject,
      bodyHtml,
      bodyText,
      attachments = [],
    } = body;

    const toEmails: string[] = Array.isArray(to)
      ? to.map((t: string) => t.trim()).filter(Boolean)
      : typeof to === 'string'
      ? to.split(',').map((t: string) => t.trim()).filter(Boolean)
      : [];

    if (toEmails.length === 0) {
      return NextResponse.json({ error: 'Au moins un destinataire est requis.' }, { status: 400 });
    }

    const ccEmails: string[] = Array.isArray(cc)
      ? cc.map((t: string) => t.trim()).filter(Boolean)
      : typeof cc === 'string' && cc.trim()
      ? cc.split(',').map((t: string) => t.trim()).filter(Boolean)
      : [];

    const bccEmails: string[] = Array.isArray(bcc)
      ? bcc.map((t: string) => t.trim()).filter(Boolean)
      : typeof bcc === 'string' && bcc.trim()
      ? bcc.split(',').map((t: string) => t.trim()).filter(Boolean)
      : [];

    const cleanAttachmentsList = Array.isArray(attachments) ? attachments : [];
    if (!String(bodyText || '').trim() && !String(bodyHtml || '').trim() && cleanAttachmentsList.length === 0) {
      return NextResponse.json({ error: 'Veuillez écrire un message ou joindre au moins un document.' }, { status: 400 });
    }

    const finalSubject = subject?.trim() || '(Sans objet)';
    const trimmedText = typeof bodyText === 'string' ? bodyText : '';
    const finalHtml =
      bodyHtml ||
      (trimmedText
        ? `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; white-space: pre-wrap; line-height: 1.6; color: #1e293b;">${escapeHtml(trimmedText)}</div>`
        : '<p>Veuillez trouver ci-joint le(s) document(s).</p>');
    const finalText = trimmedText || (bodyHtml ? bodyHtml.replace(/<[^>]+>/g, ' ') : 'Veuillez trouver ci-joint le(s) document(s).');
    const snippet = finalText.slice(0, 160).trim() || finalSubject;

    // Resolve attachment bytes cleanly from PostgreSQL uploaded_media (or inline base64 fallback)
    const pool = getPgPool();
    const resendAttachments: Array<{ filename: string; content: string; content_type?: string }> = [];
    let totalRawBytes = 0;

    for (const rawAtt of cleanAttachmentsList) {
      if (!rawAtt || typeof rawAtt !== 'object') continue;
      const att = rawAtt as Record<string, unknown>;
      const filename = String(att.filename || att.name || 'document');
      let contentType = String(att.contentType || att.type || 'application/octet-stream');
      let base64Content = typeof att.content === 'string'
        ? att.content
        : typeof att.base64 === 'string'
        ? att.base64
        : '';

      if (!base64Content) {
        const mediaFilename = extractMediaFilename(att);
        if (mediaFilename) {
          const mediaRes = await pool.query(
            'SELECT data, mime_type FROM public.uploaded_media WHERE filename = $1 LIMIT 1',
            [mediaFilename]
          );
          if (mediaRes.rows.length > 0) {
            const row = mediaRes.rows[0];
            const buf = Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data);
            base64Content = buf.toString('base64');
            if (row.mime_type) contentType = row.mime_type;
          }
        }
      }

      if (!base64Content) continue;

      const approxBytes = Buffer.byteLength(base64Content, 'base64');
      totalRawBytes += approxBytes;
      if (totalRawBytes > MAX_TOTAL_ATTACHMENTS_BYTES) {
        return NextResponse.json(
          { error: 'La taille totale des pièces jointes dépasse 25 Mo.' },
          { status: 400 }
        );
      }

      resendAttachments.push({
        filename,
        content: base64Content,
        content_type: contentType,
      });
    }

    // Dispatch via Resend API
    const resendApiKey = process.env.RESEND_API_KEY;
    let resendId: string | null = null;
    const deliveryStatus = 'sent';

    if (resendApiKey && !resendApiKey.startsWith('stub_')) {
      const payload: Record<string, unknown> = {
        from: 'NutriFitness <info@nutrifitness.ch>',
        to: toEmails,
        subject: finalSubject,
        html: finalHtml,
        text: finalText,
        reply_to: 'info@nutrifitness.ch',
      };

      if (ccEmails.length > 0) payload.cc = ccEmails;
      if (bccEmails.length > 0) payload.bcc = bccEmails;
      if (resendAttachments.length > 0) payload.attachments = resendAttachments;

      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const resendData = await resendRes.json();
      if (!resendRes.ok) {
        console.error('[Resend Error]', resendData);
        return NextResponse.json(
          { error: resendData.message || 'Erreur lors de l\'envoi via Resend' },
          { status: 400 }
        );
      }

      resendId = resendData.id || null;
    }

    // Save into PostgreSQL under 'sent' folder
    const cleanAttachmentsMeta = cleanAttachmentsList.map((att: any) => ({
      filename: att.filename || att.name,
      size: att.size || 0,
      contentType: att.contentType || att.type || 'application/octet-stream',
      url: att.url || null,
      path: att.path || null,
      mediaFilename: att.mediaFilename || null,
    }));

    const { data: inserted, error: insertError } = await supabase
      .from('emails')
      .insert({
        resend_id: resendId,
        folder: 'sent',
        from_name: 'NutriFitness',
        from_email: 'info@nutrifitness.ch',
        to_emails: toEmails,
        cc_emails: ccEmails,
        bcc_emails: bccEmails,
        reply_to: 'info@nutrifitness.ch',
        subject: finalSubject,
        snippet,
        body_text: finalText,
        body_html: finalHtml,
        attachments: cleanAttachmentsMeta,
        is_read: true,
        metadata: { delivery_status: deliveryStatus, attachment_count: cleanAttachmentsMeta.length },
      })
      .select()
      .single();

    if (insertError) {
      console.error('[Mail Insert Error]', insertError);
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    const counts = await getMailCounts(supabase);

    return NextResponse.json({
      success: true,
      email: inserted,
      resendId,
      counts,
    });
  } catch (err: any) {
    console.error('[Mail Send Error]', err);
    return NextResponse.json({ error: err.message || 'Erreur d\'envoi' }, { status: 500 });
  }
}
