"use client";
import { inr } from "@/lib/format";
import { useFetch } from "@/lib/useFetch";

/** Dropdown of the user's valued properties. */
export function ValuationPicker({ value, onChange, placeholder = "Select a valued property…", exclude = [] }:
  { value: string; onChange: (id: string) => void; placeholder?: string; exclude?: number[] }) {
  const { data } = useFetch<any[]>("/api/valuations");
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {(data || []).filter((v) => !exclude.includes(v.id)).map((v) => (
        <option key={v.id} value={v.id}>#{v.id} · {v.title} · {inr(v.estimated_value)}</option>
      ))}
    </select>
  );
}
