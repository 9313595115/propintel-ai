"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, ErrorBox, LinkButton, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function Account() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [err, setErr] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const exportData = async () => {
    try {
      const d = await api("/api/auth/me/export");
      const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" }));
      Object.assign(document.createElement("a"), { href: url, download: "propintel-my-data.json" }).click();
    } catch (e) { setErr((e as Error).message); }
  };
  const del = async () => {
    setBusy(true); setErr("");
    try { await api("/api/auth/me", { method: "DELETE" }); logout(); router.push("/"); } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  return (
    <>
      <PageHeader eyebrow="Settings" title="Account & privacy" />
      <div className="grid max-w-3xl gap-6">
        <Card title="Profile">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="label">Name</dt><dd className="mt-1">{user.full_name}</dd></div>
            <div><dt className="label">Email</dt><dd className="mt-1">{user.email}</dd></div>
            <div><dt className="label">Role</dt><dd className="mt-1 capitalize">{user.role}</dd></div>
            <div><dt className="label">Plan</dt><dd className="mt-1"><Badge tone="brand">{user.plan.name}</Badge> <LinkButton href="/pricing" size="sm" variant="ghost">Change</LinkButton></dd></div>
          </dl>
        </Card>
        <Card title="Your data rights" subtitle="In line with India's Digital Personal Data Protection Act principles">
          <div className="space-y-4 text-sm text-ink-700">
            <div className="flex items-center justify-between gap-4"><div><b>Download your data</b><p className="text-ink-500">Account details, consent record, valuations, saved items and reports as JSON.</p></div>
              <Button variant="secondary" onClick={exportData}>Export</Button></div>
            <div className="border-t border-line pt-4">
              <b className="text-bad-600">Delete account</b>
              <p className="text-ink-500">Permanently erases your account, the properties you entered, valuations, saved items and reports. This can't be undone. Anonymous audit entries are kept for security.</p>
              {user.is_demo ? <p className="mt-2 text-xs text-ink-400">Demo accounts can't be deleted.</p> : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input className="input max-w-[220px]" placeholder='Type "DELETE" to confirm' value={confirm} onChange={(e) => setConfirm(e.target.value)} />
                  <Button variant="danger" disabled={confirm !== "DELETE"} loading={busy} onClick={del}>Delete my account</Button>
                </div>
              )}
            </div>
            <ErrorBox error={err} />
          </div>
        </Card>
      </div>
    </>
  );
}
