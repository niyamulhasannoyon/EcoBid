import { NextRequest, NextResponse } from "next/server";
import { assertAuthConfigured, AUTH_COOKIE, createAuthToken } from "@/lib/auth";
import {
  ANDROID_APP_CALLBACK_URL,
  getGoogleCallbackUrl,
  getGoogleOAuthConfig,
  getRequestOrigin,
  GOOGLE_OAUTH_PLATFORM_COOKIE,
  GOOGLE_OAUTH_STATE_COOKIE,
  resolveAdminUserFromGoogleProfile,
} from "@/lib/google-oauth";

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}

interface GoogleUserInfo {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

function redirectWithError(
  origin: string,
  platform: string | undefined,
  code: string,
) {
  const target =
    platform === "android"
      ? `${ANDROID_APP_CALLBACK_URL}?error=${encodeURIComponent(code)}`
      : new URL(`/login?admin=1&error=${encodeURIComponent(code)}`, origin);

  const response = NextResponse.redirect(target);
  response.cookies.delete(GOOGLE_OAUTH_STATE_COOKIE);
  response.cookies.delete(GOOGLE_OAUTH_PLATFORM_COOKIE);
  return response;
}

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const { searchParams } = request.nextUrl;
  const platform = request.cookies.get(GOOGLE_OAUTH_PLATFORM_COOKIE)?.value;

  const oauthError = searchParams.get("error");
  if (oauthError) {
    return redirectWithError(origin, platform, "google_access_denied");
  }

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const expectedState = request.cookies.get(GOOGLE_OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return redirectWithError(origin, platform, "google_invalid_state");
  }

  try {
    assertAuthConfigured();
    const { clientId, clientSecret } = getGoogleOAuthConfig();
    const redirectUri = getGoogleCallbackUrl(request);

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return redirectWithError(origin, platform, "google_token_exchange_failed");
    }

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenData.access_token) {
      return redirectWithError(origin, platform, "google_token_exchange_failed");
    }

    const userInfoRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
      },
    );

    if (!userInfoRes.ok) {
      return redirectWithError(origin, platform, "google_profile_failed");
    }

    const profile = (await userInfoRes.json()) as GoogleUserInfo;
    const resolved = await resolveAdminUserFromGoogleProfile({
      email: profile.email,
      emailVerified: profile.email_verified,
      name: profile.name,
    });

    if (!resolved.user) {
      return redirectWithError(origin, platform, resolved.errorCode);
    }

    const { token, duration } = await createAuthToken(resolved.user, true);

    const target =
      platform === "android"
        ? `${ANDROID_APP_CALLBACK_URL}?token=${encodeURIComponent(token)}`
        : new URL("/admin", origin);

    const response = NextResponse.redirect(target);
    response.cookies.delete(GOOGLE_OAUTH_STATE_COOKIE);
    response.cookies.delete(GOOGLE_OAUTH_PLATFORM_COOKIE);
    response.cookies.set(AUTH_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: duration,
    });

    return response;
  } catch (error) {
    console.error("Google admin OAuth callback failed:", error);
    return redirectWithError(origin, platform, "google_oauth_failed");
  }
}
