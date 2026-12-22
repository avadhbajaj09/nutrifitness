import { NextResponse } from 'next/server';
import { getPgPool } from '@/lib/pg-pool';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'Aucun fichier fourni' }, { status: 400 });
    }

    // Limit individual attachment size to 15MB (within Resend's 40MB total limit)
    const MAX_SIZE = 15 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: 'Le fichier dépasse la taille maximale de 15 Mo' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const cleanFilename = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filename = `${Date.now()}_${cleanFilename}`;
    const storedPath = `attachments/${filename}`;
    const contentType = file.type || 'application/octet-stream';

    let publicUrl = '';
    let storedInDb = false;
    let inlineBase64: string | undefined;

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
        [filename, contentType, buffer, buffer.byteLength]
      );
      publicUrl = `/api/media/${filename}`;
      storedInDb = true;
    } catch (dbErr) {
      console.warn('[Upload Attachment] DB media store failed, falling back to inline base64:', dbErr);
      inlineBase64 = buffer.toString('base64');
    }

    return NextResponse.json({
      success: true,
      attachment: {
        filename: file.name,
        size: file.size,
        contentType,
        url: publicUrl,
        path: storedPath,
        mediaFilename: storedInDb ? filename : undefined,
        ...(inlineBase64 ? { base64: inlineBase64 } : {}),
      },
    });
  } catch (err: any) {
    console.error('[Upload Attachment Error]', err);
    return NextResponse.json({ error: err.message || 'Erreur lors du téléchargement' }, { status: 500 });
  }
}
