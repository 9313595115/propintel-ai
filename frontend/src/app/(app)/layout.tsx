"use client";
import { AppShell } from "@/components/AppShell";
import { Spinner } from "@/components/ui";
import { useRequireAuth } from "@/lib/auth";

/** Every page inside (app)/ requires sign-in and uses the sidebar layout. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready } = useRequireAuth();
  if (!ready) return <div className="grid min-h-screen place-items-center"><Spinner label="Checking your session…" /></div>;
  return <AppShell>{children}</AppShell>;
}
