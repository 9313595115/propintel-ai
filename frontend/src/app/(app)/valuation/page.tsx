"use client";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, MapPin, Wand2, X } from "lucide-react";
import { Button, Card, ErrorBox, Field, Notice, PageHeader, Segmented, UpgradeGate } from "@/components/ui";
import { PageSkeleton } from "@/components/Skeletons";
import { LocationPickerMap, nearest, type Centre } from "@/components/LocationPicker";
import { api, ApiError } from "@/lib/api";
import { inrWords, num } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

type Form = Record<string, any>;
type Errors = Record<string, string>;
const EMPTY: Form = {
  locality_id: "", project_name: "", address: "", latitude: "", longitude: "", property_type: "Apartment", bhk: "2",
  carpet_area: "", built_up_area: "", super_built_up_area: "", building_age: "0", floor: "", total_floors: "",
  furnishing: "Unfurnished", parking: "1", condition: "Good", amenities: [] as string[], asking_price: "",
};

/** Order in which fields appear, so we can jump to the first problem. */
const FIELD_ORDER = ["locality_id", "latitude", "longitude", "property_type", "bhk", "carpet_area", "built_up_area",
  "super_built_up_area", "building_age", "floor", "total_floors", "furnishing", "parking", "condition", "amenities", "asking_price"];
const STEP_OF: Record<string, string> = {
  locality_id: "location", latitude: "location", longitude: "location", project_name: "location", address: "location",
  asking_price: "price", furnishing: "features", parking: "features", condition: "features", amenities: "features",
};
const stepOf = (k: string) => STEP_OF[k] ?? "property";

function validate(f: Form, t: { isPlot: boolean; hasFloors: boolean }): Errors {
  const e: Errors = {};
  const n = (v: any) => (v === "" || v === null || v === undefined ? null : Number(v));
  if (!f.locality_id) e.locality_id = "Choose the locality the property is in.";
  const carpet = n(f.carpet_area), built = n(f.built_up_area), sup = n(f.super_built_up_area);
  const label = t.isPlot ? "plot area" : "carpet area";
  if (carpet === null) e.carpet_area = `Enter the ${label} in sq ft.`;
  else if (!(carpet > 100 && carpet <= 50000)) e.carpet_area = `The ${label} should be between 101 and 50,000 sq ft.`;
  if (!t.isPlot) {
    if (built !== null && carpet !== null && built < carpet) e.built_up_area = "Built-up area is always at least the carpet area. Please check both numbers.";
    if (t.hasFloors && sup !== null && (built ?? carpet ?? 0) > sup) e.super_built_up_area = "Super built-up area is always at least the built-up area.";
    const age = n(f.building_age);
    if (age !== null && !(age >= 0 && age <= 100)) e.building_age = "Building age should be between 0 and 100 years.";
    const tf = n(f.total_floors), fl = n(f.floor);
    if (tf !== null && !(tf >= 1 && tf <= 120)) e.total_floors = "Total floors should be between 1 and 120.";
    if (t.hasFloors && fl !== null && !(fl >= 0 && fl <= 120)) e.floor = "Floor number should be between 0 (ground) and 120.";
    else if (t.hasFloors && fl !== null && tf !== null && fl > tf) e.floor = `Floor ${fl} is above the building's ${tf} floors.`;
  }
  const ap = n(f.asking_price);
  if (ap !== null && !(ap >= 1e5 && ap <= 5e9)) e.asking_price = "Asking price should be between ₹1 lakh and ₹500 crore.";
  const lat = n(f.latitude), lon = n(f.longitude);
  if ((lat === null) !== (lon === null)) e.latitude = "Enter both latitude and longitude, or neither.";
  else if (lat !== null && !(lat >= 20 && lat <= 24.8 && lon! >= 68 && lon! <= 74.6)) e.latitude = "That location is outside Gujarat.";
  return e;
}

// ---- Price box: type in rupees, lakh or crore ----------------------------------------------------
const UNITS = { rupees: 1, lakh: 1e5, crore: 1e7 } as const;
type Unit = keyof typeof UNITS;
const groupIN = (s: string) => {
  const [i, d] = s.split(".");
  const g = i ? Number(i).toLocaleString("en-IN") : "";
  return d !== undefined ? `${g}.${d}` : g;
};
const toText = (rupees: string, u: Unit) => {
  if (rupees === "") return "";
  const v = Number(rupees) / UNITS[u];
  return u === "rupees" ? groupIN(String(Math.round(v))) : String(+v.toFixed(4));
};

