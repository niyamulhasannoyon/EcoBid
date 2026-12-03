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

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function buildAndroidAppHandoffResponse(
  appCallbackUrl: string,
  options?: { isError?: boolean },
): NextResponse {
  const safeHref = escapeHtmlAttr(appCallbackUrl);
  const safeJsonUrl = JSON.stringify(appCallbackUrl);
  const title = options?.isError
    ? "Returning to ReValue"
    : "Sign-in complete";
  const subtitle = options?.isError
    ? "Tap below to return to the ReValue app."
    : "Opening the ReValue app now. If nothing happens, tap the button below.";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>${escapeHtmlAttr(title)} — ReValue</title>
  <style>
    :root { color-scheme: light; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 24px;
      background: #f6f4ee;
      color: #161816;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .card {
      width: 100%;
      max-width: 360px;
      background: #ffffff;
      border: 1px solid #e3dfd4;
      border-radius: 24px;
      padding: 28px 24px;
      text-align: center;
      box-shadow: 0 12px 32px rgba(22, 24, 22, 0.06);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      border-radius: 14px;
      background: #166534;
      color: #ffffff;
      font-weight: 700;
      font-size: 20px;
      margin-bottom: 16px;
    }
    h1 { margin: 0 0 8px; font-size: 20px; font-weight: 700; }
    p { margin: 0 0 20px; font-size: 14px; line-height: 1.5; color: #5b6058; }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 48px;
      border-radius: 14px;
      background: #166534;
      color: #ffffff;
      font-size: 15px;
      font-weight: 600;
      text-decoration: none;
      box-sizing: border-box;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge">R</div>
    <h1>${escapeHtmlAttr(title)}</h1>
    <p>${escapeHtmlAttr(subtitle)}</p>
    <a class="btn" href="${safeHref}">Open ReValue App</a>
  </main>
  <script>
    (function () {
      var target = ${safeJsonUrl};
      try {
        window.location.replace(target);
      } catch (e) {
        window.location.href = target;
      }
    })();
  </script>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}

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
    if (platform === "android") {
      return buildAndroidAppHandoffResponse(
        `${ANDROID_APP_CALLBACK_URL}?error=google_not_configured`,
        { isError: true },
      );
    }
    const errorTarget = new URL(
      mode === "admin"
        ? "/login?admin=1&error=google_not_configured"
        : mode === "avatar"
          ? `${safeNext ?? "/dashboard"}?tab=profile&error=google_not_configured`
          : "/login?error=google_not_configured",
      origin,
    );
    return NextResponse.redirect(errorTarget);
  }

  const state = `${randomUUID()}.${platform}`;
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
