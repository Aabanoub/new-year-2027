import { getSupabaseAdmin, isSupabaseAdminConfigured } from "./supabase-admin";
import type { PublicConfigResponse, PublicGalleryItem, SiteConfig } from "./types";

export const DEFAULT_SITE_CONFIG: Omit<SiteConfig, "id" | "updated_at"> = {
  unlock_at: "2027-01-01T00:00:00+02:00",
  relationship_start_date: "2025-09-15T00:00:00+02:00",
  counter_subtitle: "Every second with you",
  preview_unlocked: false,
  countdown_title: "Something special unlocks at midnight",
  countdown_subtitle: "Wait for the clock to strike 2027...",
  reveal_title: "Happy New Year 2027",
  reveal_subtitle: "A little world made just for you",
  letter_title: "To My Favorite Person",
  letter_body: "Write your New Year letter from the /admin dashboard...",
  bg_music_url: null,
  bg_music_storage_path: null,
  voice_note_url: null,
  voice_note_storage_path: null,
  scratch_enabled: true,
  scratch_prompt_text: "Scratch to reveal a secret ✨",
  scratch_reveal_text: "Add your secret scratch message in /admin ✨",
  scratch_reveal_image_url: null,
  scratch_reveal_storage_path: null,
  splash_image_url: null,
  splash_image_storage_path: null,
  reaction_required: true,
};

export function getFallbackPublicConfig(): PublicConfigResponse {
  const now = new Date();
  const unlockTimeMs = Date.parse(DEFAULT_SITE_CONFIG.unlock_at);
  const isUnlocked = !Number.isNaN(unlockTimeMs) && now.getTime() >= unlockTimeMs;

  return {
    isUnlocked,
    previewUnlocked: false,
    reactionRequired: DEFAULT_SITE_CONFIG.reaction_required,
    splashImageUrl: null,
    serverNow: now.toISOString(),
    unlockAt: DEFAULT_SITE_CONFIG.unlock_at,
    countdownTitle: DEFAULT_SITE_CONFIG.countdown_title,
    countdownSubtitle: DEFAULT_SITE_CONFIG.countdown_subtitle,
    bgMusicUrl: null,
    unlockedContent: isUnlocked
      ? {
          relationshipStartDate: DEFAULT_SITE_CONFIG.relationship_start_date,
          counterSubtitle: DEFAULT_SITE_CONFIG.counter_subtitle,
          revealTitle: DEFAULT_SITE_CONFIG.reveal_title,
          revealSubtitle: DEFAULT_SITE_CONFIG.reveal_subtitle,
          letterTitle: DEFAULT_SITE_CONFIG.letter_title,
          letterBody: DEFAULT_SITE_CONFIG.letter_body,
          voiceNoteUrl: null,
          scratchEnabled: DEFAULT_SITE_CONFIG.scratch_enabled,
          scratchPromptText: DEFAULT_SITE_CONFIG.scratch_prompt_text,
          scratchRevealText: DEFAULT_SITE_CONFIG.scratch_reveal_text,
          scratchRevealImageUrl: null,
          gallery: [],
        }
      : null,
    configured: false,
  };
}

export async function loadPublicConfig(): Promise<PublicConfigResponse> {
  if (!isSupabaseAdminConfigured()) {
    return getFallbackPublicConfig();
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: configRow, error: configError } = await supabase
      .from("site_config")
      .select("*")
      .eq("id", 1)
      .maybeSingle<SiteConfig>();

    if (configError || !configRow) {
      return getFallbackPublicConfig();
    }

    const now = new Date();
    const unlockTimeMs = Date.parse(configRow.unlock_at);
    const isUnlocked = Boolean(
      configRow.preview_unlocked ||
        (!Number.isNaN(unlockTimeMs) && now.getTime() >= unlockTimeMs)
    );

    if (!isUnlocked) {
      // Strict Lock: never expose unlocked copy, voice note, scratch secret, or gallery before unlock
      return {
        isUnlocked: false,
        previewUnlocked: false,
        reactionRequired: Boolean(configRow.reaction_required ?? true),
        splashImageUrl: configRow.splash_image_url ?? null,
        serverNow: now.toISOString(),
        unlockAt: configRow.unlock_at,
        countdownTitle: configRow.countdown_title,
        countdownSubtitle: configRow.countdown_subtitle,
        bgMusicUrl: configRow.bg_music_url ?? null,
        unlockedContent: null,
        configured: true,
      };
    }

    const { data: galleryRows } = await supabase
      .from("gallery_items")
      .select("id, media_type, media_url, caption, display_order")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true });

    const gallery: PublicGalleryItem[] = (galleryRows ?? []).map((item) => ({
      id: item.id,
      media_type: item.media_type,
      media_url: item.media_url,
      caption: item.caption ?? "",
      display_order: item.display_order ?? 0,
    }));

    return {
      isUnlocked: true,
      previewUnlocked: Boolean(configRow.preview_unlocked),
      reactionRequired: Boolean(configRow.reaction_required ?? true),
      splashImageUrl: configRow.splash_image_url ?? null,
      serverNow: now.toISOString(),
      unlockAt: configRow.unlock_at,
      countdownTitle: configRow.countdown_title,
      countdownSubtitle: configRow.countdown_subtitle,
      bgMusicUrl: configRow.bg_music_url ?? null,
      unlockedContent: {
        relationshipStartDate: configRow.relationship_start_date,
        counterSubtitle: configRow.counter_subtitle,
        revealTitle: configRow.reveal_title,
        revealSubtitle: configRow.reveal_subtitle,
        letterTitle: configRow.letter_title,
        letterBody: configRow.letter_body,
        voiceNoteUrl: configRow.voice_note_url ?? null,
        scratchEnabled: Boolean(configRow.scratch_enabled),
        scratchPromptText: configRow.scratch_prompt_text,
        scratchRevealText: configRow.scratch_reveal_text,
        scratchRevealImageUrl: configRow.scratch_reveal_image_url ?? null,
        gallery,
      },
      configured: true,
    };
  } catch {
    return getFallbackPublicConfig();
  }
}
