import { NextResponse } from "next/server";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase-admin";

const VALID_STAGES = new Set(["countdown", "reveal", "unlocked", "experience"]);

export async function POST(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured yet." },
      { status: 503 }
    );
  }

  let body: {
    media_url?: unknown;
    storage_path?: unknown;
    mime_type?: unknown;
    duration_seconds?: unknown;
    stage_context?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (
    typeof body.storage_path !== "string" ||
    !body.storage_path.startsWith("reactions/") ||
    body.storage_path.includes("..")
  ) {
    return NextResponse.json({ error: "Invalid storage_path." }, { status: 400 });
  }

  const supabaseBaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  const expectedPrefix = `${supabaseBaseUrl}/storage/v1/object/public/gallery/reactions/`;
  if (
    typeof body.media_url !== "string" ||
    !body.media_url.startsWith(expectedPrefix)
  ) {
    return NextResponse.json({ error: "Invalid media_url." }, { status: 400 });
  }

  const mimeType =
    typeof body.mime_type === "string" && body.mime_type.trim().length > 0
      ? body.mime_type.trim().slice(0, 100)
      : "video/webm";

  const rawDuration =
    typeof body.duration_seconds === "number" && Number.isFinite(body.duration_seconds)
      ? Math.round(body.duration_seconds)
      : 0;
  const durationSeconds = Math.max(0, Math.min(7200, rawDuration));

  const stageContext =
    typeof body.stage_context === "string" && VALID_STAGES.has(body.stage_context)
      ? body.stage_context
      : "experience";

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("reaction_videos")
    .insert({
      media_url: body.media_url,
      storage_path: body.storage_path,
      mime_type: mimeType,
      duration_seconds: durationSeconds,
      stage_context: stageContext,
      is_read: false,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, reaction: data }, { status: 201 });
}
