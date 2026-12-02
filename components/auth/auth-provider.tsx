"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  apiFetch,
  clearSessionToken,
  saveSessionToken,
} from "@/lib/api-client";
import {
  initNativeShell,
  registerAppUrlOpenListener,
  registerBackButtonListener,
} from "@/lib/native";
import type { User } from "@/types/auth";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  setUser: (user: User | null) => void;
  setSession: (user: User, token?: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void initNativeShell();
    return registerBackButtonListener(() => {
      const openDialog = document.querySelector(
        "dialog[open]",
      ) as HTMLDialogElement | null;
      if (openDialog) {
        openDialog.close();
        return true;
      }
      return false;
    });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const { response, result } = await apiFetch<{ user: User }>("/api/auth/me");
      if (!response.ok || !result.success || !result.data) {
        if (response.status === 401) {
          await clearSessionToken();
        }
        setUser(null);
        return;
      }
      setUser(result.data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    return registerAppUrlOpenListener((rawUrl) => {
      if (!rawUrl.startsWith("bd.ecobid.app://auth/callback")) return;
      try {
        const parsed = new URL(rawUrl);
        const token = parsed.searchParams.get("token");
        const error = parsed.searchParams.get("error");
        if (token) {
          void saveSessionToken(token).then(() =>
            refresh().then(() => {
              if (typeof window !== "undefined") {
                window.location.replace("/admin");
              }
            }),
          );
        } else if (error && typeof window !== "undefined") {
          window.location.replace(`/login?error=${encodeURIComponent(error)}`);
        }
      } catch {
        // Ignore malformed deep-link URLs
      }
    });
  }, [refresh]);

  const setSession = useCallback(async (nextUser: User, token?: string) => {
    if (token) {
      await saveSessionToken(token);
    }
    setUser(nextUser);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      await clearSessionToken();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, setUser, setSession, logout, refresh }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
