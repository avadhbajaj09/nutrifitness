import { getAdminSupabase } from '@/lib/supabase';
import { getPgPool } from '@/lib/pg-pool';

const RESEND_API_BASE = 'https://api.resend.com';
const MAX_FORWARD_ATTACHMENTS_BYTES = 20 * 1024 * 1024; // 20 MB raw ceiling for Resend forwarding

export interface StoredMailAttachment {
  filename: string;
  size: number;
  contentType: string;
  url: string | null;
  path?: string | null;
  mediaFilename?: string | null;
}

interface ResendAttachmentRecord {
  id: string;
  filename?: string;
  content_type?: string;
  content_disposition?: string;
  size?: number;
  download_url?: string;
}

interface ProcessInboundOptions {
  forwardToAdmin?: boolean;
  source?: 'resend_webhook' | 'resend_sync';
}

export function getAdminHotmailAddress(): string {
  return (
    process.env.ADMIN_NOTIFICATION_EMAIL ||
    process.env.MARCO_EMAIL ||
    'marco.scarpantoni@hotmail.com'
  ).trim();
}

export function parseSenderIdentity(fromRaw: string | undefined | null): {
  name: string;
  email: string;
} {
  const value = String(fromRaw || '').trim();
  if (!value) return { name: 'Expéditeur inconnu', email: 'inconnu@client.ch' };
  const match = value.match(/^(?:"?([^"<]*)"?\s*)?<([^>\s]+@[^>\s]+)>$/);
  if (match) {
    const parsedEmail = match[2].trim();
    const parsedName = (match[1] || '').trim() || parsedEmail;
    return { name: parsedName, email: parsedEmail };
  }
  return { name: value, email: value };
}

function normalizeEmailList(value: unknown, fallback: string[] = []): string[] {
  if (Array.isArray(value)) {
    const clean = value.map((v) => String(v || '').trim()).filter(Boolean);
    return clean.length > 0 ? clean : fallback;
  }
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return fallback;
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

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

async function storeBinaryAttachmentInMedia(
  originalFilename: string,
  contentType: string,
  buffer: Buffer,
  prefix: string
): Promise<StoredMailAttachment> {
  const cleanName = (originalFilename || 'piece_jointe').replace(/[^a-zA-Z0-9._-]/g, '_');
  const storedFilename = `${prefix}_${cleanName}`.slice(0, 180);

  try {
    const pool = getPgPool();
    await pool.query(
      `INSERT INTO public.uploaded_media (filename, mime_type, data, size_bytes, bucket, updated_at)
       VALUES ($1, $2, $3, $4, 'mail-attachments', NOW())
       ON CONFLICT (filename) DO UPDATE
         SET mime_type = EXCLUDED.mime_type,
             data = EXCLUDED.data,
             size_bytes = EXCLUDED.size_bytes,
             updated_at = NOW()`,
      [storedFilename, contentType || 'application/octet-stream', buffer, buffer.byteLength]
    );

    return {
      filename: originalFilename || cleanName,
      size: buffer.byteLength,
      contentType: contentType || 'application/octet-stream',
      url: `/api/media/${storedFilename}`,
      path: `attachments/${storedFilename}`,
      mediaFilename: storedFilename,
    };
  } catch (err) {
    console.warn('[Mail Media Store Warning]', err);
    return {
      filename: originalFilename || cleanName,
      size: buffer.byteLength,
      contentType: contentType || 'application/octet-stream',
      url: null,
      path: null,
      mediaFilename: null,
    };
  }
}

/**
 * Fetches full attachment metadata & downloads binary payloads from Resend Receiving
 * so they remain permanently accessible in `/api/media/*` and attachable when forwarding.
 */
async function fetchAndStoreInboundAttachments(
  emailId: string,
  apiKey: string
): Promise<{
  stored: StoredMailAttachment[];
  forResendForward: Array<{ filename: string; content: string; content_type?: string }>;
}> {
  const stored: StoredMailAttachment[] = [];
  const forResendForward: Array<{ filename: string; content: string; content_type?: string }> = [];

  try {
    const attRes = await fetch(`${RESEND_API_BASE}/emails/receiving/${emailId}/attachments`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: 'no-store',
    });
    if (!attRes.ok) {
      return { stored, forResendForward };
    }

    const attJson = (await attRes.json()) as { data?: ResendAttachmentRecord[] };
    const list = Array.isArray(attJson.data) ? attJson.data : [];

    let accumulatedBytes = 0;

    for (let i = 0; i < list.length; i++) {
      const att = list[i];
      const filename = att.filename || `piece_jointe_${i + 1}`;
      const contentType = att.content_type || 'application/octet-stream';

      if (!att.download_url) {
        stored.push({
          filename,
          size: att.size || 0,
          contentType,
          url: null,
        });
        continue;
      }

      try {
        const fileRes = await fetch(att.download_url, { cache: 'no-store' });
        if (!fileRes.ok) {
          stored.push({
            filename,
            size: att.size || 0,
            contentType,
            url: null,
          });
          continue;
        }

        const arrBuf = await fileRes.arrayBuffer();
        const buf = Buffer.from(arrBuf);
        const saved = await storeBinaryAttachmentInMedia(
          filename,
          contentType,
          buf,
          `in_${emailId.slice(0, 8)}_${i}`
        );
        stored.push(saved);

        if (accumulatedBytes + buf.byteLength <= MAX_FORWARD_ATTACHMENTS_BYTES) {
          accumulatedBytes += buf.byteLength;
          forResendForward.push({
            filename,
            content: buf.toString('base64'),
            content_type: contentType,
          });
        }
      } catch (dlErr) {
        console.warn(`[Inbound Attachment Download Failed] ${emailId} / ${filename}:`, dlErr);
        stored.push({
          filename,
          size: att.size || 0,
          contentType,
          url: null,
        });
      }
    }
  } catch (err) {
    console.warn(`[Inbound Attachments Fetch Error] ${emailId}:`, err);
  }

  return { stored, forResendForward };
}

