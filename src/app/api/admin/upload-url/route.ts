import crypto from "crypto";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase-admin";

const ALLOWED_EXTENSIONS: Record<"audio" | "gallery", Set<string>> = {
  audio: new Set(["mp3", "wav", "m4a", "ogg", "aac", "webm"]),
  gallery: new Set(["jpg", "jpeg", "png", "webp", "gif", "heic", "mp4", "mov", "webm", "m4v"]),
};

function sanitizeBaseName(fileName: string): { base: string; ext: string } {
  const clean = fileName.trim().toLowerCase();
  const lastDot = clean.lastIndexOf(".");
  const rawExt = lastDot >= 0 ? clean.slice(lastDot + 1).replace(/[^a-z0-9]/g, "") : "";
  const rawBase = (lastDot >= 0 ? clean.slice(0, lastDot) : clean)
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  return {
    base: rawBase || "media",
    ext: rawExt,
  };
}

export async function POST(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  let body: { bucket?: unknown; fileName?: unknown; contentType?: unknown; folder?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const bucket = body.bucket;
  const fileName = body.fileName;
  const folder = body.folder;

  if (bucket !== "audio" && bucket !== "gallery") {
    return NextResponse.json({ error: "Invalid storage bucket." }, { status: 400 });
  }

  if (typeof fileName !== "string" || fileName.trim().length === 0) {
    return NextResponse.json({ error: "fileName is required." }, { status: 400 });
  }

  const { base, ext } = sanitizeBaseName(fileName);
  if (!ext || !ALLOWED_EXTENSIONS[bucket].has(ext)) {
    return NextResponse.json(
      { error: `Unsupported file extension .${ext || "unknown"} for ${bucket} bucket.` },
      { status: 400 }
    );
  }

  const prefix =
    bucket === "gallery" && (folder === "scratch" || folder === "splash")
      ? `${folder}/`
      : bucket === "audio" && (folder === "bg" || folder === "voice")
        ? `${folder}/`
        : "";

  const uniquePart = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const storagePath = `${prefix}${uniquePart}-${base}.${ext}`;

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to generate signed upload URL." },
      { status: 500 }
    );
  }

  const { data: publicUrlData } = supabase.storage
    .from(bucket)
    .getPublicUrl(storagePath);

  return NextResponse.json({
    bucket,
    path: data.path,
    token: data.token,
    signedUrl: data.signedUrl,
    publicUrl: publicUrlData.publicUrl,
  });
}
