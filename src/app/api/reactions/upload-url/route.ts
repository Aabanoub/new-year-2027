import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase-admin";

const ALLOWED_VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov"]);

export async function POST(request: Request) {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Storage is not configured yet." },
      { status: 503 }
    );
  }

  let body: { mimeType?: unknown; fileExt?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }

  let ext = typeof body.fileExt === "string" ? body.fileExt.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  if (!ext && typeof body.mimeType === "string") {
    if (body.mimeType.includes("mp4")) ext = "mp4";
    else if (body.mimeType.includes("quicktime")) ext = "mov";
    else ext = "webm";
  }

  if (!ALLOWED_VIDEO_EXTENSIONS.has(ext)) {
    ext = "webm";
  }

  const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const storagePath = `reactions/${uniqueName}`;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage
    .from("gallery")
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Could not create reaction upload URL." },
      { status: 500 }
    );
  }

  const { data: publicUrlData } = supabase.storage
    .from("gallery")
    .getPublicUrl(storagePath);

  return NextResponse.json({
    bucket: "gallery",
    path: data.path,
    signedUrl: data.signedUrl,
    publicUrl: publicUrlData.publicUrl,
  });
}
