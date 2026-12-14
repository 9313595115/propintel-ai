"use client";
import clsx from "clsx";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowUp, Bot } from "lucide-react";
import { Markdown } from "@/components/Markdown";
import { Badge, Card, Notice, PageHeader } from "@/components/ui";
import { ValuationPicker } from "@/components/ValuationPicker";
import { api } from "@/lib/api";
import { useFetch } from "@/lib/useFetch";

type Msg = { role: "user" | "assistant"; content: string; engine?: string; sources?: string[] };
const PROPERTY_QS = ["Is this property overpriced?", "What should I offer the seller?", "How was this property valued?",
  "What are the investment risks?", "What rental income can I expect?", "What could it be worth in 5 years?"];
const GENERAL_QS = ["Which locality is better for a 5-year investment?", "What documents should I ask the seller for?",
  "Tell me about Shela", "Compare these properties"];

function AssistantInner() {
  const sp = useSearchParams();
  const { data: meta } = useFetch<any>("/api/meta");
  const [vid, setVid] = useState(sp.get("valuation") || "");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);

  const send = async (q: string) => {
    if (!q.trim() || busy) return;
    const history = msgs.map(({ role, content }) => ({ role, content })).slice(-10);
    setMsgs((m) => [...m, { role: "user", content: q }]);
    setText(""); setBusy(true);
    try {
      let compare: number[] = [];
      if (/compare/i.test(q) && !vid) {
        const vals = await api<any[]>("/api/valuations");
        compare = vals.slice(0, 3).map((v) => v.id);
      }
      const r = await api<any>("/api/assistant/chat", { body: { message: q, history, valuation_id: vid ? Number(vid) : null, compare_valuation_ids: compare } });
      setMsgs((m) => [...m, { role: "assistant", content: r.answer, engine: r.engine, sources: r.sources }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "assistant", content: `⚠️ ${(e as Error).message}` }]);
    }
    setBusy(false);
  };

  return (
    <>
      <PageHeader eyebrow="Module F · AI assistant" title="Ask PropIntel"
        subtitle="Answers come from platform data and engine calculations. The assistant can't invent prices, legal checks or infrastructure news." />
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="min-w-0 space-y-4">
          <Card title="Property context">
            <ValuationPicker value={vid} onChange={setVid} placeholder="No property (general questions)" />
            <p className="mt-2 text-xs text-ink-500">Choose a valuation to ask property-specific questions.</p>
          </Card>
          <Card title="Try asking">
            <div className="flex flex-col gap-1.5">
              {(vid ? PROPERTY_QS : []).concat(GENERAL_QS).map((q) => (
                <button key={q} onClick={() => send(q)} className="rounded-lg px-2.5 py-2 text-left text-[13px] text-ink-700 hover:bg-paper-2">{q}</button>
              ))}
            </div>
          </Card>
          <Notice tone="info">
            Engine: {meta?.llm_enabled ? <b>Claude (API key configured)</b> : <><b>built-in rule-based assistant</b>. Add an Anthropic API key in <code>backend/.env</code> for natural-language answers.</>}
          </Notice>
        </div>

        <div className="card flex h-[calc(100vh-220px)] min-h-[520px] flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            {msgs.length === 0 && (
              <div className="grid h-full place-items-center text-center">
                <div><div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-brand-50"><Bot className="h-6 w-6 text-brand-700" /></div>
                  <p className="mt-3 font-display text-xl">How can I help with your property decision?</p>
                  <p className="mt-1 text-sm text-ink-500">Pick a suggestion or type a question.</p></div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={clsx("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <div className={clsx("max-w-[85%] rounded-2xl px-4 py-3", m.role === "user" ? "bg-ink-900 text-white" : "border border-line bg-paper/60")}>
                  {m.role === "user" ? <p className="text-sm">{m.content}</p> : <Markdown text={m.content} />}
                  {m.engine && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-line pt-2">
                      <Badge tone="neutral">{m.engine === "claude" ? "Claude" : "Rule-based"}</Badge>
                      <span className="text-[11px] text-ink-400">Sources: {m.sources?.slice(0, 3).join(", ")}{(m.sources?.length || 0) > 3 ? "…" : ""} · synthetic data</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && <div className="flex gap-1.5 px-2">{[0, 1, 2].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-ink-300" style={{ animationDelay: `${d * 120}ms` }} />)}</div>}
            <div ref={end} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex items-end gap-2 border-t border-line p-3">
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={2000} placeholder="Ask about value, price, rent, risks, localities…"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }}
              className="input max-h-32 min-h-[42px] resize-none" />
            <button type="submit" disabled={busy || !text.trim()} aria-label="Send"
              className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40"><ArrowUp className="h-4 w-4" /></button>
          </form>
        </div>
      </div>
    </>
  );
}
export default function Page() { return <Suspense><AssistantInner /></Suspense>; }
