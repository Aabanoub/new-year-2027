"use client";

import Image from "next/image";
import { Image as ImageIcon, Save, Sparkles, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import type { SiteConfig } from "@/lib/types";
import { uploadFileWithSignedUrl } from "@/lib/upload-client";

interface ScratchTabProps {
  config: SiteConfig;
  onSave: (patch: Partial<SiteConfig>) => Promise<boolean>;
  onNotify: (type: "success" | "error", message: string) => void;
}

export default function ScratchTab({
  config,
  onSave,
  onNotify,
}: ScratchTabProps) {
  const [enabled, setEnabled] = useState(config.scratch_enabled);
  const [promptText, setPromptText] = useState(config.scratch_prompt_text);
  const [revealText, setRevealText] = useState(config.scratch_reveal_text);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const cleanupOldImage = async (storagePath: string | null) => {
    if (!storagePath) return;
    await fetch("/api/admin/media", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bucket: "gallery", storagePath }),
    }).catch(() => undefined);
  };

  const handleUploadSecretImage = async (file: File | undefined) => {
    if (!file) return;
    try {
      setUploadProgress(2);
      const uploaded = await uploadFileWithSignedUrl({
        bucket: "gallery",
        folder: "scratch",
        file,
        onProgress: setUploadProgress,
      });

      const oldPath = config.scratch_reveal_storage_path;
      const saved = await onSave({
        scratch_reveal_image_url: uploaded.publicUrl,
        scratch_reveal_storage_path: uploaded.path,
      });

      if (saved && oldPath && oldPath !== uploaded.path) {
        await cleanupOldImage(oldPath);
      }
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to upload scratch image."
      );
    } finally {
      setUploadProgress(null);
    }
  };

  const handleRemoveImage = async () => {
    const oldPath = config.scratch_reveal_storage_path;
    const saved = await onSave({
      scratch_reveal_image_url: null,
      scratch_reveal_storage_path: null,
    });
    if (saved && oldPath) {
      await cleanupOldImage(oldPath);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onSave({
      scratch_enabled: enabled,
      scratch_prompt_text: promptText,
      scratch_reveal_text: revealText,
    });
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <form onSubmit={(e) => void handleSubmit(e)} className="glass-card space-y-5 rounded-2xl p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#fae5ba]">
              <Sparkles className="h-4 w-4 text-[#f5d08a]" />
              <span>Gold Foil Scratch Card</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Enable or hide the interactive champagne-gold scratch card on the unlocked page.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={() => setEnabled((prev) => !prev)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition ${
              enabled
                ? "border-[#f5d08a] bg-[#f5d08a]/30"
                : "border-white/15 bg-white/10"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full transition-transform ${
                enabled ? "translate-x-6 bg-[#f5d08a]" : "translate-x-1 bg-slate-300"
              }`}
            />
          </button>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Foil Prompt Text (shown on top of gold foil)
          </label>
          <input
            type="text"
            dir="auto"
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            className="w-full rounded-xl border border-[#f5d08a]/25 bg-[#070914]/80 px-3.5 py-2.5 text-sm text-[#fff7e6] focus:border-[#f5d08a]/65 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            Hidden Reveal Message (English or العربية)
          </label>
          <textarea
            dir="auto"
            rows={4}
            value={revealText}
            onChange={(e) => setRevealText(e.target.value)}
            className="w-full resize-y rounded-xl border border-[#f5d08a]/25 bg-[#070914]/80 px-3.5 py-3 text-sm leading-relaxed text-[#fff7e6] focus:border-[#f5d08a]/65 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="gold-shimmer-btn flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-[#fff6e3] transition active:scale-[0.98] disabled:opacity-50"
        >
          <Save className="h-4 w-4 text-[#f5d08a]" />
          <span>{saving ? "Saving..." : "Save Scratch Card Settings"}</span>
        </button>
      </form>

      {/* Secret Reveal Photo Uploader */}
      <div className="glass-card space-y-4 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#fae5ba]">
            <ImageIcon className="h-4 w-4 text-[#e8a0bf]" />
            <span>Optional Secret Reveal Photo</span>
          </div>
          {config.scratch_reveal_image_url && (
            <button
              type="button"
              onClick={() => void handleRemoveImage()}
              className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3 w-3" />
              <span>Remove Photo</span>
            </button>
          )}
        </div>

        {config.scratch_reveal_image_url ? (
          <div className="overflow-hidden rounded-xl border border-[#f5d08a]/25">
            <Image
              src={config.scratch_reveal_image_url}
              alt="Secret scratch reveal"
              width={900}
              height={600}
              unoptimized
              className="max-h-64 w-full object-cover"
            />
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#f5d08a]/25 bg-[#070914]/50 px-4 py-6 text-center text-xs text-slate-400">
            No secret photo uploaded. Only the reveal message will appear under the foil.
          </div>
        )}

        {uploadProgress !== null && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-[#fae5ba]">
              <span>Uploading secret photo...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-[#f5d08a] to-[#e8a0bf] transition-all"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#f5d08a]/35 bg-[#f5d08a]/10 px-4 py-2.5 text-xs font-semibold text-[#fae5ba] transition hover:border-[#f5d08a]/65">
          <Upload className="h-3.5 w-3.5 text-[#f5d08a]" />
          <span>
            {config.scratch_reveal_image_url ? "Replace Secret Photo" : "Upload Secret Photo"}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            disabled={uploadProgress !== null}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              void handleUploadSecretImage(f);
            }}
          />
        </label>
      </div>
    </div>
  );
}