/**
 * Forwards any inbound message received at `@nutrifitness.ch` (or website contact form)
 * to the admin Hotmail address with Reply-To pointing to the original sender.
 */
export async function forwardInboundEmailToAdminHotmail(params: {
  sourceLabel: string;
  recipientAddresses: string[];
  fromName: string;
  fromEmail: string;
  replyTo?: string | null;
  subject: string;
  bodyHtml?: string | null;
  bodyText?: string | null;
  receivedAt?: string | null;
  attachments?: Array<{ filename: string; content: string; content_type?: string }>;
  resendEmailId?: string | null;
}): Promise<{ forwarded: boolean; resendId: string | null; targetEmail: string; error?: string }> {
  const targetEmail = getAdminHotmailAddress();
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey || apiKey.startsWith('stub_')) {
    return { forwarded: false, resendId: null, targetEmail, error: 'RESEND_API_KEY not configured' };
  }

  const recipientLabel = params.recipientAddresses[0] || 'info@nutrifitness.ch';
  const cleanSubject = params.subject?.trim() || '(Sans objet)';
  const forwardSubject = `[${recipientLabel}] ${cleanSubject}`;
  const replyTarget = params.replyTo || params.fromEmail;
  const dateLabel = params.receivedAt
    ? new Date(params.receivedAt).toLocaleString('fr-CH', { timeZone: 'Europe/Zurich' })
    : new Date().toLocaleString('fr-CH', { timeZone: 'Europe/Zurich' });

  const headerHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#f8fafc; border:1px solid #e2e8f0; border-left:4px solid #dc2626; border-radius:10px; padding:14px 16px; margin-bottom:20px; font-size:13px; color:#1e293b;">
      <div style="font-weight:800; color:#dc2626; text-transform:uppercase; font-size:11px; letter-spacing:0.05em; margin-bottom:6px;">
        NutriFitness.ch · Transfert Automatique (${escapeHtml(params.sourceLabel)})
      </div>
      <div><strong>Destinataire :</strong> ${escapeHtml(params.recipientAddresses.join(', ') || 'info@nutrifitness.ch')}</div>
      <div><strong>Expéditeur :</strong> ${escapeHtml(params.fromName)} &lt;<a href="mailto:${encodeURIComponent(params.fromEmail)}">${escapeHtml(params.fromEmail)}</a>&gt;</div>
      <div><strong>Date (Genève) :</strong> ${escapeHtml(dateLabel)}</div>
      <div style="margin-top:8px;">
        <a href="https://nutrifitness.ch/mail" style="display:inline-block; background:#dc2626; color:#ffffff; text-decoration:none; padding:6px 12px; border-radius:6px; font-weight:700; font-size:12px;">
          Répondre / Joindre un document dans Admin Mail →
        </a>
      </div>
    </div>
  `;

  const originalHtml = params.bodyHtml?.trim()
    ? params.bodyHtml
    : `<div style="white-space:pre-wrap; font-family: Arial, sans-serif; font-size:14px; color:#0f172a;">${escapeHtml(
        params.bodyText || '(Message sans contenu texte)'
      )}</div>`;

  const fullHtml = `${headerHtml}${originalHtml}`;
  const fullText = [
    `--- Transféré depuis ${recipientLabel} (${params.sourceLabel}) ---`,
    `De : ${params.fromName} <${params.fromEmail}>`,
    `À : ${params.recipientAddresses.join(', ')}`,
    `Date : ${dateLabel}`,
    `Répondre via Admin Mail : https://nutrifitness.ch/mail`,
    `------------------------------------------------------`,
    '',
    params.bodyText || stripHtmlTags(originalHtml),
  ].join('\n');

  const basePayload: Record<string, unknown> = {
    from: 'NutriFitness Mail <info@nutrifitness.ch>',
    to: [targetEmail],
    reply_to: replyTarget,
    subject: forwardSubject,
    html: fullHtml,
    text: fullText,
    headers: {
      'X-Nutrifitness-Forwarded': 'true',
      ...(params.resendEmailId ? { 'X-Original-Resend-Id': params.resendEmailId } : {}),
    },
  };

  if (params.attachments && params.attachments.length > 0) {
    basePayload.attachments = params.attachments;
  }

  const sendRequest = async (payload: Record<string, unknown>) => {
    const res = await fetch(`${RESEND_API_BASE}/emails`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  };

  let attempt = await sendRequest(basePayload);
  if (!attempt.ok && basePayload.attachments) {
    // Retry without attachments so a bad/oversized file never stops email delivery to Marco's Hotmail
    const fallbackPayload: Record<string, unknown> = {
      ...basePayload,
      html: `${headerHtml}<p style="color:#b45309;font-size:12px;"><em>Note : certaines pièces jointes n'ont pas pu être jointes au transfert. Ouvrez https://nutrifitness.ch/mail pour les télécharger.</em></p>${originalHtml}`,
    };
    delete fallbackPayload.attachments;
    attempt = await sendRequest(fallbackPayload);
  }

  if (!attempt.ok) {
    console.error('[Hotmail Forward Error]', attempt.status, attempt.data);
    return {
      forwarded: false,
      resendId: null,
      targetEmail,
      error: (attempt.data as { message?: string })?.message || `HTTP ${attempt.status}`,
    };
  }

  return {
    forwarded: true,
    resendId: (attempt.data as { id?: string })?.id || null,
    targetEmail,
  };
}

