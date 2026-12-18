"use client";

import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Images,
  LogOut,
  Mail,
  Settings,
  Sparkles,
  Star,
  Video,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type {
  GalleryItem,
  ReactionVideoItem,
  SiteConfig,
  WishItem,
} from "@/lib/types";
import GalleryTab from "./GalleryTab";
import GeneralTab from "./GeneralTab";
import LetterAudioTab from "./LetterAudioTab";
import ReactionsTab from "./ReactionsTab";
import ScratchTab from "./ScratchTab";
import WishesTab from "./WishesTab";

type TabKey = "general" | "letter" | "scratch" | "gallery" | "wishes" | "reactions";

interface AdminDashboardProps {
  onLogout: () => void;
}

export default function AdminDashboard({ onLogout }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("general");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [wishes, setWishes] = useState<WishItem[]>([]);
  const [reactions, setReactions] = useState<ReactionVideoItem[]>([]);

  const [toast, setToast] = useState<{
    id: number;
    type: "success" | "error";
    message: string;
  } | null>(null);

  const notify = useCallback((type: "success" | "error", message: string) => {
    const id = Date.now();
    setToast({ id, type, message });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3500);
  }, []);

  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      try {
        const [cfgRes, galRes, wishRes, reactRes] = await Promise.all([
          fetch("/api/admin/config", { cache: "no-store" }),
          fetch("/api/admin/gallery", { cache: "no-store" }),
          fetch("/api/admin/wishes", { cache: "no-store" }),
          fetch("/api/admin/reactions", { cache: "no-store" }),
        ]);

        if (!active) return;

        if (
          cfgRes.status === 401 ||
          galRes.status === 401 ||
          wishRes.status === 401 ||
          reactRes.status === 401
        ) {
          onLogout();
          return;
        }

        if (!cfgRes.ok) {
          const errData = (await cfgRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error ?? "Failed to load admin configuration.");
        }

        const cfgJson = (await cfgRes.json()) as { config: SiteConfig };
        const galJson = galRes.ok
          ? ((await galRes.json()) as { items: GalleryItem[] })
          : { items: [] };
        const wishJson = wishRes.ok
          ? ((await wishRes.json()) as { wishes: WishItem[] })
          : { wishes: [] };
        const reactJson = reactRes.ok
          ? ((await reactRes.json()) as { reactions: ReactionVideoItem[] })
          : { reactions: [] };

        if (!active) return;
        setConfig(cfgJson.config);
        setGallery(galJson.items ?? []);
        setWishes(wishJson.wishes ?? []);
        setReactions(reactJson.reactions ?? []);
        setLoadError(null);
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : "Could not load dashboard data."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadInitial();
    return () => {
      active = false;
    };
  }, [onLogout]);

  const handleSaveConfig = async (patch: Partial<SiteConfig>): Promise<boolean> => {
    try {
      const res = await fetch("/api/admin/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      if (res.status === 401) {
        onLogout();
        return false;
      }

      const data = (await res.json()) as { config?: SiteConfig; error?: string };
      if (!res.ok || !data.config) {
        throw new Error(data.error ?? "Save failed.");
      }

      setConfig(data.config);
      notify("success", "Changes saved successfully.");
      return true;
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Could not save changes."
      );
      return false;
    }
  };

  const refreshGallery = async () => {
    const res = await fetch("/api/admin/gallery", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { items: GalleryItem[] };
      setGallery(json.items ?? []);
    }
  };

  const refreshWishes = async () => {
    const res = await fetch("/api/admin/wishes", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { wishes: WishItem[] };
      setWishes(json.wishes ?? []);
    }
  };

  const refreshReactions = async () => {
    const res = await fetch("/api/admin/reactions", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { reactions: ReactionVideoItem[] };
      setReactions(json.reactions ?? []);
    }
  };

  const handleToggleReactionRead = async (id: string, isRead: boolean) => {
    const res = await fetch("/api/admin/reactions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, is_read: isRead }),
    });
    if (res.ok) {
      setReactions((prev) =>
        prev.map((r) => (r.id === id ? { ...r, is_read: isRead } : r))
      );
    } else {
      notify("error", "Failed to update reaction status.");
    }
  };

  const handleDeleteReaction = async (id: string) => {
    const res = await fetch(`/api/admin/reactions?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setReactions((prev) => prev.filter((r) => r.id !== id));
      notify("success", "Reaction video deleted.");
    } else {
      notify("error", "Failed to delete reaction video.");
    }
  };

  const handleToggleWishRead = async (id: string, isRead: boolean) => {
    const res = await fetch("/api/admin/wishes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, is_read: isRead }),
    });
    if (res.ok) {
      setWishes((prev) =>
        prev.map((w) => (w.id === id ? { ...w, is_read: isRead } : w))
      );
    } else {
      notify("error", "Failed to update wish status.");
    }
  };

  const handleDeleteWish = async (id: string) => {
    const res = await fetch(`/api/admin/wishes?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setWishes((prev) => prev.filter((w) => w.id !== id));
      notify("success", "Wish deleted.");
    } else {
      notify("error", "Failed to delete wish.");
    }
  };

  const handleLogoutClick = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    onLogout();
  };

  const unreadWishes = wishes.filter((w) => !w.is_read).length;
  const unreadReactions = reactions.filter((r) => !r.is_read).length;

  const tabs: Array<{
    key: TabKey;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { key: "general", label: "General", icon: <Settings className="h-3.5 w-3.5" /> },
    { key: "letter", label: "Letter & Audio", icon: <Mail className="h-3.5 w-3.5" /> },
    { key: "scratch", label: "Scratch Card", icon: <Sparkles className="h-3.5 w-3.5" /> },
    { key: "gallery", label: "Gallery", icon: <Images className="h-3.5 w-3.5" /> },
    {
      key: "reactions",
      label: "Reactions",
      icon: <Video className="h-3.5 w-3.5" />,
      badge: unreadReactions > 0 ? unreadReactions : undefined,
    },
    {
      key: "wishes",
      label: "Wishes",
      icon: <Star className="h-3.5 w-3.5" />,
      badge: unreadWishes > 0 ? unreadWishes : undefined,
    },
  ];

  return (
    <div className="mx-auto min-h-dvh max-w-3xl px-4 py-6 safe-top safe-bottom sm:px-6 sm:py-10">
      {/* Top Bar */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="gold-gradient-text font-serif text-2xl font-bold sm:text-3xl">
            Midnight 2027 Studio
          </h1>
          <p className="text-xs text-slate-400">
            Manage countdown, love letter, audio, scratch secret, gallery &amp; wishes
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            target="_blank"
            className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-[#fae5ba] transition hover:border-[#f5d08a]/55"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#f5d08a]" />
            <span>Open Site</span>
          </Link>

          <button
            type="button"
            onClick={() => void handleLogoutClick()}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-rose-400/40 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav
        aria-label="Admin sections"
        className="mb-6 flex gap-2 overflow-x-auto pb-2"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                active
                  ? "border-[#f5d08a]/65 bg-gradient-to-r from-[#f5d08a]/25 to-[#e8a0bf]/15 text-[#fff6e3] shadow-[0_0_18px_rgba(245,208,138,0.2)]"
                  : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-[#f5d08a]/30"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e8a0bf] px-1 text-[10px] font-bold text-[#070914]">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Loading / Error / Content */}
      {loading ? (
        <div className="glass-card flex items-center justify-center rounded-2xl py-20 text-sm text-[#fae5ba]">
          Loading studio configuration...
        </div>
      ) : loadError || !config ? (
        <div className="glass-card rounded-2xl border-rose-500/35 p-6 text-center">
          <AlertCircle className="mx-auto mb-3 h-8 w-8 text-rose-300" />
          <p className="text-sm font-semibold text-rose-200">
            {loadError ?? "Configuration unavailable."}
          </p>
          <p className="mt-2 text-xs text-slate-400">
            Verify Supabase credentials in <code>.env.local</code> and ensure{" "}
            <code>supabase/schema.sql</code> has been executed.
          </p>
        </div>
      ) : (
        <div>
          {activeTab === "general" && (
            <GeneralTab
              key={config.updated_at}
              config={config}
              onSave={handleSaveConfig}
              onNotify={notify}
            />
          )}
          {activeTab === "letter" && (
            <LetterAudioTab
              key={config.updated_at}
              config={config}
              onSave={handleSaveConfig}
              onNotify={notify}
            />
          )}
          {activeTab === "scratch" && (
            <ScratchTab
              key={config.updated_at}
              config={config}
              onSave={handleSaveConfig}
              onNotify={notify}
            />
          )}
          {activeTab === "gallery" && (
            <GalleryTab
              items={gallery}
              onRefresh={refreshGallery}
              onNotify={notify}
            />
          )}
          {activeTab === "reactions" && (
            <ReactionsTab
              reactions={reactions}
              onRefresh={refreshReactions}
              onToggleRead={handleToggleReactionRead}
              onDelete={handleDeleteReaction}
            />
          )}
          {activeTab === "wishes" && (
            <WishesTab
              wishes={wishes}
              onRefresh={refreshWishes}
              onToggleRead={handleToggleWishRead}
              onDelete={handleDeleteWish}
            />
          )}
        </div>
      )}

      {/* Floating Toast */}
      {toast && (
        <div className="fixed right-4 bottom-5 left-4 z-50 mx-auto max-w-sm safe-bottom">
          <div
            className={`glass-pill flex items-center gap-2.5 rounded-full px-4 py-3 text-xs font-medium shadow-2xl ${
              toast.type === "success"
                ? "border-[#f5d08a]/50 text-[#fff6e3]"
                : "border-rose-400/50 text-rose-200"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#f5d08a]" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
            )}
            <span className="truncate">{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
