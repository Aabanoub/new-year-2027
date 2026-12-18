"use client";

import { Check, Download, Eye, RefreshCw, Trash2, Video } from "lucide-react";
import { useState } from "react";
import type { ReactionVideoItem } from "@/lib/types";

interface ReactionsTabProps {
  reactions: ReactionVideoItem[];
  onRefresh: () => Promise<void>;
  onToggleRead: (id: string, isRead: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function ReactionsTab({
  reactions,
  onRefresh,
  onToggleRead,
  onDelete,
}: ReactionsTabProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  };

  const unreadCount = reactions.filter((r) => !r.is_read).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#fae5ba]">
            Selfie Reaction Videos
          </h2>
          <p className="text-xs text-slate-400">
            {reactions.length} recorded &bull; {unreadCount} unwatched
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={refreshing}
          className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-[#fae5ba] transition hover:border-[#f5d08a]/50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {reactions.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <Video className="mb-3 h-8 w-8 text-[#f5d08a]/50" />
          <p className="text-sm font-medium text-[#fae5ba]">
            No reaction videos recorded yet
          </p>
          <p className="mt-1 max-w-xs text-xs text-slate-400">
            When she opens the site, enables her front selfie camera, and saves her reaction video, it will appear right here to watch and download.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reactions.map((item) => {
            const busy = busyId === item.id;
            const formattedDate = new Date(item.created_at).toLocaleString();

            return (
              <div
                key={item.id}
                className={`glass-card overflow-hidden rounded-2xl p-4 transition ${
                  !item.is_read ? "border-[#f5d08a]/50 bg-[#f5d08a]/[0.05]" : ""
                }`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!item.is_read && (
                      <span className="h-2 w-2 rounded-full bg-[#e8a0bf] shadow-[0_0_8px_#e8a0bf]" />
                    )}
                    <span className="text-[11px] text-slate-300">{formattedDate}</span>
                    <span className="rounded-full border border-[#f5d08a]/30 bg-[#f5d08a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#fae5ba] tabular-nums">
                      {formatDuration(item.duration_seconds)}
                    </span>
                    <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-slate-300">
                      {item.stage_context}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={item.media_url}
                      download={`reaction-${item.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[#f5d08a]/25 bg-[#0a0d1c]/80 px-2.5 py-1 text-[11px] font-medium text-[#fae5ba] transition hover:border-[#f5d08a]/55"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download</span>
                    </a>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusyId(item.id);
                        await onToggleRead(item.id, !item.is_read);
                        setBusyId(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#f5d08a]/25 bg-[#0a0d1c]/80 px-2.5 py-1 text-[11px] font-medium text-[#fae5ba] transition hover:border-[#f5d08a]/55 disabled:opacity-50"
                    >
                      {item.is_read ? (
                        <>
                          <Eye className="h-3 w-3 text-slate-400" />
                          <span>Mark Unwatched</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3 w-3 text-[#f5d08a]" />
                          <span>Mark Watched</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      aria-label="Delete reaction video"
                      onClick={async () => {
                        setBusyId(item.id);
                        await onDelete(item.id);
                        setBusyId(null);
                      }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/10 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <video
                  controls
                  playsInline
                  preload="metadata"
                  src={item.media_url}
                  className="max-h-[420px] w-full rounded-xl border border-[#f5d08a]/20 bg-black"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
