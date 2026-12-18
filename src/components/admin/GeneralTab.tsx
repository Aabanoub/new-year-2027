"use client";

import Image from "next/image";
import { Camera, Clock, Eye, Heart, Image as ImageIcon, RotateCcw, Save, Sparkles, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import type { SiteConfig } from "@/lib/types";
import { uploadFileWithSignedUrl } from "@/lib/upload-client";

interface GeneralTabProps {
  config: SiteConfig;
  onSave: (patch: Partial<SiteConfig>) => Promise<boolean>;
  onNotify: (type: "success" | "error", message: string) => void;
}

function isoToLocalInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function localInputToIso(val: string, fallbackIso: string): string {
  if (!val) return fallbackIso;
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) return fallbackIso;
  return parsed.toISOString();
}

function formatCairoPreview(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "Invalid date";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Cairo",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(ms));
  } catch {
    return iso;
  }
}

export default function GeneralTab({ config, onSave, onNotify }: GeneralTabProps) {
  const [unlockAtInput, setUnlockAtInput] = useState(() =>
    isoToLocalInput(config.unlock_at)
  );
  const [relationshipInput, setRelationshipInput] = useState(() =>
    isoToLocalInput(config.relationship_start_date)
  );
  const [previewUnlocked, setPreviewUnlocked] = useState(config.preview_unlocked);
  const [reactionRequired, setReactionRequired] = useState(
    config.reaction_required ?? true
  );
  const [countdownTitle, setCountdownTitle] = useState(config.countdown_title);
  const [countdownSubtitle, setCountdownSubtitle] = useState(config.countdown_subtitle);
  const [revealTitle, setRevealTitle] = useState(config.reveal_title);
  const [revealSubtitle, setRevealSubtitle] = useState(config.reveal_subtitle);
  const [counterSubtitle, setCounterSubtitle] = useState(config.counter_subtitle);
  const [saving, setSaving] = useState(false);
  const [splashProgress, setSplashProgress] = useState<number | null>(null);

  const cleanupOldSplash = async (storagePath: string | null) => {
    if (!storagePath) return;
    await fetch("/api/admin/media", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bucket: "gallery", storagePath }),
    }).catch(() => undefined);
  };

  const handleSplashUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      setSplashProgress(2);
      const uploaded = await uploadFileWithSignedUrl({
        bucket: "gallery",
        folder: "splash",
        file,
        onProgress: setSplashProgress,
      });

      const oldPath = config.splash_image_storage_path;
      const saved = await onSave({
        splash_image_url: uploaded.publicUrl,
        splash_image_storage_path: uploaded.path,
      });
      if (saved && oldPath && oldPath !== uploaded.path) {
        await cleanupOldSplash(oldPath);
      }
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to upload splash picture."
      );
    } finally {
      setSplashProgress(null);
    }
  };

  const handleRemoveSplash = async () => {
    const oldPath = config.splash_image_storage_path;
    const saved = await onSave({
      splash_image_url: null,
      splash_image_storage_path: null,
    });
    if (saved && oldPath) {
      await cleanupOldSplash(oldPath);
    }
  };

  const previewUnlockIso = localInputToIso(unlockAtInput, config.unlock_at);
  const previewRelationshipIso = localInputToIso(
    relationshipInput,
    config.relationship_start_date
  );

  const handleTogglePreview = async () => {
    const next = !previewUnlocked;
    setPreviewUnlocked(next);
    await onSave({ preview_unlocked: next });
  };

  const handleToggleReactionRequired = async () => {
    const next = !reactionRequired;
    setReactionRequired(next);
    await onSave({ reaction_required: next });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onSave({
      unlock_at: previewUnlockIso,
      relationship_start_date: previewRelationshipIso,
      preview_unlocked: previewUnlocked,
      reaction_required: reactionRequired,
      countdown_title: countdownTitle,
      countdown_subtitle: countdownSubtitle,
      reveal_title: revealTitle,
      reveal_subtitle: revealSubtitle,
      counter_subtitle: counterSubtitle,
    });
    setSaving(false);
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
      {/* Preview / Force Unlock Toggle */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#fae5ba]">
              <Eye className="h-4 w-4 text-[#e8a0bf]" />
              <span>Force Unlock / Preview Mode</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Test the complete midnight reveal and unlocked surprise on{" "}
              <code className="text-[#f5d08a]">/</code> before Jan 1 without modifying the real countdown timestamp.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={previewUnlocked}
            onClick={() => void handleTogglePreview()}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition ${
              previewUnlocked
                ? "border-[#f5d08a] bg-[#f5d08a]/30"
                : "border-white/15 bg-white/10"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full transition-transform ${
                previewUnlocked
                  ? "translate-x-6 bg-[#f5d08a]"
                  : "translate-x-1 bg-slate-300"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Selfie Reaction Camera Gate Toggle */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#fae5ba]">
              <Camera className="h-4 w-4 text-[#f5d08a]" />
              <span>Require Front Camera Reaction Gate</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Locks the site behind the selfie camera prompt so she must allow &amp; start recording her reaction video before seeing anything. Videos appear in the <strong>Reactions</strong> tab.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={reactionRequired}
            onClick={() => void handleToggleReactionRequired()}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition ${
              reactionRequired
                ? "border-[#f5d08a] bg-[#f5d08a]/30"
                : "border-white/15 bg-white/10"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full transition-transform ${
                reactionRequired
                  ? "translate-x-6 bg-[#f5d08a]"
                  : "translate-x-1 bg-slate-300"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Splash Screen Picture */}
      <div className="glass-card space-y-4 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#fae5ba]">
            <ImageIcon className="h-4 w-4 text-[#e8a0bf]" />
            <span>Welcome Screen Picture</span>
          </div>
          {config.splash_image_url && (
            <button
              type="button"
              onClick={() => void handleRemoveSplash()}
              className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3 w-3" />
              <span>Remove</span>
            </button>
          )}
        </div>

        <p className="text-xs text-slate-400">
          Displayed inside the circular emblem at the top of the opening screen.
        </p>

        {config.splash_image_url ? (
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-[#f5d08a]/50 shadow-[0_0_24px_rgba(245,208,138,0.22)]">
              <Image
                src={config.splash_image_url}
                alt="Welcome splash picture"
                width={160}
                height={160}
                unoptimized
                className="h-full w-full object-cover"
              />
            </div>
            <span className="text-xs text-[#fae5ba]">Active splash emblem photo</span>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#f5d08a]/25 bg-[#070914]/50 px-4 py-4 text-xs text-slate-400">
            No photo uploaded yet (shows sparkle emblem by default).
          </div>
        )}

        {splashProgress !== null && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-[#fae5ba]">
              <span>Uploading picture...</span>
              <span>{splashProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-[#f5d08a] to-[#e8a0bf] transition-all"
                style={{ width: `${splashProgress}%` }}
              />
            </div>
          </div>
        )}

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#f5d08a]/35 bg-[#f5d08a]/10 px-4 py-2.5 text-xs font-semibold text-[#fae5ba] transition hover:border-[#f5d08a]/65">
          <Upload className="h-3.5 w-3.5 text-[#f5d08a]" />
          <span>{config.splash_image_url ? "Replace Picture" : "Upload Picture"}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            disabled={splashProgress !== null}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              void handleSplashUpload(f);
            }}
          />
        </label>
      </div>

      {/* Countdown Lock Settings */}
      <div className="glass-card space-y-4 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#fae5ba]">
            <Clock className="h-4 w-4 text-[#f5d08a]" />
            <span>Countdown Lock Screen</span>
          </div>
          <button
            type="button"
            onClick={() =>
              setUnlockAtInput(isoToLocalInput("2027-01-01T00:00:00+02:00"))
            }
            className="inline-flex items-center gap-1 text-[11px] text-[#f5d08a]/85 hover:underline"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Default 2027 Midnight</span>
          </button>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Target Unlock Date &amp; Time
          </label>
          <input
            type="datetime-local"
            value={unlockAtInput}
            onChange={(e) => setUnlockAtInput(e.target.value)}
            className="w-full rounded-xl border border-[#f5d08a]/25 bg-[#070914]/80 px-3.5 py-2.5 text-sm text-[#fff7e6] focus:border-[#f5d08a]/65 focus:outline-none"
          />
          <p className="mt-1.5 text-[11px] text-slate-400">
            Cairo Time (Africa/Cairo):{" "}
            <span className="text-[#fae5ba]">{formatCairoPreview(previewUnlockIso)}</span>
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Countdown Teaser Headline
          </label>
          <input
            type="text"
            dir="auto"
            value={countdownTitle}
            onChange={(e) => setCountdownTitle(e.target.value)}
            className="w-full rounded-xl border border-[#f5d08a]/25 bg-[#070914]/80 px-3.5 py-2.5 text-sm text-[#fff7e6] focus:border-[#f5d08a]/65 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Countdown Teaser Subtitle
          </label>
          <input
            type="text"
            dir="auto"
            value={countdownSubtitle}
            onChange={(e) => setCountdownSubtitle(e.target.value)}
            className="w-full rounded-xl border border-[#f5d08a]/25 bg-[#070914]/80 px-3.5 py-2.5 text-sm text-[#fff7e6] focus:border-[#f5d08a]/65 focus:outline-none"
          />
        </div>
      </div>

      {/* Reveal & Time Together Settings */}
      <div className="glass-card space-y-4 rounded-2xl p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#fae5ba]">
          <Heart className="h-4 w-4 text-[#e8a0bf]" />
          <span>Midnight Greeting &amp; Time Together</span>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Post-Unlock Title
          </label>
          <input
            type="text"
            dir="auto"
            value={revealTitle}
            onChange={(e) => setRevealTitle(e.target.value)}
            className="w-full rounded-xl border border-[#f5d08a]/25 bg-[#070914]/80 px-3.5 py-2.5 text-sm text-[#fff7e6] focus:border-[#f5d08a]/65 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Post-Unlock Subtitle
          </label>
          <input
            type="text"
            dir="auto"
            value={revealSubtitle}
            onChange={(e) => setRevealSubtitle(e.target.value)}
            className="w-full rounded-xl border border-[#f5d08a]/25 bg-[#070914]/80 px-3.5 py-2.5 text-sm text-[#fff7e6] focus:border-[#f5d08a]/65 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Relationship Start Date &amp; Time
          </label>
          <input
            type="datetime-local"
            value={relationshipInput}
            onChange={(e) => setRelationshipInput(e.target.value)}
            className="w-full rounded-xl border border-[#f5d08a]/25 bg-[#070914]/80 px-3.5 py-2.5 text-sm text-[#fff7e6] focus:border-[#f5d08a]/65 focus:outline-none"
          />
          <p className="mt-1.5 text-[11px] text-slate-400">
            Cairo Time:{" "}
            <span className="text-[#fae5ba]">
              {formatCairoPreview(previewRelationshipIso)}
            </span>
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Time Together Subtitle
          </label>
          <input
            type="text"
            dir="auto"
            value={counterSubtitle}
            onChange={(e) => setCounterSubtitle(e.target.value)}
            className="w-full rounded-xl border border-[#f5d08a]/25 bg-[#070914]/80 px-3.5 py-2.5 text-sm text-[#fff7e6] focus:border-[#f5d08a]/65 focus:outline-none"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="gold-shimmer-btn flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-[#fff6e3] transition active:scale-[0.98] disabled:opacity-50"
      >
        {saving ? <Sparkles className="h-4 w-4 animate-spin text-[#f5d08a]" /> : <Save className="h-4 w-4 text-[#f5d08a]" />}
        <span>{saving ? "Saving Settings..." : "Save General Settings"}</span>
      </button>
    </form>
  );
}
