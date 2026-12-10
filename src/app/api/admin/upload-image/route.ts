import { NextResponse } from 'next/server';
import { getPgPool } from '@/lib/pg-pool';
import fs from 'fs';
import path from 'path';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Verify MIME type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'Invalid file type. Only JPEG, PNG, WebP, GIF, and SVG are supported.' },
        { status: 400 }
      );
    }

    // Size limit: 10MB
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: 'File size exceeds 10MB limit.' },
        { status: 400 }
      );
    }

    const sanitizedName = file.name
      .toLowerCase()
      .replace(/[^a-z0-9.-]/g, '-')
      .replace(/-+/g, '-');
    const filename = `${Date.now()}-${sanitizedName}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 1. Store permanently in PostgreSQL `public.uploaded_media` (zero Supabase Storage quota)
    const pool = getPgPool();
    await pool.query(
      `INSERT INTO public.uploaded_media (filename, mime_type, data, size_bytes, bucket, updated_at)
       VALUES ($1, $2, $3, $4, 'product-images', NOW())
       ON CONFLICT (filename) DO UPDATE
         SET mime_type = EXCLUDED.mime_type,
             data = EXCLUDED.data,
             size_bytes = EXCLUDED.size_bytes,
             updated_at = NOW()`,
      [filename, file.type, buffer, buffer.byteLength]
    );

    // 2. Best-effort write to public/images/admin-uploads as warm local mirror
    try {
      const localDir = path.join(process.cwd(), 'public', 'images', 'admin-uploads');
      fs.mkdirSync(localDir, { recursive: true });
      fs.writeFileSync(path.join(localDir, filename), buffer);
    } catch {
      // Non-fatal on read-only serverless filesystems; /api/media serves directly from PostgreSQL
    }

    const publicUrl = `/api/media/${filename}`;

    return NextResponse.json({
      success: true,
      url: publicUrl,
      path: `admin-uploads/${filename}`,
    });
  } catch (err: any) {
    console.error('[Upload Image API] Unexpected error:', err);
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
