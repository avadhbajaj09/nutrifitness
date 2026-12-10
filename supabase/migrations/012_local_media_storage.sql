-- Migration 012: Local PostgreSQL Media Storage for Admin & Mail Uploads
-- Eliminates dependency on Supabase Storage CDN for new/manual image uploads.
-- Images are served via /api/media/[filename] with aggressive Hostinger hCDN edge caching.

CREATE TABLE IF NOT EXISTS public.uploaded_media (
  filename TEXT PRIMARY KEY,
  mime_type TEXT NOT NULL,
  data BYTEA NOT NULL,
  size_bytes INTEGER NOT NULL,
  bucket TEXT NOT NULL DEFAULT 'product-images',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS uploaded_media_created_at_idx ON public.uploaded_media (created_at DESC);
