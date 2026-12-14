"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthLayout } from "@/components/AuthLayout";
import { DemoButton } from "@/components/Marketing";
import { Button, ErrorBox, Field } from "@/components/ui";
import { useAuth } from "@/lib/auth";

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const next = useSearchParams().get("next") || "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your PropIntel account.">
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setErr("");
        try { await login(email, password); router.push(next.startsWith("/") ? next : "/dashboard"); }
        catch (e: any) { setErr(e.message); setBusy(false); }
      }}>
        <Field label="Email"><input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><input className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <ErrorBox error={err} />
        <Button type="submit" className="w-full" loading={busy}>Sign in</Button>
      </form>
      <div className="my-6 flex items-center gap-3 text-xs text-ink-400"><div className="h-px flex-1 bg-line" />or<div className="h-px flex-1 bg-line" /></div>
      <div className="[&_button]:w-full [&>span]:flex"><DemoButton variant="secondary" label="Continue as investor demo" /></div>
      <p className="mt-6 text-center text-sm text-ink-500">New to PropIntel? <Link className="link" href="/register">Create an account</Link></p>
      <p className="mt-2 text-center text-xs text-ink-400">Demo credentials are listed in the project README.</p>
    </AuthLayout>
  );
}
export default function Page() { return <Suspense><LoginForm /></Suspense>; }
