import Constants from "expo-constants";
import { Platform } from "react-native";
import type { ApiResponse, AuthResponse } from "../../types/auth";
import type { LoginInput, RegisterInput } from "../../lib/validations/auth";

function getExpoDevOrigin(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    Constants.expoGoConfig?.debuggerHost ??
    Constants.manifest2?.extra?.expoClient?.hostUri;
  if (!hostUri) return null;

  if (/^https?:\/\//i.test(hostUri)) {
    return hostUri.replace(/\/+$/, "");
  }
  const isTunnelHost = /\.(exp\.direct|ngrok(?:-free)?\.(?:app|io))(?::\d+)?$/i.test(hostUri);
  if (isTunnelHost && !hostUri.includes(":")) {
    return `https://${hostUri}`;
  }
  if (hostUri.endsWith(":443")) {
    return `https://${hostUri.slice(0, -4)}`;
  }
  return `http://${hostUri}`;
}

function resolveApiBaseUrl(): string {
  if (__DEV__) {
    if (Platform.OS === "web") {
      return "";
    }
    const devOrigin = getExpoDevOrigin();
    if (devOrigin) {
      return devOrigin;
    }
  }

  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  const fallbackHost = Platform.OS === "android" ? "10.0.2.2" : "localhost";
  return `http://${fallbackHost}:3000`;
}

export const apiBaseUrl = resolveApiBaseUrl();

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  options?: { method?: "GET" | "POST"; body?: unknown },
): Promise<T> {
  const body = options?.body;
  const method = options?.method ?? (body === undefined ? "GET" : "POST");
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method,
      credentials: "include",
      headers: {
        Accept: "application/json",
        "ngrok-skip-browser-warning": "1",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(
      `Could not connect to EcoBid at ${apiBaseUrl || "the local dev server"}. Start the web backend and check the mobile API URL.`,
      0,
      "NETWORK_ERROR",
    );
  }

  let payload: ApiResponse<T>;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiError("EcoBid returned an invalid response.", response.status);
  }

  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new ApiError(
      payload.error?.message ?? "The request could not be completed.",
      response.status,
      payload.error?.code,
      payload.error?.fieldErrors,
    );
  }

  return payload.data;
}

export function loginRequest(input: LoginInput) {
  return request<AuthResponse>("/api/auth/login", { method: "POST", body: input });
}

export function registerRequest(input: RegisterInput) {
  return request<AuthResponse>("/api/auth/register", { method: "POST", body: input });
}

export function currentUserRequest() {
  return request<AuthResponse>("/api/auth/me");
}

export function logoutRequest() {
  return request<{ loggedOut: boolean }>("/api/auth/logout", { method: "POST" });
}
