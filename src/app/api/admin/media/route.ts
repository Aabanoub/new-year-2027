import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase-admin";

export async function DELETE(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  let body: { bucket?: unknown; storagePath?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const bucket = body.bucket;
  const storagePath = body.storagePath;

  if (bucket !== "audio" && bucket !== "gallery") {
    return NextResponse.json({ error: "Invalid storage bucket." }, { status: 400 });
  }

  if (
    typeof storagePath !== "string" ||
    storagePath.trim().length === 0 ||
    storagePath.includes("..")
  ) {
    return NextResponse.json({ error: "Invalid storagePath." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage.from(bucket).remove([storagePath]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
