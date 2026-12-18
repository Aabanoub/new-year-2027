import { NextResponse } from "next/server";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured yet." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawText =
    typeof body === "object" && body !== null && "wish_text" in body
      ? (body as { wish_text?: unknown }).wish_text
      : undefined;

  if (typeof rawText !== "string") {
    return NextResponse.json(
      { error: "wish_text must be a string." },
      { status: 400 }
    );
  }

  const trimmed = rawText.trim();
  if (trimmed.length === 0) {
    return NextResponse.json(
      { error: "Please write your wish before launching." },
      { status: 400 }
    );
  }

  if (trimmed.length > 1000) {
    return NextResponse.json(
      { error: "Wish must be 1000 characters or fewer." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();

  const { data: configRow } = await supabase
    .from("site_config")
    .select("unlock_at, preview_unlocked")
    .eq("id", 1)
    .maybeSingle();

  if (configRow) {
    const unlockMs = Date.parse(configRow.unlock_at);
    const unlocked =
      Boolean(configRow.preview_unlocked) ||
      (!Number.isNaN(unlockMs) && Date.now() >= unlockMs);
    if (!unlocked) {
      return NextResponse.json(
        { error: "Wishes unlock at midnight." },
        { status: 403 }
      );
    }
  }

  const { data: wish, error } = await supabase
    .from("wishes")
    .insert({ wish_text: trimmed, is_read: false })
    .select("id, wish_text, created_at")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Could not save your wish. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true, wish }, { status: 201 });
}
