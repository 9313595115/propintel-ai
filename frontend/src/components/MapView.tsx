"use client";
/**
 * Interactive map: Leaflet + OpenStreetMap tiles (free, no API key).
 * Production note: OSM's public tiles are not for heavy commercial traffic.
 * Switch the tile URL to a provider such as MapTiler/Stadia/Mapbox before launch.
 */
import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from "react-leaflet";

export type MapPoint = {
  lat: number; lon: number; label: string; detail?: string; color?: string; radius?: number; href?: string;
};

export default function MapView({ points, center, zoom = 12, height = 360 }:
  { points: MapPoint[]; center?: [number, number]; zoom?: number; height?: number }) {
  const c: [number, number] = center || (points.length ? [points[0].lat, points[0].lon] : [23.03, 72.52]);
  return (
    <div style={{ height }} className="overflow-hidden rounded-xl border border-line">
      <MapContainer center={c} zoom={zoom} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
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
    </div>
  );
}
