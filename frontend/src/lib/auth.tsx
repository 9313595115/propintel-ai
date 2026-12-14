"use client";
/** Login state shared by every page (React context). */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, ApiError, getToken, setToken } from "./api";

export type User = {
  id: number; email: string; full_name: string; role: "user" | "professional" | "admin"; is_demo: boolean;
  plan: { code: string; name: string; limits: Record<string, any> };
};

type Ctx = {
  user: User | null; loading: boolean;
  /** True when the server could not be reached (as opposed to "not signed in"). */
  offline: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; full_name: string; consent: boolean; marketing_opt_in: boolean }) => Promise<void>;
  demoLogin: () => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
};
const AuthCtx = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setLoading(false); return; }
    try { setUser(await api<User>("/api/auth/me")); setOffline(false); }
    catch (e) {
      // Only an explicit "not authorised" ends the session. A network hiccup or server restart keeps
      // the saved login, so the user isn't signed out just because the server was briefly unavailable.
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) { setToken(null); setUser(null); }
      else setOffline(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    const onUnauth = () => { setToken(null); setUser(null); };
    window.addEventListener("pi:unauthorized", onUnauth);
    return () => window.removeEventListener("pi:unauthorized", onUnauth);
  }, [refresh]);

  const accept = (r: { token: string; user: User }) => { setToken(r.token); setUser(r.user); };
  const value: Ctx = {
    user, loading, offline, refresh,
    login: async (email, password) => accept(await api("/api/auth/login", { body: { email, password } })),
    register: async (data) => accept(await api("/api/auth/register", { body: data })),
    demoLogin: async () => accept(await api("/api/auth/demo-login", { method: "POST" })),
    logout: () => { setToken(null); setUser(null); },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const c = useContext(AuthCtx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}

/** Redirects to /login when not signed in. Use inside app pages. */
export function useRequireAuth(role?: "admin") {
  const { user, loading, offline } = useAuth();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (loading || offline) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(path)}`);
    else if (role && user.role !== role) router.replace("/dashboard");
  }, [user, loading, role, router, path]);
  return { user, offline, ready: !loading && !!user && (!role || user.role === role) };
}
