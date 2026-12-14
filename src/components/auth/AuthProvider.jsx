"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

const AuthContext = createContext(null);

export default function AuthProvider({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [csrfToken, setCsrfToken] = useState(null);
  const [googleConfigured, setGoogleConfigured] = useState(true);
  const [ready, setReady] = useState(false);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiFetch("/api/auth/me");
      setUser(data.user ?? null);
      setCsrfToken(data.csrfToken ?? null);
      setGoogleConfigured(Boolean(data.googleConfigured));
    } catch {
      setUser(null);
      setCsrfToken(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const authFetch = useCallback(
    (url, options = {}) => apiFetch(url, { ...options, csrfToken }),
    [csrfToken]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST", csrfToken });
    } catch {}
    setUser(null);
    setCsrfToken(null);
    if (pathname.startsWith("/account")) {
      router.push("/");
    }
    router.refresh();
  }, [csrfToken, pathname, router]);

  const value = useMemo(
    () => ({
      user,
      csrfToken,
      ready,
      googleConfigured,
      setUser,
      refreshAuth,
      authFetch,
      logout,
    }),
    [user, csrfToken, ready, googleConfigured, refreshAuth, authFetch, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
