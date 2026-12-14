"use client";
/**
 * Interactive map: Leaflet + OpenStreetMap tiles (free, no API key).
 * Production note: OSM's public tiles are not for heavy commercial traffic.
 * Switch the tile URL to a provider such as MapTiler/Stadia/Mapbox before launch.
 */
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from "react-leaflet";

/** On phones a one-finger swipe should scroll the page, not get stuck moving the map. */
const TOUCH = L.Browser.mobile;

export type MapPoint = {
  lat: number; lon: number; label: string; detail?: string; color?: string; radius?: number; href?: string;
};

export default function MapView({ points, center, zoom = 12, height = 360 }:
  { points: MapPoint[]; center?: [number, number]; zoom?: number; height?: number }) {
  const c: [number, number] = center || (points.length ? [points[0].lat, points[0].lon] : [23.03, 72.52]);
  // With several points and no fixed centre, zoom to fit all of them (so none sit off-screen).
  const bounds = !center && points.length > 1 ? (points.map((p) => [p.lat, p.lon]) as [number, number][]) : undefined;
  return (
    <div style={{ height }} className="relative overflow-hidden rounded-xl border border-line">
      <MapContainer {...(bounds ? { bounds, boundsOptions: { padding: [36, 36], maxZoom: 15 } } : { center: c, zoom })}
        scrollWheelZoom={false} dragging={!TOUCH} style={{ height: "100%", width: "100%" }}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                   url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {points.map((p, i) => (
          <CircleMarker key={i} center={[p.lat, p.lon]} radius={p.radius ?? 8}
                        pathOptions={{ color: "#FFFFFF", weight: 2, fillColor: p.color ?? "#0E7C6B", fillOpacity: 0.9 }}>
            <Tooltip direction="top" offset={[0, -6]}>{p.label}</Tooltip>
            <Popup>
              <div className="text-xs"><b>{p.label}</b>{p.detail && <div className="mt-1 text-ink-500">{p.detail}</div>}
                {p.href && <a className="mt-1 block text-brand-700" href={p.href}>Open →</a>}</div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      {TOUCH && <div className="pointer-events-none absolute bottom-1.5 left-1.5 z-[400] rounded bg-white/90 px-1.5 py-0.5 text-[10px] text-ink-700 shadow-card">Pinch with two fingers to move or zoom</div>}
    </div>
  );
}
