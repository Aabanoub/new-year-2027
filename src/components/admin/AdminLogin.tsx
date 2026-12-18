"use client";

import { ArrowLeft, KeyRound, Lock, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

interface AdminLoginProps {
  onSuccess: () => void;
}

export default function AdminLogin({ onSuccess }: AdminLoginProps) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || loading) return;

    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = (await res.json()) as { authenticated?: boolean; error?: string };
      if (!res.ok || !data.authenticated) {
        setError(data.error ?? "Invalid passcode.");
        setLoading(false);
        return;
      }

      onSuccess();
    } catch {
      setError("Network error while verifying passcode.");
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-5 py-12 safe-top safe-bottom">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-slate-400 transition hover:text-[#f5d08a]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Public Experience</span>
        </Link>

        <div className="glass-card rounded-[1.85rem] p-7">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#f5d08a]/35 bg-[#f5d08a]/12 text-[#f5d08a]">
            <Lock className="h-5 w-5" />
          </div>

          <h1 className="gold-gradient-text font-serif text-2xl font-bold">
            Midnight 2027 Admin
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Enter your admin passcode to manage the countdown, media, secret card, and 2027 wishes.
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-passcode"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Admin Passcode
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#f5d08a]/65" />
                <input
                  id="admin-passcode"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter passcode"
                  className="w-full rounded-xl border border-[#f5d08a]/25 bg-[#070914]/80 py-3 pr-4 pl-10 text-sm text-[#fff7e6] placeholder:text-slate-500 focus:border-[#f5d08a]/65 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || password.length === 0}
              className="gold-shimmer-btn flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-[#fff6e3] transition active:scale-[0.98] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4 text-[#f5d08a]" />
              <span>{loading ? "Unlocking..." : "Unlock Dashboard"}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