/**
 * Fetches full details of one inbound email from Resend Receiving API,
 * persists it idempotently into `public.emails` (`folder = 'inbox'`),
 * and optionally forwards it to the admin Hotmail address.
 */
export async function processResendInboundEmail(
  emailId: string,
  options: ProcessInboundOptions = {}
): Promise<{ status: 'inserted' | 'duplicate' | 'skipped'; id?: string; forwarded?: boolean }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey.startsWith('stub_')) {
    return { status: 'skipped' };
  }

  const supabase = getAdminSupabase();

  // 1. Idempotency check by resend_id
  const { data: existing } = await supabase
    .from('emails')
    .select('id')
    .eq('resend_id', emailId)
    .limit(1);

  if (existing && existing.length > 0) {
    return { status: 'duplicate', id: existing[0].id };
  }

  // 2. Fetch full inbound message from Resend Receiving API
  const detailRes = await fetch(`${RESEND_API_BASE}/emails/receiving/${emailId}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    cache: 'no-store',
  });

  if (!detailRes.ok) {
    throw new Error(`Resend Receiving GET ${emailId} failed with HTTP ${detailRes.status}`);
  }

  const detail = (await detailRes.json()) as {
    id: string;
    from?: string;
    to?: string[];
    cc?: string[];
    bcc?: string[];
    reply_to?: string[] | string;
    subject?: string;
    html?: string | null;
    text?: string | null;
    message_id?: string | null;
    headers?: Record<string, string>;
    created_at?: string;
  };

  // Loop protection: if this message already carries our forward header, skip re-forwarding
  const headersObj = detail.headers || {};
  const isLoop = Object.keys(headersObj).some(
    (k) => k.toLowerCase() === 'x-nutrifitness-forwarded'
  );

  const { name: fromName, email: fromEmail } = parseSenderIdentity(detail.from);
  const toEmails = normalizeEmailList(detail.to, ['info@nutrifitness.ch']);
  const ccEmails = normalizeEmailList(detail.cc, []);
  const bccEmails = normalizeEmailList(detail.bcc, []);
  const replyToList = normalizeEmailList(detail.reply_to, []);
  const replyTo = replyToList[0] || fromEmail;

  const subject = (detail.subject || '').trim() || '(Sans objet)';
  const bodyHtml = detail.html || null;
  const bodyText = detail.text || (bodyHtml ? stripHtmlTags(bodyHtml) : null);
  const snippet = (bodyText || subject).slice(0, 160).trim() || subject;

  const { stored, forResendForward } = await fetchAndStoreInboundAttachments(emailId, apiKey);

  // 3. Forward to admin Hotmail before/alongside DB save
  let forwardResult: { forwarded: boolean; resendId: string | null; targetEmail: string; error?: string } | null = null;
  const shouldForward = options.forwardToAdmin !== false && !isLoop;

  if (shouldForward) {
    forwardResult = await forwardInboundEmailToAdminHotmail({
      sourceLabel: 'E-mail entrant',
      recipientAddresses: toEmails,
      fromName,
      fromEmail,
      replyTo,
      subject,
      bodyHtml,
      bodyText,
      receivedAt: detail.created_at || null,
      attachments: forResendForward,
      resendEmailId: emailId,
    });
  }

  // 4. Insert into PostgreSQL public.emails
  const insertPayload: Record<string, unknown> = {
    resend_id: emailId,
    message_id: detail.message_id || null,
    folder: 'inbox',
    from_name: fromName,
    from_email: fromEmail,
    to_emails: toEmails,
    cc_emails: ccEmails,
    bcc_emails: bccEmails,
    reply_to: replyTo,
    subject,
    snippet,
    body_text: bodyText,
    body_html: bodyHtml,
    attachments: stored,
    is_read: false,
    metadata: {
      source: options.source || 'resend_webhook',
      headers: headersObj,
      forwarded_to_hotmail: forwardResult?.forwarded || false,
      hotmail_target: forwardResult?.targetEmail || null,
      hotmail_forward_resend_id: forwardResult?.resendId || null,
      hotmail_forward_error: forwardResult?.error || null,
    },
  };

  if (detail.created_at) {
    insertPayload.created_at = new Date(detail.created_at).toISOString();
  }

  const { data: inserted, error } = await supabase
    .from('emails')
    .insert(insertPayload)
    .select('id')
    .single();

  if (error) {
    throw new Error(`DB insert failed for resend_id ${emailId}: ${error.message}`);
  }

  return {
    status: 'inserted',
    id: inserted?.id,
    forwarded: forwardResult?.forwarded || false,
  };
}

let lastSyncTimestamp = 0;

/**
 * Pulls recent inbound emails from Resend Receiving API so any messages
 * missed during downtime/before webhook setup are synced idempotently.
 */
export async function syncRecentResendInboundEmails(options?: {
  limit?: number;
  forwardOnlyNewerThanMinutes?: number;
  forceForward?: boolean;
  bypassThrottle?: boolean;
}): Promise<{ checked: number; imported: number; forwarded: number; skippedThrottle?: boolean }> {
  const now = Date.now();
  if (!options?.bypassThrottle && now - lastSyncTimestamp < 20_000) {
    return { checked: 0, imported: 0, forwarded: 0, skippedThrottle: true };
  }
  lastSyncTimestamp = now;

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey.startsWith('stub_')) {
    return { checked: 0, imported: 0, forwarded: 0 };
  }

  const limit = Math.min(100, Math.max(1, options?.limit ?? 30));
  const listRes = await fetch(`${RESEND_API_BASE}/emails/receiving`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    cache: 'no-store',
  });

  if (!listRes.ok) {
    console.warn('[Resend Sync] Failed to list receiving emails:', listRes.status);
    return { checked: 0, imported: 0, forwarded: 0 };
  }

  const listJson = (await listRes.json()) as {
    data?: Array<{ id: string; created_at?: string }>;
  };
  const rows = (Array.isArray(listJson.data) ? listJson.data : []).slice(0, limit);
  if (rows.length === 0) {
    return { checked: 0, imported: 0, forwarded: 0 };
  }

  const supabase = getAdminSupabase();
  const resendIds = rows.map((r) => r.id).filter(Boolean);
  const { data: existingRows } = await supabase
    .from('emails')
    .select('resend_id')
    .in('resend_id', resendIds);

  const existingSet = new Set(
    (existingRows || []).map((r: { resend_id?: string | null }) => r.resend_id).filter(Boolean)
  );

  const maxAgeMs =
    typeof options?.forwardOnlyNewerThanMinutes === 'number'
      ? options.forwardOnlyNewerThanMinutes * 60_000
      : 60 * 60_000; // default: forward missed recent emails (< 60 min old), import older history silently

  let imported = 0;
  let forwarded = 0;

  for (const row of rows) {
    if (!row.id || existingSet.has(row.id)) continue;

    const ageMs = row.created_at ? now - new Date(row.created_at).getTime() : 0;
    const shouldForward = Boolean(options?.forceForward) || ageMs <= maxAgeMs;

    try {
      const result = await processResendInboundEmail(row.id, {
        forwardToAdmin: shouldForward,
        source: 'resend_sync',
      });
      if (result.status === 'inserted') {
        imported++;
        if (result.forwarded) forwarded++;
      }
    } catch (err) {
      console.error(`[Resend Sync] Failed processing ${row.id}:`, err);
    }
  }

  return { checked: rows.length, imported, forwarded };
}
