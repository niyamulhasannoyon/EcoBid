import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "../../types/auth";
import type { LoginInput, RegisterInput } from "../../lib/validations/auth";
import {
  ApiError,
  currentUserRequest,
  loginRequest,
  logoutRequest,
  registerRequest,
} from "./api";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  authError: string | null;
  login: (input: LoginInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setAuthError(null);
    try {
      const { user: currentUser } = await currentUserRequest();
      setUser(currentUser);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null);
        return;
      }
      setUser(null);
      setAuthError(
        error instanceof Error ? error.message : "Unable to check your session.",
      );
    }
  }, []);

  useEffect(() => {
    void reload().finally(() => setLoading(false));
  }, [reload]);

  const login = useCallback(async (input: LoginInput) => {
    setAuthError(null);
    const { user: signedInUser } = await loginRequest(input);
    setUser(signedInUser);
    return signedInUser;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    setAuthError(null);
    const { user: registeredUser } = await registerRequest(input);
    setUser(registeredUser);
    return registeredUser;
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    try {
      await logoutRequest();
      setUser(null);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to sign out right now.";
      setAuthError(message);
      throw error;
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, authError, login, register, logout, reload }),
    [user, loading, authError, login, register, logout, reload],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return value;
}
