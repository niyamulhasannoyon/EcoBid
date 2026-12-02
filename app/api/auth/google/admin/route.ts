import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  ANDROID_APP_CALLBACK_URL,
  getGoogleCallbackUrl,
  getGoogleOAuthConfig,
  getRequestOrigin,
  GOOGLE_OAUTH_PLATFORM_COOKIE,
  GOOGLE_OAUTH_STATE_COOKIE,
} from "@/lib/google-oauth";

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const platform =
    request.nextUrl.searchParams.get("platform") === "android"
      ? "android"
      : "web";

  let clientId: string;
  try {
    ({ clientId } = getGoogleOAuthConfig());
  } catch {
    const errorUrl =
      platform === "android"
        ? `${ANDROID_APP_CALLBACK_URL}?error=google_not_configured`
        : new URL("/login?admin=1&error=google_not_configured", origin);
    return NextResponse.redirect(errorUrl);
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

  return response;
}
