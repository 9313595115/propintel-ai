"use client";
import { AppShell } from "@/components/AppShell";
import { Button, Spinner } from "@/components/ui";
import { useAuth, useRequireAuth } from "@/lib/auth";

/** Every page inside (app)/ requires sign-in and uses the sidebar layout. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready, offline } = useRequireAuth();
  const { refresh } = useAuth();
  if (offline) return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div className="max-w-sm">
        <h1 className="font-display text-2xl text-ink-900">Can't reach the PropIntel server</h1>
        <p className="mt-2 text-sm text-ink-500">You're still signed in. Check that the backend is running, then try again.</p>
        <Button className="mt-5" onClick={() => refresh()}>Try again</Button>
      </div>
    </div>
  );
  if (!ready) return <div className="grid min-h-screen place-items-center"><Spinner label="Checking your session…" /></div>;
  return <AppShell>{children}</AppShell>;
}
