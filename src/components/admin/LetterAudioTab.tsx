"use client";

import { Eye, FileAudio, Mail, Mic, Music2, Save, Sparkles, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import type { SiteConfig } from "@/lib/types";
import { uploadFileWithSignedUrl } from "@/lib/upload-client";

interface LetterAudioTabProps {
  config: SiteConfig;
  onSave: (patch: Partial<SiteConfig>) => Promise<boolean>;
  onNotify: (type: "success" | "error", message: string) => void;
}

export default function LetterAudioTab({
  config,
  onSave,
  onNotify,
}: LetterAudioTabProps) {
  const [letterTitle, setLetterTitle] = useState(config.letter_title);
  const [letterBody, setLetterBody] = useState(config.letter_body);
  const [showPreview, setShowPreview] = useState(false);
  const [savingLetter, setSavingLetter] = useState(false);

  const [bgMusicProgress, setBgMusicProgress] = useState<number | null>(null);
  const [voiceNoteProgress, setVoiceNoteProgress] = useState<number | null>(null);

  const handleSaveLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLetter(true);
    await onSave({
      letter_title: letterTitle,
      letter_body: letterBody,
    });
    setSavingLetter(false);
  };

  const cleanupOldStorage = async (storagePath: string | null) => {
    if (!storagePath) return;
    await fetch("/api/admin/media", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bucket: "audio", storagePath }),
    }).catch(() => undefined);
  };

  const handleAudioUpload = async (
    kind: "bg" | "voice",
    file: File | undefined
  ) => {
    if (!file) return;
    const setProgress = kind === "bg" ? setBgMusicProgress : setVoiceNoteProgress;

    try {
      setProgress(2);
      const uploaded = await uploadFileWithSignedUrl({
        bucket: "audio",
        folder: kind,
        file,
        onProgress: setProgress,
      });

      const oldPath =
        kind === "bg" ? config.bg_music_storage_path : config.voice_note_storage_path;

      const patch: Partial<SiteConfig> =
        kind === "bg"
          ? {
              bg_music_url: uploaded.publicUrl,
              bg_music_storage_path: uploaded.path,
            }
          : {
              voice_note_url: uploaded.publicUrl,
              voice_note_storage_path: uploaded.path,
            };

      const saved = await onSave(patch);
      if (saved && oldPath && oldPath !== uploaded.path) {
        await cleanupOldStorage(oldPath);
      }
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error ? err.message : "Failed to upload audio file."
      );
    } finally {
      setProgress(null);
    }
  };

  const handleRemoveAudio = async (kind: "bg" | "voice") => {
    const oldPath =
      kind === "bg" ? config.bg_music_storage_path : config.voice_note_storage_path;

    const patch: Partial<SiteConfig> =
      kind === "bg"
        ? { bg_music_url: null, bg_music_storage_path: null }
        : { voice_note_url: null, voice_note_storage_path: null };

    const saved = await onSave(patch);
    if (saved && oldPath) {
      await cleanupOldStorage(oldPath);
    }
  };

  return (
    <div className="space-y-6">
      {/* Written Card / Letter Editor */}
      <form onSubmit={(e) => void handleSaveLetter(e)} className="glass-card space-y-4 rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#fae5ba]">
            <Mail className="h-4 w-4 text-[#e8a0bf]" />
            <span>Written Letter Card</span>
          </div>
          <button
            type="button"
            onClick={() => setShowPreview((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#f5d08a]/30 bg-[#0a0d1c]/80 px-3 py-1 text-xs font-medium text-[#fae5ba] transition hover:border-[#f5d08a]/60"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{showPreview ? "Edit Text" : "Live Preview"}</span>
          </button>
        </div>

        {!showPreview ? (
          <>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Letter Title (English or العربية)
              </label>
              <input
                type="text"
                dir="auto"
                value={letterTitle}
                onChange={(e) => setLetterTitle(e.target.value)}
                className="w-full rounded-xl border border-[#f5d08a]/25 bg-[#070914]/80 px-3.5 py-2.5 text-sm text-[#fff7e6] focus:border-[#f5d08a]/65 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Letter Body (supports multi-paragraph &amp; auto RTL/LTR)
              </label>
              <textarea
                dir="auto"
                rows={9}
                value={letterBody}
                onChange={(e) => setLetterBody(e.target.value)}
                className="w-full resize-y rounded-xl border border-[#f5d08a]/25 bg-[#070914]/80 px-3.5 py-3 text-sm leading-relaxed text-[#fff7e6] focus:border-[#f5d08a]/65 focus:outline-none"
              />
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-[#f5d08a]/25 bg-[#070914]/70 p-5">
            <h3 dir="auto" className="gold-gradient-text font-serif text-2xl font-semibold">
              {letterTitle || "Untitled Letter"}
            </h3>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-100/90">
              {letterBody.split(/\n+/).map((p, idx) => (
                <p key={idx} dir="auto" className="whitespace-pre-wrap">
                  {p}
                </p>
              ))}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={savingLetter}
          className="gold-shimmer-btn flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-[#fff6e3] transition active:scale-[0.98] disabled:opacity-50"
        >
          {savingLetter ? (
            <Sparkles className="h-4 w-4 animate-spin text-[#f5d08a]" />
          ) : (
            <Save className="h-4 w-4 text-[#f5d08a]" />
          )}
          <span>{savingLetter ? "Saving Letter..." : "Save Letter"}</span>
        </button>
      </form>

      {/* Background Music Manager */}
      <div className="glass-card space-y-4 rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#fae5ba]">
            <Music2 className="h-4 w-4 text-[#f5d08a]" />
            <span>Background Music</span>
          </div>
          {config.bg_music_url && (
            <button
              type="button"
              onClick={() => void handleRemoveAudio("bg")}
              className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3 w-3" />
              <span>Remove</span>
            </button>
          )}
        </div>

        <p className="text-xs text-slate-400">
          Loops gently after tapping &ldquo;Tap to Enter&rdquo; and automatically pauses during Voice Notes or Videos.
        </p>

        {config.bg_music_url ? (
          <audio controls src={config.bg_music_url} className="w-full" />
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-dashed border-[#f5d08a]/25 bg-[#070914]/50 px-4 py-3 text-xs text-slate-400">
            <FileAudio className="h-4 w-4 text-[#f5d08a]/70" />
            <span>No background music uploaded yet.</span>
          </div>
        )}

        {bgMusicProgress !== null && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-[#fae5ba]">
              <span>Uploading background music...</span>
              <span>{bgMusicProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-[#f5d08a] to-[#e8a0bf] transition-all"
                style={{ width: `${bgMusicProgress}%` }}
              />
            </div>
          </div>
        )}

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#f5d08a]/35 bg-[#f5d08a]/10 px-4 py-2.5 text-xs font-semibold text-[#fae5ba] transition hover:border-[#f5d08a]/65">
          <Upload className="h-3.5 w-3.5 text-[#f5d08a]" />
          <span>{config.bg_music_url ? "Replace Background Music" : "Upload Background Music (.mp3, .wav, .m4a)"}</span>
          <input
            type="file"
            accept=".mp3,.wav,.m4a,.ogg,.aac,audio/*"
            className="hidden"
            disabled={bgMusicProgress !== null}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              void handleAudioUpload("bg", f);
            }}
          />
        </label>
      </div>

      {/* Personal Voice Note Manager */}
      <div className="glass-card space-y-4 rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#fae5ba]">
            <Mic className="h-4 w-4 text-[#e8a0bf]" />
            <span>Personal Voice Note</span>
          </div>
          {config.voice_note_url && (
            <button
              type="button"
              onClick={() => void handleRemoveAudio("voice")}
              className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3 w-3" />
              <span>Remove</span>
            </button>
          )}
        </div>

        <p className="text-xs text-slate-400">
          Played in the custom waveform player. Automatically ducks &amp; pauses background music while playing.
        </p>

        {config.voice_note_url ? (
          <audio controls src={config.voice_note_url} className="w-full" />
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-dashed border-[#f5d08a]/25 bg-[#070914]/50 px-4 py-3 text-xs text-slate-400">
            <FileAudio className="h-4 w-4 text-[#e8a0bf]/70" />
            <span>No voice note uploaded yet.</span>
          </div>
        )}

        {voiceNoteProgress !== null && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-[#fae5ba]">
              <span>Uploading voice note...</span>
              <span>{voiceNoteProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-[#f5d08a] to-[#e8a0bf] transition-all"
                style={{ width: `${voiceNoteProgress}%` }}
              />
            </div>
          </div>
        )}

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#f5d08a]/35 bg-[#f5d08a]/10 px-4 py-2.5 text-xs font-semibold text-[#fae5ba] transition hover:border-[#f5d08a]/65">
          <Upload className="h-3.5 w-3.5 text-[#e8a0bf]" />
          <span>{config.voice_note_url ? "Replace Voice Note" : "Upload Voice Note (.mp3, .wav, .m4a, .ogg)"}</span>
          <input
            type="file"
            accept=".mp3,.wav,.m4a,.ogg,.aac,audio/*"
            className="hidden"
            disabled={voiceNoteProgress !== null}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              void handleAudioUpload("voice", f);
            }}
          />
        </label>
      </div>
    </div>
  );
}
