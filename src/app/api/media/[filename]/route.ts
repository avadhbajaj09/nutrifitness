import { NextResponse } from 'next/server';
import { getPgPool } from '@/lib/pg-pool';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Serves uploaded images/attachments stored in PostgreSQL `public.uploaded_media`.
 * Responses carry immutable Cache-Control headers so Hostinger hCDN caches them at edge.
 */
export async function GET(
  _req: Request,
  context: { params: { filename: string } }
) {
  try {
    const rawName = context.params?.filename || '';
    const filename = decodeURIComponent(rawName).replace(/[^a-zA-Z0-9._-]/g, '');

    if (!filename) {
      return new NextResponse('Not found', { status: 404 });
    }

    const pool = getPgPool();
    const { rows } = await pool.query(
      'SELECT mime_type, data FROM public.uploaded_media WHERE filename = $1 LIMIT 1',
      [filename]
    );

    if (!rows || rows.length === 0) {
      return new NextResponse('Not found', { status: 404 });
    }

    const row = rows[0];
    const buf = Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data);

    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': row.mime_type || 'application/octet-stream',
        'Content-Length': String(buf.byteLength),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err: any) {
    console.error('[Media Serve Error]:', err);
    return new NextResponse('Internal error', { status: 500 });
  }
}