function PriceInput({ value, onChange, error }: { value: string; onChange: (rupees: string) => void; error?: string }) {
  const [unit, setUnit] = useState<Unit>("lakh");
  const [text, setText] = useState(() => toText(value, "lakh"));
  // Keep the box in step when the value changes from outside (e.g. "Fill sample property").
  useEffect(() => {
    const parsed = text.replace(/,/g, "") === "" ? "" : String(Math.round(Number(text.replace(/,/g, "")) * UNITS[unit]));
    if (parsed !== value) setText(toText(value, unit));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (raw: string) => {
    let clean = raw.replace(/[^\d.]/g, "");
    const dot = clean.indexOf(".");
    if (dot >= 0) clean = clean.slice(0, dot + 1) + clean.slice(dot + 1).replace(/\./g, "");
    if (unit === "rupees") clean = clean.split(".")[0];
    setText(unit === "rupees" ? groupIN(clean) : clean);
    onChange(clean === "" || clean === "." ? "" : String(Math.round(Number(clean) * UNITS[unit])));
  };
  const switchUnit = (u: Unit) => { setUnit(u); setText(toText(value, u)); };

  return (
    <div>
      <label htmlFor="f-asking_price" className="mb-1.5 block text-[13px] font-medium text-ink-800">Seller&apos;s asking price</label>
      <div className={clsx("flex overflow-hidden rounded-lg border bg-white focus-within:ring-2 focus-within:ring-brand-500/30",
        error ? "border-bad-600" : "border-line focus-within:border-brand-500")}>
        <span className="grid place-items-center pl-3 text-sm text-ink-500">₹</span>
        <input id="f-asking_price" inputMode="decimal" autoComplete="off" value={text} onChange={(e) => change(e.target.value)}
          aria-invalid={!!error} aria-describedby="asking-help"
          placeholder={unit === "rupees" ? "85,00,000" : unit === "lakh" ? "85" : "1.2"}
          className="num min-w-0 flex-1 bg-transparent px-2 py-2 text-sm outline-none" />
        <select aria-label="Unit" value={unit} onChange={(e) => switchUnit(e.target.value as Unit)}
          className="border-l border-line bg-paper px-2 text-sm text-ink-700 outline-none">
          <option value="rupees">rupees</option><option value="lakh">lakh</option><option value="crore">crore</option>
        </select>
      </div>
      <span id="asking-help" className={clsx("mt-1 block text-xs", error ? "text-bad-600" : "text-ink-400")}>
        {error ?? (value ? <>= <b className="num font-medium text-ink-700">{inrWords(Number(value))}</b> (₹{num(Number(value))})</>
          : "Optional: we'll tell you if it looks over- or under-priced.")}
      </span>
    </div>
  );
}

// ---- Step progress ---------------------------------------------------------------------------------
type StepState = "done" | "todo" | "error" | "optional";
function StepList({ steps }: { steps: { id: string; label: string; state: StepState; note: string }[] }) {
  const required = steps.filter((s) => s.state !== "optional");
  const done = required.filter((s) => s.state === "done").length;
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs text-ink-500">
        <span>{done} of {required.length} required steps done</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-2" role="progressbar" aria-valuemin={0}
        aria-valuemax={required.length} aria-valuenow={done} aria-label="Required steps completed">
        <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(done / required.length) * 100}%` }} />
      </div>
      <ol className="mt-4 space-y-1">
        {steps.map((s, i) => (
          <li key={s.id}>
            <a href={`#step-${s.id}`} className="flex items-start gap-2.5 rounded-md px-1.5 py-1.5 text-sm hover:bg-paper">
              <span className={clsx("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold",
                s.state === "done" ? "bg-brand-600 text-white" : s.state === "error" ? "bg-bad-600 text-white" : "border border-line bg-white text-ink-500")}>
                {s.state === "done" ? <Check className="h-3 w-3" /> : s.state === "error" ? "!" : i + 1}
              </span>
              <span className="min-w-0">
                <span className="block font-medium text-ink-900">{s.label}</span>
                <span className={clsx("block text-xs", s.state === "error" ? "text-bad-600" : "text-ink-500")}>{s.note}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Phones: a compact strip that stays under the top bar, one chip per step. */
function MobileSteps({ steps }: { steps: { id: string; label: string; state: StepState; note: string }[] }) {
  const required = steps.filter((s) => s.state !== "optional");
  const done = required.filter((s) => s.state === "done").length;
  return (
    <div className="sticky top-14 z-10 -mx-4 mb-4 border-b border-line bg-paper/95 px-4 py-2 backdrop-blur sm:-mx-8 sm:px-8 lg:hidden">
      <div className="flex items-center gap-2">
        <ol className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]" aria-label="Form steps">
          {steps.map((s, i) => (
            <li key={s.id}>
              <a href={`#step-${s.id}`} className={clsx("flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1 text-xs font-medium",
                s.state === "done" ? "border-brand-600/30 bg-brand-50 text-brand-700" : s.state === "error" ? "border-bad-600/30 bg-bad-50 text-bad-600" : "border-line bg-white text-ink-700")}>
                {s.state === "done" ? <Check className="h-3 w-3" /> : s.state === "error" ? <AlertCircle className="h-3 w-3" /> : <span className="num">{i + 1}</span>}
                {s.label}
              </a>
            </li>
          ))}
        </ol>
        <span className="num shrink-0 text-[11px] text-ink-500">{done}/{required.length} required</span>
      </div>
    </div>
  );
}

export default function NewValuation() {
  const router = useRouter();
  const { data: meta, loading } = useFetch<any>("/api/meta");
  const [f, setF] = useState<Form>(EMPTY);
  const [errs, setErrs] = useState<Errors>({});
  const [tried, setTried] = useState(false);   // only show errors after the first attempt to submit
  const [err, setErr] = useState("");
  const [gate, setGate] = useState("");
  const [busy, setBusy] = useState(false);
  const [autoNote, setAutoNote] = useState("");

  const residential = ["Apartment", "Villa", "Independent House"].includes(f.property_type);
  const isPlot = f.property_type === "Plot";
  const hasFloors = f.property_type === "Apartment" || f.property_type === "Commercial";
  const centres: Centre[] = useMemo(() => (meta?.localities ?? []).filter((l: any) => l.lat && l.lon)
    .map((l: any) => ({ id: l.id, name: l.name, lat: l.lat, lon: l.lon })), [meta]);

  // Re-check as the user types, once they've tried to submit.
  useEffect(() => { if (tried) setErrs(validate(f, { isPlot, hasFloors })); }, [f, tried, isPlot, hasFloors]);

  if (loading || !meta) return <PageSkeleton variant="form" label="Loading form…" />;

  const set = (k: string, v: any) => setF((s) => ({ ...s, [k]: v }));
  const pin: [number, number] | null = f.latitude !== "" && f.longitude !== "" ? [Number(f.latitude), Number(f.longitude)] : null;
  const chosen = centres.find((c) => String(c.id) === String(f.locality_id));
  const near = pin ? nearest(pin, centres) : null;
  const chosenKm = pin && chosen ? nearest(pin, [chosen])!.km : null;

  const placePin = (lat: number, lon: number) => {
    setF((s) => ({ ...s, latitude: lat.toFixed(5), longitude: lon.toFixed(5) }));
    const nb = nearest([lat, lon], centres);
    if (!f.locality_id && nb && nb.km <= 6) {
      set("locality_id", String(nb.centre.id));
      setAutoNote(`We set the locality to ${nb.centre.name}, the closest one to your pin. Change it if that's wrong.`);
    } else setAutoNote("");
  };
  const clearPin = () => { setF((s) => ({ ...s, latitude: "", longitude: "" })); setAutoNote(""); };

  const fillSample = () => {
    const loc = meta.localities.find((l: any) => l.slug === "south-bopal") || meta.localities[0];
    setF({ ...EMPTY, locality_id: String(loc.id), property_type: "Apartment", bhk: "3", carpet_area: "1050", built_up_area: "1220",
      super_built_up_area: "1560", building_age: "4", floor: "7", total_floors: "12", furnishing: "Semi-Furnished", parking: "1",
      condition: "Good", amenities: ["Lift", "Security", "Power Backup", "Gym", "Garden"], asking_price: "9500000" });
    setAutoNote("");
  };

  const focusFirst = (e: Errors) => {
    const first = FIELD_ORDER.find((k) => e[k]) ?? Object.keys(e)[0];
    if (!first) return;
    const el = document.getElementById(`f-${first}`) ?? document.getElementById(`step-${stepOf(first)}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el && "focus" in el) (el as HTMLElement).focus({ preventScroll: true });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setGate(""); setTried(true);
    const v = validate(f, { isPlot, hasFloors });
    setErrs(v);
    if (Object.keys(v).length) { focusFirst(v); return; }
    const n = (x: any) => (x === "" || x === null ? null : Number(x));
    const body = {
      city: "Ahmedabad", locality_id: Number(f.locality_id), project_name: f.project_name || null, address: f.address || null,
      latitude: n(f.latitude), longitude: n(f.longitude), property_type: f.property_type, bhk: residential ? n(f.bhk) : null,
      carpet_area: n(f.carpet_area), built_up_area: isPlot ? null : n(f.built_up_area), super_built_up_area: hasFloors ? n(f.super_built_up_area) : null,
      building_age: isPlot ? 0 : n(f.building_age) ?? 0, floor: hasFloors ? n(f.floor) : residential ? 0 : null,
      total_floors: isPlot ? null : n(f.total_floors), furnishing: f.furnishing, parking: isPlot ? 0 : n(f.parking) ?? 0,
      condition: f.condition, amenities: f.amenities, asking_price: n(f.asking_price),
    };
    setBusy(true);
    try {
      const r = await api<any>("/api/valuations", { body });
      router.push(`/valuation/${r.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) setGate(e.message);
      else if (e instanceof ApiError && Object.keys(e.fields).length) { setErrs(e.fields); focusFirst(e.fields); setErr("Please fix the highlighted fields."); }
      else setErr((e as Error).message);
      setBusy(false);
    }
  };

  const shown = tried ? errs : {};
  const inputCls = (k: string) => clsx("input", shown[k] && "border-bad-600 focus:border-bad-600");
  const aria = (k: string) => ({ id: `f-${k}`, "aria-invalid": !!shown[k] || undefined });
  const stepHasErr = (s: string) => Object.keys(shown).some((k) => stepOf(k) === s);
  const carpetOk = !validate(f, { isPlot, hasFloors }).carpet_area;
  const propOk = carpetOk && !Object.keys(validate(f, { isPlot, hasFloors })).some((k) => stepOf(k) === "property");
  const steps = [
    { id: "location", label: "Location", state: (stepHasErr("location") ? "error" : f.locality_id ? "done" : "todo") as StepState,
      note: chosen ? `${chosen.name}${pin ? " · pinned on map" : ""}` : "Choose a locality" },
    { id: "property", label: "Property", state: (stepHasErr("property") ? "error" : propOk ? "done" : "todo") as StepState,
      note: f.carpet_area ? `${residential ? `${f.bhk} BHK ` : ""}${f.property_type} · ${num(Number(f.carpet_area))} sq ft` : "Type and size" },
    ...(!isPlot ? [{ id: "features", label: "Features & condition", state: "optional" as StepState,
      note: `Optional · ${f.amenities.length} amenities` }] : []),
    { id: "price", label: "Asking price", state: (stepHasErr("price") ? "error" : "optional") as StepState,
      note: f.asking_price ? inrWords(Number(f.asking_price)) : "Optional" },
  ];

  const projects = meta.projects.filter((p: any) => String(p.locality_id) === String(f.locality_id));

  return (
    <>
      <PageHeader eyebrow="Module A · Valuation" title="Value a property"
        subtitle="Enter what you know. More detail gives a tighter range. Fields marked * are required."
        actions={<Button variant="secondary" onClick={fillSample} type="button"><Wand2 className="h-4 w-4" /> Fill sample property</Button>} />
      {gate && <div className="mb-6"><UpgradeGate message={gate} /></div>}
      <MobileSteps steps={steps} />
      <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-6">
          <div id="step-location" className="scroll-mt-24"><Card title="1. Location">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="City"><select className="input" disabled><option>Ahmedabad</option></select></Field>
              <Field label="Locality *" hint="The pilot covers 5 localities." error={shown.locality_id}>
                <select className={inputCls("locality_id")} {...aria("locality_id")} value={f.locality_id}
                  onChange={(e) => { set("locality_id", e.target.value); setAutoNote(""); }}>
                  <option value="">Select locality…</option>
                  {meta.localities.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </Field>
              <Field label="Project / building name" hint={projects.length ? "Pick a known (synthetic) project or type any name." : "Optional."}>
                <input className="input" list="projects" value={f.project_name} onChange={(e) => set("project_name", e.target.value)} maxLength={200} />
                <datalist id="projects">{projects.map((p: any) => <option key={p.name} value={p.name} />)}</datalist>
              </Field>
              <Field label="Address"><input className="input" value={f.address} onChange={(e) => set("address", e.target.value)} maxLength={300} placeholder="Optional" /></Field>
            </div>

            <div className="mt-5">
              <div className="mb-1.5 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <span className="block text-[13px] font-medium text-ink-800">Exact location on the map</span>
                  <span className="block text-xs text-ink-400">Optional. Click the map to drop a pin, drag it to adjust. A pin helps us pick the closest comparable sales.</span>
                </div>
                {pin && <Button type="button" variant="secondary" size="sm" onClick={clearPin}><X className="h-3.5 w-3.5" /> Clear pin</Button>}
              </div>
              <LocationPickerMap pin={pin} centres={centres} focus={chosen ? [chosen.lat, chosen.lon] : null} onPick={placePin} />
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
                <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />
                  {pin ? <span className="num">Pinned at {f.latitude}, {f.longitude}</span> : chosen ? `No pin: we'll use the centre of ${chosen.name}` : "No pin yet"}</span>
              </div>
              {autoNote && <Notice tone="info" className="mt-3">{autoNote}</Notice>}
              {pin && near && chosen && near.centre.id !== chosen.id && chosenKm! - near.km > 1 && (
                <Notice className="mt-3">
                  Your pin is {near.km.toFixed(1)} km from {near.centre.name} but {chosenKm!.toFixed(1)} km from {chosen.name}, the locality you chose.{" "}
                  <button type="button" className="font-medium underline" onClick={() => { set("locality_id", String(near.centre.id)); setAutoNote(""); }}>
                    Switch to {near.centre.name}</button>
                </Notice>
              )}
              {pin && near && near.km > 8 && (
                <Notice className="mt-3">This pin is {near.km.toFixed(0)} km from the nearest pilot locality. Our sample data doesn&apos;t cover that area, so the estimate will be less reliable.</Notice>
              )}
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-xs text-brand-700">Enter coordinates instead</summary>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <Field label="Latitude" hint="e.g. 23.0300" error={shown.latitude}>
                    <input className={inputCls("latitude")} {...aria("latitude")} inputMode="decimal" value={f.latitude} onChange={(e) => set("latitude", e.target.value)} />
                  </Field>
                  <Field label="Longitude" hint="e.g. 72.5070" error={shown.longitude}>
                    <input className={inputCls("longitude")} {...aria("longitude")} inputMode="decimal" value={f.longitude} onChange={(e) => set("longitude", e.target.value)} />
                  </Field>
                </div>
              </details>
              {shown.latitude && <p className="mt-2 flex items-center gap-1 text-xs text-bad-600"><AlertCircle className="h-3.5 w-3.5" /> {shown.latitude}</p>}
            </div>
          </Card></div>

          <div id="step-property" className="scroll-mt-24"><Card title="2. Property">
            <div className="mb-4">
              <span className="mb-1.5 block text-[13px] font-medium text-ink-800">Property type *</span>
              <Segmented value={f.property_type} onChange={(v) => set("property_type", v)}
                options={meta.property_types.map((t: string) => ({ value: t, label: t }))} />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {residential && (
                <Field label="BHK *"><select className="input" {...aria("bhk")} value={f.bhk} onChange={(e) => set("bhk", e.target.value)}>
                  {[1, 2, 3, 4, 5, 6].map((b) => <option key={b} value={b}>{b} BHK</option>)}</select></Field>
              )}
              <Field label={isPlot ? "Plot area (sq ft) *" : "Carpet area (sq ft) *"} hint="RERA carpet area: the usable floor inside the walls" error={shown.carpet_area}>
                <input className={inputCls("carpet_area")} {...aria("carpet_area")} type="number" inputMode="numeric" value={f.carpet_area} onChange={(e) => set("carpet_area", e.target.value)} />
              </Field>
              {!isPlot && <Field label="Built-up area (sq ft)" hint="Optional" error={shown.built_up_area}>
                <input className={inputCls("built_up_area")} {...aria("built_up_area")} type="number" inputMode="numeric" value={f.built_up_area} onChange={(e) => set("built_up_area", e.target.value)} /></Field>}
              {hasFloors && <Field label="Super built-up (sq ft)" hint="Optional" error={shown.super_built_up_area}>
                <input className={inputCls("super_built_up_area")} {...aria("super_built_up_area")} type="number" inputMode="numeric" value={f.super_built_up_area} onChange={(e) => set("super_built_up_area", e.target.value)} /></Field>}
              {!isPlot && <Field label="Building age (years)" error={shown.building_age}>
                <input className={inputCls("building_age")} {...aria("building_age")} type="number" inputMode="numeric" value={f.building_age} onChange={(e) => set("building_age", e.target.value)} /></Field>}
              {hasFloors && <Field label="Floor number" hint="0 = ground" error={shown.floor}>
                <input className={inputCls("floor")} {...aria("floor")} type="number" inputMode="numeric" value={f.floor} onChange={(e) => set("floor", e.target.value)} /></Field>}
              {!isPlot && <Field label="Total floors" error={shown.total_floors}>
                <input className={inputCls("total_floors")} {...aria("total_floors")} type="number" inputMode="numeric" value={f.total_floors} onChange={(e) => set("total_floors", e.target.value)} /></Field>}
            </div>
          </Card></div>

          {!isPlot && (
            <div id="step-features" className="scroll-mt-24"><Card title="3. Features & condition">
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
                      <button type="button" key={a} aria-pressed={on} onClick={() => set("amenities", on ? f.amenities.filter((x: string) => x !== a) : [...f.amenities, a])}
                        className={clsx("rounded-full border px-3 py-1.5 text-xs transition-colors",
                          on ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line bg-white text-ink-700 hover:border-ink-300")}>
                        {on ? "✓ " : ""}{a}
                      </button>
                    );
                  })}
                </div>
              </div>
            </Card></div>
          )}

        </div>

        <div className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <Card className="hidden lg:block" title="Your progress"><StepList steps={steps} /></Card>
          <div id="step-price" className="scroll-mt-24"><Card title={isPlot ? "3. Asking price" : "4. Asking price"}>
            <PriceInput value={f.asking_price} onChange={(v) => set("asking_price", v)} error={shown.asking_price} />
            {tried && Object.keys(errs).length > 0 && (
              <div role="alert" className="mt-4 rounded-lg border border-bad-600/25 bg-bad-50 px-3.5 py-2.5 text-sm text-bad-600">
                {Object.keys(errs).length === 1 ? "One field needs fixing" : `${Object.keys(errs).length} fields need fixing`}:{" "}
                {FIELD_ORDER.filter((k) => errs[k]).map((k, i) => (
                  <span key={k}>{i > 0 && " · "}<button type="button" className="underline" onClick={() => focusFirst({ [k]: errs[k] })}>{errs[k]}</button></span>
                ))}
              </div>
            )}
            <div className="mt-4"><ErrorBox error={Object.keys(errs).length ? null : err} /></div>
            <Button type="submit" size="lg" className="mt-4 w-full" loading={busy}>{busy ? "Analysing…" : "Get valuation"}</Button>
          </Card></div>
          <Notice>Results use <b>synthetic demonstration data</b>. They show how the platform works, not real Ahmedabad market values.</Notice>
          <Notice tone="info">You get: estimated value & range, ₹/sq ft, asking-price check, comparables, value drivers, rent & yield, 5-year scenarios, risks and an investment score.</Notice>
        </div>
      </form>
    </>
  );
}
