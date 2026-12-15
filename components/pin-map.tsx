"use client";

import { useEffect, useRef, useState } from "react";
import type { CircleMarker, Map as LeafletMap } from "leaflet";
import type { Coordinate } from "@/lib/coordinates";
import { useCopy } from "./language-controls";
import "leaflet/dist/leaflet.css";

const tileUrl = process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const tileAttribution = '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>';

type VisiblePin = Coordinate & { name: string; color: string };

export function PinMap({ onChoose, results }: {
  onChoose?: (pin: Coordinate) => void;
  results?: { answer: Coordinate; guesses: VisiblePin[] };
}) {
  const t = useCopy();
  const container = useRef<HTMLDivElement>(null);
  const choose = useRef(onChoose);
  choose.current = onChoose;
  const resultPins = useRef(results);
  resultPins.current = results;
  const resultKey = JSON.stringify(results);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let removed = false;
    let map: LeafletMap | undefined;
    void import("leaflet").then((leaflet) => {
      if (!container.current || removed) return;
      map = leaflet.map(container.current, {
        minZoom: 1, maxZoom: 18, scrollWheelZoom: false, worldCopyJump: true,
      }).setView([20, 0], 1);
      leaflet.tileLayer(tileUrl, { attribution: tileAttribution, maxZoom: 18 }).addTo(map);
      map.attributionControl.setPrefix(false);
      const results = resultPins.current;
      if (results) {
        const actual = leaflet.latLng(results.answer.latitude, results.answer.longitude);
        const bounds = leaflet.latLngBounds(actual, actual);
        for (const { latitude, longitude, name, color } of results.guesses) {
          const wrapped = actual.lng + ((longitude - actual.lng + 540) % 360 - 180);
          const pin = leaflet.latLng(latitude, wrapped);
          bounds.extend(pin);
          const label = document.createElement("span");
          label.textContent = name;
          leaflet.circleMarker(pin, { radius: 7, color: "#fff7dc", weight: 2, fillColor: color, fillOpacity: 1 })
            .addTo(map).bindTooltip(label);
        }
        leaflet.circleMarker(actual, { radius: 11, color: "#fff7dc", weight: 3, fillColor: "#172b23", fillOpacity: 1 }).addTo(map);
        map.fitBounds(bounds, { padding: [22, 22], maxZoom: 12 });
        return;
      }
      let marker: CircleMarker | undefined;
      function place(lat: number, lng: number) {
        if (!map) return;
        const longitude = ((lng + 180) % 360 + 360) % 360 - 180;
        if (marker) marker.setLatLng([lat, lng]);
        else marker = leaflet.circleMarker([lat, lng], {
          radius: 9, color: "#fff7dc", weight: 3, fillColor: "#9e321e", fillOpacity: 1, interactive: false,
        }).addTo(map);
        choose.current?.({ latitude: lat, longitude });
      }
      map.on("click", ({ latlng }) => place(latlng.lat, latlng.lng));
      map.on("keydown", ({ originalEvent }) => {
        if (originalEvent.key !== "Enter" || originalEvent.target !== container.current || !map) return;
        const center = map.getCenter();
        place(center.lat, center.lng);
      });
    }).catch(() => { if (!removed) setFailed(true); });
    return () => { removed = true; map?.remove(); };
  }, [resultKey]);

  return <div className="pin-map-wrap">
    <div className="pin-map" ref={container} aria-label={t(results ? "Answer and player pins" : "Tap the map to place a pin")} tabIndex={0} />
    {failed && <p role="status">{t("Map unavailable")}</p>}
    <a className="pin-map-credit" href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">{t("Report a map issue")}</a>
  </div>;
}
