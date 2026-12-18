export interface SiteConfig {
  id: number;
  unlock_at: string;
  relationship_start_date: string;
  counter_subtitle: string;
  preview_unlocked: boolean;
  countdown_title: string;
  countdown_subtitle: string;
  reveal_title: string;
  reveal_subtitle: string;
  letter_title: string;
  letter_body: string;
  bg_music_url: string | null;
  bg_music_storage_path: string | null;
  voice_note_url: string | null;
  voice_note_storage_path: string | null;
  scratch_enabled: boolean;
  scratch_prompt_text: string;
  scratch_reveal_text: string;
  scratch_reveal_image_url: string | null;
  scratch_reveal_storage_path: string | null;
  splash_image_url: string | null;
  splash_image_storage_path: string | null;
  reaction_required: boolean;
  updated_at: string;
}

export interface GalleryItem {
  id: string;
  media_type: "image" | "video";
  media_url: string;
  storage_path: string;
  caption: string;
  display_order: number;
  created_at: string;
}

export interface PublicGalleryItem {
  id: string;
  media_type: "image" | "video";
  media_url: string;
  caption: string;
  display_order: number;
}

export interface UnlockedContent {
  relationshipStartDate: string;
  counterSubtitle: string;
  revealTitle: string;
  revealSubtitle: string;
  letterTitle: string;
  letterBody: string;
  voiceNoteUrl: string | null;
  scratchEnabled: boolean;
  scratchPromptText: string;
  scratchRevealText: string;
  scratchRevealImageUrl: string | null;
  gallery: PublicGalleryItem[];
}

export interface PublicConfigResponse {
  isUnlocked: boolean;
  previewUnlocked: boolean;
  reactionRequired: boolean;
  splashImageUrl: string | null;
  serverNow: string;
  unlockAt: string;
  countdownTitle: string;
  countdownSubtitle: string;
  bgMusicUrl: string | null;
  unlockedContent: UnlockedContent | null;
  configured: boolean;
}

export interface WishItem {
  id: string;
  wish_text: string;
  is_read: boolean;
  created_at: string;
}

export interface ReactionVideoItem {
  id: string;
  media_url: string;
  storage_path: string;
  mime_type: string;
  duration_seconds: number;
  stage_context: "countdown" | "reveal" | "unlocked" | "experience";
  is_read: boolean;
  created_at: string;
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
}
