"use client";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Wand2 } from "lucide-react";
import { Button, Card, ErrorBox, Field, Notice, PageHeader, Segmented, UpgradeGate } from "@/components/ui";
import { PageSkeleton } from "@/components/Skeletons";
import { api, ApiError } from "@/lib/api";
import { inr } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

type Form = Record<string, any>;
const EMPTY: Form = {
  locality_id: "", project_name: "", address: "", latitude: "", longitude: "", property_type: "Apartment", bhk: "2",
  carpet_area: "", built_up_area: "", super_built_up_area: "", building_age: "0", floor: "", total_floors: "",
  furnishing: "Unfurnished", parking: "1", condition: "Good", amenities: [] as string[], asking_price: "",
};

export default function NewValuation() {
  const router = useRouter();
  const { data: meta, loading } = useFetch<any>("/api/meta");
  const [f, setF] = useState<Form>(EMPTY);
  const [err, setErr] = useState("");
  const [gate, setGate] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((s) => ({ ...s, [k]: v }));
  if (loading || !meta) return <PageSkeleton variant="form" label="Loading form…" />;

  const residential = ["Apartment", "Villa", "Independent House"].includes(f.property_type);
  const isPlot = f.property_type === "Plot";
  const hasFloors = f.property_type === "Apartment" || f.property_type === "Commercial";

  const fillSample = () => {
    const loc = meta.localities.find((l: any) => l.slug === "south-bopal") || meta.localities[0];
    setF({ ...EMPTY, locality_id: String(loc.id), property_type: "Apartment", bhk: "3", carpet_area: "1050", built_up_area: "1220",
      super_built_up_area: "1560", building_age: "4", floor: "7", total_floors: "12", furnishing: "Semi-Furnished", parking: "1",
      condition: "Good", amenities: ["Lift", "Security", "Power Backup", "Gym", "Garden"], asking_price: "9500000" });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setGate("");
    const n = (v: any) => (v === "" || v === null ? null : Number(v));
    const body = {
      city: "Ahmedabad", locality_id: Number(f.locality_id), project_name: f.project_name || null, address: f.address || null,
      latitude: n(f.latitude), longitude: n(f.longitude), property_type: f.property_type, bhk: residential ? n(f.bhk) : null,
      carpet_area: n(f.carpet_area), built_up_area: n(f.built_up_area), super_built_up_area: n(f.super_built_up_area),
      building_age: isPlot ? 0 : n(f.building_age) ?? 0, floor: hasFloors ? n(f.floor) : residential ? 0 : null,
      total_floors: isPlot ? null : n(f.total_floors), furnishing: f.furnishing, parking: isPlot ? 0 : n(f.parking) ?? 0,
      condition: f.condition, amenities: f.amenities, asking_price: n(f.asking_price),
    };
    setBusy(true);
    try {
      const r = await api<any>("/api/valuations", { body });
      router.push(`/valuation/${r.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) setGate(e.message); else setErr((e as Error).message);
      setBusy(false);
    }
  };

  const projects = meta.projects.filter((p: any) => String(p.locality_id) === String(f.locality_id));

  return (
    <>
      <PageHeader eyebrow="Module A · Valuation" title="Value a property"
        subtitle="Enter what you know. More detail gives a tighter range. Fields marked * are required."
        actions={<Button variant="secondary" onClick={fillSample} type="button"><Wand2 className="h-4 w-4" /> Fill sample property</Button>} />
      {gate && <div className="mb-6"><UpgradeGate message={gate} /></div>}
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-6">
          <Card title="1. Location">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="City"><select className="input" disabled><option>Ahmedabad</option></select></Field>
              <Field label="Locality *" hint="Pilot covers 5 localities.">
                <select className="input" required value={f.locality_id} onChange={(e) => set("locality_id", e.target.value)}>
                  <option value="">Select locality…</option>
                  {meta.localities.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </Field>
              <Field label="Project / building name" hint={projects.length ? "Pick a known (synthetic) project or type any name." : "Optional."}>
                <input className="input" list="projects" value={f.project_name} onChange={(e) => set("project_name", e.target.value)} maxLength={200} />
                <datalist id="projects">{projects.map((p: any) => <option key={p.name} value={p.name} />)}</datalist>
              </Field>
              <Field label="Address"><input className="input" value={f.address} onChange={(e) => set("address", e.target.value)} maxLength={300} placeholder="Optional" /></Field>
              <Field label="Latitude" hint="Optional map location, e.g. 23.0300"><input className="input" type="number" step="0.0001" min={20} max={24.8} value={f.latitude} onChange={(e) => set("latitude", e.target.value)} /></Field>
              <Field label="Longitude" hint="e.g. 72.5070"><input className="input" type="number" step="0.0001" min={68} max={74.6} value={f.longitude} onChange={(e) => set("longitude", e.target.value)} /></Field>
            </div>
          </Card>

          <Card title="2. Property">
            <div className="mb-4">
              <span className="mb-1.5 block text-[13px] font-medium text-ink-800">Property type *</span>
              <Segmented value={f.property_type} onChange={(v) => set("property_type", v)}
                options={meta.property_types.map((t: string) => ({ value: t, label: t }))} />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {residential && (
                <Field label="BHK *"><select className="input" value={f.bhk} onChange={(e) => set("bhk", e.target.value)}>
                  {[1, 2, 3, 4, 5, 6].map((b) => <option key={b} value={b}>{b} BHK</option>)}</select></Field>
              )}
              <Field label={isPlot ? "Plot area (sq ft) *" : "Carpet area (sq ft) *"} hint="RERA carpet area">
                <input className="input" type="number" required min={101} max={50000} value={f.carpet_area} onChange={(e) => set("carpet_area", e.target.value)} />
              </Field>
              {!isPlot && <Field label="Built-up area (sq ft)"><input className="input" type="number" min={1} value={f.built_up_area} onChange={(e) => set("built_up_area", e.target.value)} /></Field>}
              {hasFloors && <Field label="Super built-up (sq ft)"><input className="input" type="number" min={1} value={f.super_built_up_area} onChange={(e) => set("super_built_up_area", e.target.value)} /></Field>}
              {!isPlot && <Field label="Building age (years)"><input className="input" type="number" min={0} max={100} value={f.building_age} onChange={(e) => set("building_age", e.target.value)} /></Field>}
              {hasFloors && <Field label="Floor number" hint="0 = ground"><input className="input" type="number" min={0} max={120} value={f.floor} onChange={(e) => set("floor", e.target.value)} /></Field>}
              {!isPlot && <Field label="Total floors"><input className="input" type="number" min={1} max={120} value={f.total_floors} onChange={(e) => set("total_floors", e.target.value)} /></Field>}
            </div>
          </Card>

          {!isPlot && (
            <Card title="3. Features & condition">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Furnishing"><select className="input" value={f.furnishing} onChange={(e) => set("furnishing", e.target.value)}>
                  {meta.furnishing.map((x: string) => <option key={x}>{x}</option>)}</select></Field>
                <Field label="Covered parking"><select className="input" value={f.parking} onChange={(e) => set("parking", e.target.value)}>
                  {[0, 1, 2, 3].map((x) => <option key={x} value={x}>{x === 0 ? "None" : x}</option>)}</select></Field>
                <Field label="Condition"><select className="input" value={f.condition} onChange={(e) => set("condition", e.target.value)}>
                  {meta.conditions.map((x: string) => <option key={x}>{x}</option>)}</select></Field>
              </div>
              <div className="mt-5">
                <span className="mb-2 block text-[13px] font-medium text-ink-800">Amenities</span>
                <div className="flex flex-wrap gap-2">
                  {meta.amenities.map((a: string) => {
                    const on = f.amenities.includes(a);
                    return (
                      <button type="button" key={a} onClick={() => set("amenities", on ? f.amenities.filter((x: string) => x !== a) : [...f.amenities, a])}
                        className={clsx("rounded-full border px-3 py-1.5 text-xs transition-colors",
                          on ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line bg-white text-ink-700 hover:border-ink-300")}>
                        {on ? "✓ " : ""}{a}
                      </button>
                    );
                  })}
                </div>
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <Card title="Asking price">
            <Field label="Seller's asking price (₹)" hint={f.asking_price ? `= ${inr(Number(f.asking_price))}` : "Optional: we'll tell you if it looks over- or under-priced."}>
              <input className="input" type="number" min={100000} max={5000000000} value={f.asking_price} onChange={(e) => set("asking_price", e.target.value)} placeholder="e.g. 8500000" />
            </Field>
            <ErrorBox error={err} />
            <Button type="submit" size="lg" className="mt-4 w-full" loading={busy}>{busy ? "Analysing…" : "Get valuation"}</Button>
          </Card>
          <Notice>Results use <b>synthetic demonstration data</b>. They show how the platform works, not real Ahmedabad market values.</Notice>
          <Notice tone="info">You get: estimated value & range, ₹/sq ft, asking-price check, comparables, value drivers, rent & yield, 5-year scenarios, risks and an investment score.</Notice>
        </div>
      </form>
    </>
  );
}
