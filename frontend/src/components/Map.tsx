"use client";
import dynamic from "next/dynamic";
/** Leaflet needs the browser `window`, so the map is loaded client-side only. */
export const Map = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="h-[360px] animate-pulse rounded-xl bg-paper-2" />,
});
export type { MapPoint } from "./MapView";
