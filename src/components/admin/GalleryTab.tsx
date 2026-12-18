"use client";

import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  Film,
  Image as ImageIcon,
  Save,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useState } from "react";
import type { GalleryItem } from "@/lib/types";
import { uploadFileWithSignedUrl } from "@/lib/upload-client";

interface GalleryTabProps {
  items: GalleryItem[];
  onRefresh: () => Promise<void>;
  onNotify: (type: "success" | "error", message: string) => void;
}

interface UploadTask {
  id: string;
  name: string;
  progress: number;
  error?: string;
}

function detectMediaType(file: File): "image" | "video" | null {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  const lower = file.name.toLowerCase();
  if (/\.(jpg|jpeg|png|webp|gif|heic)$/.test(lower)) return "image";
  if (/\.(mp4|mov|webm|m4v)$/.test(lower)) return "video";
  return null;
}

export default function GalleryTab({
  items,
  onRefresh,
  onNotify,
}: GalleryTabProps) {
  const [uploads, setUploads] = useState<UploadTask[]>([]);
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);

    for (const file of files) {
      const mediaType = detectMediaType(file);
      const taskId = `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      if (!mediaType) {
        onNotify("error", `Unsupported file format: ${file.name}`);
        continue;
      }

      setUploads((prev) => [...prev, { id: taskId, name: file.name, progress: 2 }]);

      try {
        const uploaded = await uploadFileWithSignedUrl({
          bucket: "gallery",
          file,
          onProgress: (pct) => {
            setUploads((prev) =>
              prev.map((u) => (u.id === taskId ? { ...u, progress: pct } : u))
            );
          },
        });

        const res = await fetch("/api/admin/gallery", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            media_type: mediaType,
            media_url: uploaded.publicUrl,
            storage_path: uploaded.path,
            caption: "",
          }),
        });

        if (!res.ok) {
          throw new Error("Could not save gallery item.");
        }

        setUploads((prev) => prev.filter((u) => u.id !== taskId));
        await onRefresh();
        onNotify("success", `Uploaded ${file.name}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Upload failed";
        setUploads((prev) =>
          prev.map((u) => (u.id === taskId ? { ...u, error: msg } : u))
        );
        onNotify("error", `${file.name}: ${msg}`);
      }
    }
  };

  const handleSaveCaption = async (item: GalleryItem) => {
    const nextCaption = captions[item.id] ?? item.caption ?? "";
    setBusyId(item.id);
    try {
      const res = await fetch("/api/admin/gallery", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, caption: nextCaption }),
      });
      if (!res.ok) throw new Error("Failed to save caption.");
      await onRefresh();
      onNotify("success", "Caption saved.");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;

    const reordered = [...items];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);

    try {
      const res = await fetch("/api/admin/gallery", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: reordered.map((i) => i.id) }),
      });
      if (!res.ok) throw new Error("Reorder failed.");
      await onRefresh();
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Reorder failed.");
    }
  };

  const handleDelete = async (item: GalleryItem) => {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/gallery?id=${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Could not delete item.");
      await onRefresh();
      onNotify("success", "Removed memory from gallery & storage.");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Multi-file Drag & Drop + Mobile File Picker */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`glass-card flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-9 text-center transition ${
          isDragging
            ? "border-[#f5d08a] bg-[#f5d08a]/10"
            : "border-[#f5d08a]/30 hover:border-[#f5d08a]/60"
        }`}
      >
        <UploadCloud className="mb-3 h-9 w-9 text-[#f5d08a]" />
        <p className="text-sm font-semibold text-[#fae5ba]">
          Upload Photos &amp; Videos
        </p>
        <p className="mt-1 max-w-xs text-xs text-slate-400">
          Tap to pick multiple files from your phone or drag &amp; drop here (.jpg, .png, .webp, .mp4, .mov, .webm)
        </p>
        <input
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,.gif,.mp4,.mov,.webm,image/*,video/*"
          className="hidden"
          onChange={(e) => {
            const files = e.target.files;
            void handleFiles(files);
            e.target.value = "";
          }}
        />
      </label>

      {/* Active Upload Progress Bars */}
      {uploads.length > 0 && (
        <div className="space-y-2.5">
          {uploads.map((task) => (
            <div key={task.id} className="glass-card rounded-xl p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-[#fae5ba]">{task.name}</span>
                <span className="tabular-nums text-slate-300">
                  {task.error ? "Error" : `${task.progress}%`}
                </span>
              </div>
              {task.error ? (
                <p className="mt-1 text-[11px] text-rose-300">{task.error}</p>
              ) : (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-[#f5d08a] to-[#e8a0bf] transition-all"
                    style={{ width: `${task.progress}%` }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Gallery Items List */}
      {items.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-10 text-center">
          <ImageIcon className="mb-2 h-8 w-8 text-[#f5d08a]/50" />
          <p className="text-sm font-medium text-[#fae5ba]">No gallery items yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Upload your favorite photos and videos above.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {items.map((item, idx) => {
            const currentCaption = captions[item.id] ?? item.caption ?? "";
            const isBusy = busyId === item.id;

            return (
              <div
                key={item.id}
                className="glass-card flex flex-col gap-3.5 rounded-2xl p-4 sm:flex-row sm:items-center"
              >
                {/* Thumbnail */}
                <div className="relative h-44 w-full shrink-0 overflow-hidden rounded-xl border border-[#f5d08a]/25 bg-[#070914] sm:h-28 sm:w-28">
                  {item.media_type === "image" ? (
                    <Image
                      src={item.media_url}
                      alt={item.caption || "Gallery thumbnail"}
                      width={400}
                      height={400}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <video
                      src={item.media_url}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover"
                    />
                  )}
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-medium text-[#fae5ba] backdrop-blur-sm">
                    {item.media_type === "video" ? (
                      <>
                        <Film className="h-3 w-3 text-[#e8a0bf]" />
                        <span>Video</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon className="h-3 w-3 text-[#f5d08a]" />
                        <span>Photo</span>
                      </>
                    )}
                  </span>
                </div>

                {/* Caption + Controls */}
                <div className="flex-1 space-y-2.5">
                  <input
                    type="text"
                    dir="auto"
                    placeholder="Add a sweet caption... (English or العربية)"
                    value={currentCaption}
                    onChange={(e) =>
                      setCaptions((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#f5d08a]/20 bg-[#070914]/80 px-3 py-2 text-xs text-[#fff7e6] placeholder:text-slate-500 focus:border-[#f5d08a]/60 focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void handleMove(idx, -1)}
                        aria-label="Move item up"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-300 transition hover:border-[#f5d08a]/50 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => void handleMove(idx, 1)}
                        aria-label="Move item down"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-300 transition hover:border-[#f5d08a]/50 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleSaveCaption(item)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#f5d08a]/35 bg-[#f5d08a]/10 px-3 py-1.5 text-xs font-medium text-[#fae5ba] transition hover:border-[#f5d08a]/65 disabled:opacity-50"
                      >
                        <Save className="h-3 w-3" />
                        <span>Save Caption</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(item)}
                        aria-label="Delete gallery item"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/10 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
