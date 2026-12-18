import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { DEFAULT_SITE_CONFIG } from "@/lib/public-config";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase-admin";
import type { SiteConfig } from "@/lib/types";

export const dynamic = "force-dynamic";

function isValidTimestamp(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function asOptionalNullableString(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
  return undefined;
}

export async function GET() {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: initialData, error } = await supabase
    .from("site_config")
    .select("*")
    .eq("id", 1)
    .maybeSingle<SiteConfig>();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let data = initialData;
  if (!data) {
    const inserted = await supabase
      .from("site_config")
      .insert({ id: 1, ...DEFAULT_SITE_CONFIG })
      .select("*")
      .single<SiteConfig>();

    if (inserted.error) {
      return NextResponse.json({ error: inserted.error.message }, { status: 500 });
    }
    data = inserted.data;
  }

  return NextResponse.json(
    { config: data },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function PUT(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body.unlock_at !== undefined) {
    if (!isValidTimestamp(body.unlock_at)) {
      return NextResponse.json({ error: "Invalid unlock_at timestamp." }, { status: 400 });
    }
    patch.unlock_at = new Date(body.unlock_at).toISOString();
  }

  if (body.relationship_start_date !== undefined) {
    if (!isValidTimestamp(body.relationship_start_date)) {
      return NextResponse.json(
        { error: "Invalid relationship_start_date timestamp." },
        { status: 400 }
      );
    }
    patch.relationship_start_date = new Date(body.relationship_start_date).toISOString();
  }

  const stringFields = [
    "counter_subtitle",
    "countdown_title",
    "countdown_subtitle",
    "reveal_title",
    "reveal_subtitle",
    "letter_title",
    "letter_body",
    "scratch_prompt_text",
    "scratch_reveal_text",
  ] as const;

  for (const field of stringFields) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "string") {
        return NextResponse.json({ error: `${field} must be a string.` }, { status: 400 });
      }
      patch[field] = body[field];
    }
  }

  const boolFields = ["preview_unlocked", "scratch_enabled", "reaction_required"] as const;
  for (const field of boolFields) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "boolean") {
        return NextResponse.json({ error: `${field} must be a boolean.` }, { status: 400 });
      }
      patch[field] = body[field];
    }
  }

  const nullableMediaFields = [
    "bg_music_url",
    "bg_music_storage_path",
    "voice_note_url",
    "voice_note_storage_path",
    "scratch_reveal_image_url",
    "scratch_reveal_storage_path",
    "splash_image_url",
    "splash_image_storage_path",
  ] as const;

  for (const field of nullableMediaFields) {
    const parsed = asOptionalNullableString(body[field]);
    if (parsed !== undefined) {
      patch[field] = parsed;
    }
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("site_config")
    .update(patch)
    .eq("id", 1)
    .select("*")
    .single<SiteConfig>();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ config: data });
}
