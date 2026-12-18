import { NextResponse } from "next/server";
import { loadPublicConfig } from "@/lib/public-config";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = await loadPublicConfig();
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
