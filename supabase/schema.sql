-- Midnight 2027: Complete Idempotent Supabase Database & Storage Schema
-- Run this entire script in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).

-- 1. Single-row site configuration table
CREATE TABLE IF NOT EXISTS public.site_config (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  unlock_at TIMESTAMPTZ NOT NULL DEFAULT '2027-01-01 00:00:00+02',
  relationship_start_date TIMESTAMPTZ NOT NULL DEFAULT '2025-09-15 00:00:00+02',
  counter_subtitle TEXT NOT NULL DEFAULT 'Every second with you',
  preview_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  countdown_title TEXT NOT NULL DEFAULT 'Something special unlocks at midnight',
  countdown_subtitle TEXT NOT NULL DEFAULT 'Wait for the clock to strike 2027...',
  reveal_title TEXT NOT NULL DEFAULT 'Happy New Year 2027',
  reveal_subtitle TEXT NOT NULL DEFAULT 'A little world made just for you',
  letter_title TEXT NOT NULL DEFAULT 'To My Favorite Person',
  letter_body TEXT NOT NULL DEFAULT 'Write your New Year letter from the /admin dashboard...',
  bg_music_url TEXT,
  bg_music_storage_path TEXT,
  voice_note_url TEXT,
  voice_note_storage_path TEXT,
  scratch_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  scratch_prompt_text TEXT NOT NULL DEFAULT 'Scratch to reveal a secret ✨',
  scratch_reveal_text TEXT NOT NULL DEFAULT 'Add your secret scratch message in /admin ✨',
  scratch_reveal_image_url TEXT,
  scratch_reveal_storage_path TEXT,
  splash_image_url TEXT,
  splash_image_storage_path TEXT,
  reaction_required BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.site_config
  ADD COLUMN IF NOT EXISTS splash_image_url TEXT,
  ADD COLUMN IF NOT EXISTS splash_image_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS reaction_required BOOLEAN NOT NULL DEFAULT TRUE;

-- Seed default single row safely
INSERT INTO public.site_config (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 2. Photos & Videos Gallery table
CREATE TABLE IF NOT EXISTS public.gallery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
  media_url TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gallery_items_order
  ON public.gallery_items (display_order ASC, created_at ASC);

-- 3. 2027 Shooting Star Wishes table
CREATE TABLE IF NOT EXISTS public.wishes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wish_text TEXT NOT NULL CHECK (char_length(btrim(wish_text)) > 0 AND char_length(wish_text) <= 1000),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wishes_created_at
  ON public.wishes (created_at DESC);

-- 4. Selfie Reaction Videos table
CREATE TABLE IF NOT EXISTS public.reaction_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  media_url TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'video/webm',
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0 AND duration_seconds <= 7200),
  stage_context TEXT NOT NULL DEFAULT 'experience' CHECK (stage_context IN ('countdown', 'reveal', 'unlocked', 'experience')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reaction_videos_created_at
  ON public.reaction_videos (created_at DESC);

-- 5. Enable Row Level Security (RLS)
-- All admin writes, storage signing/deletes, and private reads go through Next.js API routes
-- using SUPABASE_SERVICE_ROLE_KEY (server-only).
-- Direct anon/authenticated client queries via Supabase Data API are intentionally blocked by RLS
-- (no permissive policies on public.site_config, public.gallery_items, public.wishes, or public.reaction_videos),
-- preventing unauthenticated reads of locked content, wishes, or reaction videos.
ALTER TABLE public.site_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reaction_videos ENABLE ROW LEVEL SECURITY;

-- 5. Storage Buckets (Public-read for fast CDN streaming; uploads use signed URLs from /admin API)
INSERT INTO storage.buckets (id, name, public)
VALUES ('audio', 'audio', TRUE), ('gallery', 'gallery', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

-- Allow public READ access to audio & gallery buckets
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public read audio'
  ) THEN
    CREATE POLICY "Public read audio"
      ON storage.objects FOR SELECT
      TO anon, authenticated
      USING (bucket_id = 'audio');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public read gallery'
  ) THEN
    CREATE POLICY "Public read gallery"
      ON storage.objects FOR SELECT
      TO anon, authenticated
      USING (bucket_id = 'gallery');
  END IF;
END $$;
