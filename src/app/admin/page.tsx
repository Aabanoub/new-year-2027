"use client";

import { useEffect, useState } from "react";
import AdminDashboard from "@/components/admin/AdminDashboard";
import AdminLogin from "@/components/admin/AdminLogin";

export default function AdminPage() {
  const [status, setStatus] = useState<"checking" | "authenticated" | "unauthenticated">(
    "checking"
  );

  useEffect(() => {
    let active = true;
    const checkSession = async () => {
      try {
        const res = await fetch("/api/admin/session", { cache: "no-store" });
        const data = (await res.json()) as { authenticated?: boolean };
        if (!active) return;
        setStatus(data.authenticated ? "authenticated" : "unauthenticated");
      } catch {
        if (!active) return;
        setStatus("unauthenticated");
      }
    };

    void checkSession();
    return () => {
      active = false;
    };
  }, []);

  if (status === "checking") {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-[#fae5ba]">
        Verifying admin session...
      </div>
    );
  }

  if (status === "unauthenticated") {
    return <AdminLogin onSuccess={() => setStatus("authenticated")} />;
  }

  return <AdminDashboard onLogout={() => setStatus("unauthenticated")} />;
}
