"use client";
import dynamic from "next/dynamic";
import type { Centre } from "./LocationPickerMap";

/** Leaflet needs the browser `window`, so the picker map is loaded client-side only. */
export const LocationPickerMap = dynamic(() => import("./LocationPickerMap"), {
  ssr: false,
  loading: () => <div className="h-[280px] animate-pulse rounded-xl bg-paper-2" />,
});
export type { Centre };

/** Straight-line distance in km between two points (haversine formula). */
export function distanceKm(a: [number, number], b: [number, number]): number {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** The locality centre nearest to a point. */
export function nearest(p: [number, number], centres: Centre[]): { centre: Centre; km: number } | null {
  let best: { centre: Centre; km: number } | null = null;
  for (const c of centres) {
    const km = distanceKm(p, [c.lat, c.lon]);
    if (!best || km < best.km) best = { centre: c, km };
  }
  return best;
}
