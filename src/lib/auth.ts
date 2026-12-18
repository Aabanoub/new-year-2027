import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const ADMIN_COOKIE_NAME = "midnight_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function getAdminPassword(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw || pw.trim().length === 0) {
    return null;
  }
  return pw;
}

function getSigningKey(adminPassword: string): Buffer {
  const secretSeed = `${adminPassword}:${process.env.SUPABASE_SERVICE_ROLE_KEY ?? "midnight-2027"}`;
  return crypto
    .createHmac("sha256", secretSeed)
    .update("midnight-2027-admin-session-v1")
    .digest();
}

export function verifyAdminPassword(candidate: string): boolean {
  const expected = getAdminPassword();
  if (!expected || !candidate) return false;

  const expectedDigest = crypto.createHash("sha256").update(expected).digest();
  const candidateDigest = crypto.createHash("sha256").update(candidate).digest();
  return crypto.timingSafeEqual(expectedDigest, candidateDigest);
}

export function createSessionToken(): string {
  const password = getAdminPassword();
  if (!password) {
    throw new Error("ADMIN_PASSWORD environment variable is not configured.");
  }

  const payload = {
    exp: Date.now() + SESSION_TTL_MS,
    nonce: crypto.randomBytes(16).toString("hex"),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSigningKey(password))
    .update(payloadB64)
    .digest("base64url");

  return `${payloadB64}.${signature}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const password = getAdminPassword();
  if (!password) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [payloadB64, signatureB64] = parts;
  if (!payloadB64 || !signatureB64) return false;

  try {
    const expectedSig = crypto
      .createHmac("sha256", getSigningKey(password))
      .update(payloadB64)
      .digest();
    const actualSig = Buffer.from(signatureB64, "base64url");

    if (expectedSig.length !== actualSig.length) return false;
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return false;

    const decoded = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
      exp?: unknown;
    };

    if (typeof decoded.exp !== "number" || decoded.exp <= Date.now()) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireAdmin(): Promise<NextResponse | null> {
  if (!getAdminPassword()) {
    return NextResponse.json(
      { error: "Server ADMIN_PASSWORD is not configured." },
      { status: 500 }
    );
  }

  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}

export function getAdminCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  };
}
