"use client";

import { Check, MailOpen, RefreshCw, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import type { WishItem } from "@/lib/types";

interface WishesTabProps {
  wishes: WishItem[];
  onRefresh: () => Promise<void>;
  onToggleRead: (id: string, isRead: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function WishesTab({
  wishes,
  onRefresh,
  onToggleRead,
  onDelete,
}: WishesTabProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  };

  const unreadCount = wishes.filter((w) => !w.is_read).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#fae5ba]">
            2027 Wishes Inbox
          </h2>
          <p className="text-xs text-slate-400">
            {wishes.length} total &bull; {unreadCount} unread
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

      {wishes.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <Star className="mb-3 h-8 w-8 text-[#f5d08a]/50" />
          <p className="text-sm font-medium text-[#fae5ba]">No wishes launched yet</p>
          <p className="mt-1 max-w-xs text-xs text-slate-400">
            When she writes and launches her 2027 wish from the public page, it will appear right here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {wishes.map((wish) => {
            const busy = busyId === wish.id;
            const formattedDate = new Date(wish.created_at).toLocaleString();
            return (
              <div
                key={wish.id}
                className={`glass-card rounded-2xl p-4 transition ${
                  !wish.is_read ? "border-[#f5d08a]/50 bg-[#f5d08a]/[0.06]" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {!wish.is_read && (
                      <span className="h-2 w-2 rounded-full bg-[#e8a0bf] shadow-[0_0_8px_#e8a0bf]" />
                    )}
                    <span className="text-[11px] text-slate-400">{formattedDate}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusyId(wish.id);
                        await onToggleRead(wish.id, !wish.is_read);
                        setBusyId(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#f5d08a]/25 bg-[#0a0d1c]/80 px-2.5 py-1 text-[11px] font-medium text-[#fae5ba] transition hover:border-[#f5d08a]/55 disabled:opacity-50"
                    >
                      {wish.is_read ? (
                        <>
                          <MailOpen className="h-3 w-3 text-slate-400" />
                          <span>Mark Unread</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3 w-3 text-[#f5d08a]" />
                          <span>Mark Read</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label="Delete wish"
                      onClick={async () => {
                        setBusyId(wish.id);
                        await onDelete(wish.id);
                        setBusyId(null);
                      }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/10 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p
                  dir="auto"
                  className="mt-3 text-sm leading-relaxed whitespace-pre-wrap text-[#fff7e6]"
                >
                  {wish.wish_text}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
