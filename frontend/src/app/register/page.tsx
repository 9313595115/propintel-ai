"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthLayout } from "@/components/AuthLayout";
import { Button, ErrorBox, Field } from "@/components/ui";
import { useAuth } from "@/lib/auth";

export default function Register() {
  const { register } = useAuth();
  const router = useRouter();
  const [f, setF] = useState({ full_name: "", email: "", password: "", consent: false, marketing_opt_in: false });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF({ ...f, [k]: v });
  return (
    <AuthLayout title="Create your account" subtitle="Free plan: 3 property estimates a month. No card required.">
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault(); setErr("");
        if (!f.consent) { setErr("Please accept the Privacy Notice and Terms to continue."); return; }
        setBusy(true);
        try { await register(f); router.push("/dashboard"); } catch (e: any) { setErr(e.message); setBusy(false); }
      }}>
        <Field label="Full name"><input className="input" required minLength={2} value={f.full_name} onChange={(e) => set("full_name", e.target.value)} /></Field>
        <Field label="Email"><input className="input" type="email" required autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
        <Field label="Password" hint="At least 8 characters, with letters and numbers.">
          <input className="input" type="password" required minLength={8} autoComplete="new-password" value={f.password} onChange={(e) => set("password", e.target.value)} />
        </Field>
        <div className="space-y-3 rounded-lg border border-line bg-white p-3.5 text-[13px] text-ink-700">
          <p className="text-xs text-ink-500">
            <b className="text-ink-800">How we use your data:</b> we process your name, email and the property details you enter to provide
            valuations and reports. We don't sell personal data. You can export or delete your data at any time from Account settings.
          </p>
          <label className="flex items-start gap-2.5">
            <input type="checkbox" className="mt-0.5 accent-brand-600" checked={f.consent} onChange={(e) => set("consent", e.target.checked)} />
            <span>I have read and agree to the <Link href="/privacy" className="link" target="_blank">Privacy Notice and Terms</Link>, and I understand that estimates are indicative, not statutory valuations. <span className="text-bad-600">*</span></span>
          </label>
          <label className="flex items-start gap-2.5">
            <input type="checkbox" className="mt-0.5 accent-brand-600" checked={f.marketing_opt_in} onChange={(e) => set("marketing_opt_in", e.target.checked)} />
            <span>Send me product updates (optional).</span>
          </label>
        </div>
        <ErrorBox error={err} />
        <Button type="submit" className="w-full" loading={busy}>Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-500">Already have an account? <Link className="link" href="/login">Sign in</Link></p>
    </AuthLayout>
  );
}
