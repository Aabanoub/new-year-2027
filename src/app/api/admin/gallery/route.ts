import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase-admin";
import type { GalleryItem } from "@/lib/types";

export const dynamic = "force-dynamic";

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
  const { data, error } = await supabase
    .from("gallery_items")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { items: (data ?? []) as GalleryItem[] },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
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

  let body: {
    media_type?: unknown;
    media_url?: unknown;
    storage_path?: unknown;
    caption?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (body.media_type !== "image" && body.media_type !== "video") {
    return NextResponse.json({ error: "Invalid media_type." }, { status: 400 });
  }

  if (typeof body.media_url !== "string" || typeof body.storage_path !== "string") {
    return NextResponse.json(
      { error: "media_url and storage_path are required." },
      { status: 400 }
    );
  }

  const caption = typeof body.caption === "string" ? body.caption.trim() : "";

  const supabase = getSupabaseAdmin();
  const { data: maxRow } = await supabase
    .from("gallery_items")
    .select("display_order")
    .order("display_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextOrder = typeof maxRow?.display_order === "number" ? maxRow.display_order + 1 : 0;

  const { data, error } = await supabase
    .from("gallery_items")
    .insert({
      media_type: body.media_type,
      media_url: body.media_url,
      storage_path: body.storage_path,
      caption,
      display_order: nextOrder,
    })
    .select("*")
    .single<GalleryItem>();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ item: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  let body: { id?: unknown; caption?: unknown; orderedIds?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  if (Array.isArray(body.orderedIds)) {
    const validIds = body.orderedIds.filter((id): id is string => typeof id === "string");
    await Promise.all(
      validIds.map((id, index) =>
        supabase.from("gallery_items").update({ display_order: index }).eq("id", id)
      )
    );
    return NextResponse.json({ success: true });
  }

  if (typeof body.id !== "string" || typeof body.caption !== "string") {
    return NextResponse.json(
      { error: "Provide either orderedIds or { id, caption }." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("gallery_items")
    .update({ caption: body.caption })
    .eq("id", body.id)
    .select("*")
    .single<GalleryItem>();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ item: data });
}

export async function DELETE(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  const url = new URL(request.url);
  let id = url.searchParams.get("id");

  if (!id) {
    try {
      const body = (await request.json()) as { id?: unknown };
      if (typeof body.id === "string") {
        id = body.id;
      }
    } catch {
      // Ignore empty body
    }
  }

  if (!id) {
    return NextResponse.json({ error: "Gallery item id is required." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data: existing, error: fetchError } = await supabase
    .from("gallery_items")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  const { error: deleteError } = await supabase
    .from("gallery_items")
    .delete()
    .eq("id", id);

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  if (existing?.storage_path) {
    await supabase.storage.from("gallery").remove([existing.storage_path]);
  }

  return NextResponse.json({ deleted: true });
}
