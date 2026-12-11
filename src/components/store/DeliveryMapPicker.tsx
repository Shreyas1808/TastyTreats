"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface DeliveryMapPickerProps {
  latitude: number;
  longitude: number;
  isLocked: boolean;
  onMarkerChange: (lat: number, lng: number) => void;
}

export function DeliveryMapPicker({
  latitude,
  longitude,
  isLocked,
  onMarkerChange,
}: DeliveryMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onMarkerChange);
  onChangeRef.current = onMarkerChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: 16,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const customPin = L.divIcon({
      className: "tt-delivery-pin",
      html: `<div style="width:30px;height:30px;border-radius:9999px;background:#233A29;border:3px solid #C99738;box-shadow:0 4px 12px rgba(24,41,28,0.45);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#FAF6EE;"></div></div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    const marker = L.marker([latitude, longitude], {
      draggable: !isLocked,
      icon: customPin,
    }).addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      onChangeRef.current(
        Number(pos.lat.toFixed(6)),
        Number(pos.lng.toFixed(6))
      );
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      if (!marker.dragging?.enabled()) return;
      marker.setLatLng(e.latlng);
      onChangeRef.current(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Initialize map once; coordinate updates are synced in the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (markerRef.current && mapRef.current) {
      const current = markerRef.current.getLatLng();
      if (
        Math.abs(current.lat - latitude) > 0.00001 ||
        Math.abs(current.lng - longitude) > 0.00001
      ) {
        markerRef.current.setLatLng([latitude, longitude]);
        mapRef.current.panTo([latitude, longitude], { animate: true });
      }
      if (isLocked) {
        markerRef.current.dragging?.disable();
      } else {
        markerRef.current.dragging?.enable();
      }
    }
  }, [latitude, longitude, isLocked]);

  return (
    <div
      ref={containerRef}
      className="h-64 w-full overflow-hidden rounded-xl border border-sage-200 bg-cream-200 sm:h-72"
      aria-label="Interactive delivery location map"
    />
  );
}
