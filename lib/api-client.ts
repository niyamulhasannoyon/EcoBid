"use client";

import {
  clearAuthToken,
  getAuthToken,
  saveAuthToken,
} from "@/lib/native";
import type { ApiResponse } from "@/types/auth";

function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
    if (configured) return configured.replace(/\/$/, "");
  }
  return "";
}

export const saveSessionToken = saveAuthToken;
export const getSessionToken = getAuthToken;
export const clearSessionToken = clearAuthToken;

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ response: Response; result: ApiResponse<T> }> {
  const token = await getSessionToken();
  const headers = new Headers(init.headers);

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const isFormData =
    typeof FormData !== "undefined" && init.body instanceof FormData;
  if (!isFormData && init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const base = getApiBaseUrl();
  const url = path.startsWith("http") ? path : `${base}${path}`;

  const response = await fetch(url, {
    ...init,
    headers,
    credentials: "include",
  });

  const result = (await response.json()) as ApiResponse<T>;
  return { response, result };
}
