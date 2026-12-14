"use client";
/**
 * Click-to-place map for choosing a property's exact location.
 * Leaflet + OpenStreetMap (free, no API key). Loaded client-side only via LocationPicker.tsx.
 */
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";

/** On phones a one-finger swipe should scroll the page; tapping still drops the pin. */
const TOUCH = L.Browser.mobile;

export type Centre = { id: number; name: string; lat: number; lon: number };

// A CSS pin (Leaflet's default image icons break in bundlers, so we draw our own).
const pinIcon = L.divIcon({
  className: "",
  html: '<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#0E7C6B;border:3px solid #fff;box-shadow:0 2px 6px rgba(11,31,51,.35)"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 22],
});

function ClickToPlace({ onPick }: { onPick: (lat: number, lon: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

/** Re-centres the map when the chosen locality or pin changes. */
function FlyTo({ target, zoom }: { target: [number, number] | null; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, Math.max(map.getZoom(), zoom), { duration: 0.5 });
  }, [map, target?.[0], target?.[1], zoom]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function LocationPickerMap({ pin, centres, focus, onPick, height = 280 }: {
  pin: [number, number] | null; centres: Centre[]; focus: [number, number] | null;
  onPick: (lat: number, lon: number) => void; height?: number;
}) {
  return (
    <div style={{ height }} className="relative overflow-hidden rounded-xl border border-line">
      <MapContainer center={focus ?? [23.03, 72.52]} zoom={focus ? 14 : 12} scrollWheelZoom={false} dragging={!TOUCH}
        style={{ height: "100%", width: "100%", cursor: "crosshair" }}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <ClickToPlace onPick={onPick} />
        <FlyTo target={pin ?? focus} zoom={14} />
        {centres.map((c) => (
          <CircleMarker key={c.id} center={[c.lat, c.lon]} radius={5}
            pathOptions={{ color: "#5B6B7A", weight: 1, fillColor: "#5B6B7A", fillOpacity: 0.35 }}>
            <Tooltip direction="top" offset={[0, -4]}>{c.name} (locality centre)</Tooltip>
          </CircleMarker>
        ))}
        {pin && (
          <Marker position={pin} icon={pinIcon} draggable keyboard={false}
            eventHandlers={{ dragend: (e) => { const p = (e.target as L.Marker).getLatLng(); onPick(p.lat, p.lng); } }}>
            <Tooltip direction="top" offset={[0, -20]}>Your property (drag to adjust)</Tooltip>
          </Marker>
        )}
      </MapContainer>
      {TOUCH && <div className="pointer-events-none absolute bottom-1.5 left-1.5 z-[400] rounded bg-white/90 px-1.5 py-0.5 text-[10px] text-ink-700 shadow-card">Tap to place the pin · pinch to move or zoom</div>}
    </div>
  );
}
