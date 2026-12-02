import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { toPublicUser } from "@/lib/user";
import type { User } from "@/types/auth";

export const GOOGLE_OAUTH_STATE_COOKIE = "ecobid_google_oauth_state";
export const GOOGLE_OAUTH_PLATFORM_COOKIE = "ecobid_google_oauth_platform";
export const ANDROID_APP_CALLBACK_URL = "bd.ecobid.app://auth/callback";

export function getGoogleOAuthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth is not configured.");
  }
  return { clientId, clientSecret };
}

export function getAcceptedGoogleAudiences(): string[] {
  const audiences = [
    process.env.GOOGLE_CLIENT_ID?.trim(),
    process.env.GOOGLE_ANDROID_CLIENT_ID?.trim(),
  ].filter((value): value is string => Boolean(value));

  if (audiences.length === 0) {
    throw new Error("Google OAuth is not configured.");
  }
  return audiences;
}

export function getRequestOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedHost) {
    const proto = forwardedProto?.split(",")[0]?.trim() || "https";
    return `${proto}://${forwardedHost.split(",")[0].trim()}`;
  }
  return request.nextUrl.origin;
}

export function getGoogleCallbackUrl(request: NextRequest): string {
  return `${getRequestOrigin(request)}/api/auth/google/callback`;
}

export function getAdminGoogleAllowlist(): string[] {
  return (process.env.ADMIN_GOOGLE_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export async function resolveAdminUserFromGoogleProfile(profile: {
  email?: string;
  emailVerified?: boolean;
  name?: string;
}): Promise<
  | { user: User; errorCode?: never }
  | { user?: never; errorCode: "google_email_unverified" | "admin_unauthorized" }
> {
  const email = profile.email?.trim().toLowerCase();
  if (!email || !profile.emailVerified) {
    return { errorCode: "google_email_unverified" };
  }

  let user = await prisma.user.findUnique({
    where: { email },
    include: { recycler: true },
  });

  const allowlist = getAdminGoogleAllowlist();
  if (!user && allowlist.includes(email)) {
    const randomPassword = randomBytes(32).toString("hex");
    const passwordHash = await hash(randomPassword, 12);
    user = await prisma.user.create({
      data: {
        fullName: profile.name?.trim() || "EcoBid Admin",
        email,
        phone: `google-${randomBytes(6).toString("hex")}`,
        area: "Dhaka HQ",
        lat: 23.7808,
        lng: 90.4071,
        passwordHash,
        role: "ADMIN",
      },
      include: { recycler: true },
    });
  }

  if (!user || user.role !== "ADMIN") {
    return { errorCode: "admin_unauthorized" };
  }

  return { user: toPublicUser(user) };
}
