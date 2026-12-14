"use client";
/** Login state shared by every page (React context). */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, getToken, setToken } from "./api";

export type User = {
  id: number; email: string; full_name: string; role: "user" | "professional" | "admin"; is_demo: boolean;
  plan: { code: string; name: string; limits: Record<string, any> };
};

type Ctx = {
  user: User | null; loading: boolean;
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

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setLoading(false); return; }
    try { setUser(await api<User>("/api/auth/me")); } catch { setToken(null); setUser(null); }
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
    user, loading, refresh,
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
  const { user, loading } = useAuth();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(path)}`);
    else if (role && user.role !== role) router.replace("/dashboard");
  }, [user, loading, role, router, path]);
  return { user, ready: !loading && !!user && (!role || user.role === role) };
}
