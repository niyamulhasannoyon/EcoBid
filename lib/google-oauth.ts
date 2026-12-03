import { randomBytes, randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { toPublicUser } from "@/lib/user";
import type { User } from "@/types/auth";

export const GOOGLE_OAUTH_STATE_COOKIE = "ecobid_google_oauth_state";
export const GOOGLE_OAUTH_PLATFORM_COOKIE = "ecobid_google_oauth_platform";
export const GOOGLE_OAUTH_MODE_COOKIE = "ecobid_google_oauth_mode";
export const GOOGLE_OAUTH_NEXT_COOKIE = "ecobid_google_oauth_next";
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

export function normalizeGoogleAvatarUrl(picture?: string): string | null {
  const trimmed = picture?.trim();
  if (!trimmed || !trimmed.startsWith("https://")) {
    return null;
  }
  const upgraded = trimmed.replace(/=s\d+-c$/, "=s400-c");
  return upgraded.length <= 1024 ? upgraded : null;
}

export function startGoogleOAuthRedirect(
  request: NextRequest,
  mode: "user" | "admin" | "avatar",
): NextResponse {
  const origin = getRequestOrigin(request);
  const platform =
    request.nextUrl.searchParams.get("platform") === "android"
      ? "android"
      : "web";
  const rawNext = request.nextUrl.searchParams.get("next");
  const safeNext =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : null;

  let clientId: string;
  try {
    ({ clientId } = getGoogleOAuthConfig());
  } catch {
    const errorTarget =
      platform === "android"
        ? `${ANDROID_APP_CALLBACK_URL}?error=google_not_configured`
        : new URL(
            mode === "admin"
              ? "/login?admin=1&error=google_not_configured"
              : mode === "avatar"
                ? `${safeNext ?? "/dashboard"}?tab=profile&error=google_not_configured`
                : "/login?error=google_not_configured",
            origin,
          );
    return NextResponse.redirect(errorTarget);
  }

  const state = randomUUID();
  const redirectUri = getGoogleCallbackUrl(request);

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 10,
  };

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, state, cookieOptions);
  response.cookies.set(GOOGLE_OAUTH_PLATFORM_COOKIE, platform, cookieOptions);
  response.cookies.set(GOOGLE_OAUTH_MODE_COOKIE, mode, cookieOptions);
  if (safeNext) {
    response.cookies.set(GOOGLE_OAUTH_NEXT_COOKIE, safeNext, cookieOptions);
  } else {
    response.cookies.delete(GOOGLE_OAUTH_NEXT_COOKIE);
  }

  return response;
}

export async function resolveUserFromGoogleProfile(profile: {
  email?: string;
  emailVerified?: boolean;
  name?: string;
  picture?: string;
}): Promise<
  | { user: User; errorCode?: never }
  | { user?: never; errorCode: "google_email_unverified" | "account_suspended" }
> {
  const email = profile.email?.trim().toLowerCase();
  if (!email || !profile.emailVerified) {
    return { errorCode: "google_email_unverified" };
  }

  let user = await prisma.user.findUnique({
    where: { email },
    include: { recycler: true },
  });

  if (user?.isSuspended) {
    return { errorCode: "account_suspended" };
  }

  const googleAvatar = normalizeGoogleAvatarUrl(profile.picture);

  if (!user) {
    const isAllowlistedAdmin = getAdminGoogleAllowlist().includes(email);
    const randomPassword = randomBytes(32).toString("hex");
    const passwordHash = await hash(randomPassword, 12);
    const fallbackName = email.split("@")[0] || "EcoBid User";

    user = await prisma.user.create({
      data: {
        fullName:
          profile.name?.trim() ||
          (isAllowlistedAdmin ? "EcoBid Admin" : fallbackName),
        email,
        avatarUrl: googleAvatar,
        phone: `google-${randomBytes(6).toString("hex")}`,
        area: isAllowlistedAdmin ? "Dhaka HQ" : "Dhaka",
        lat: 23.7808,
        lng: 90.4071,
        passwordHash,
        role: isAllowlistedAdmin ? "ADMIN" : "HOUSEHOLD",
      },
      include: { recycler: true },
    });
  } else if (!user.avatarUrl && googleAvatar) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl: googleAvatar },
      include: { recycler: true },
    });
  }

  return { user: toPublicUser(user) };
}
