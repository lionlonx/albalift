"use client";
import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Site, Asset } from "@/lib/demo/schema";
export default function MapView({
  sites,
  assets = [],
  onPick,
}: {
  sites: Site[];
  assets?: Asset[];
  onPick?: (lat: number, lon: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  const pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    if (!el.current) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: el.current,
        style: "https://tiles.openfreemap.org/styles/liberty",
        center: [-75.59, 6.24],
        zoom: 10,
        attributionControl: { compact: true },
      });
      map.addControl(new maplibregl.NavigationControl(), "top-right");
      map.on("error", () =>
        setError(
          "El mapa no está disponible. Puedes usar las coordenadas y el listado de sedes.",
        ),
      );
      const bounds = new maplibregl.LngLatBounds();
      for (const site of sites.filter(
        (t) => t.lat !== null && t.lon !== null,
      )) {
        const div = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = site.name;
        const p = document.createElement("p");
        p.textContent = `${assets.filter((a) => a.siteId === site.id).length} equipos confirmados · ${site.address}`;
        div.append(title, p);
        new maplibregl.Marker({ color: "#193c46", draggable: !!pick.current })
          .setLngLat([site.lon!, site.lat!])
          .setPopup(new maplibregl.Popup().setDOMContent(div))
          .addTo(map)
          .on("dragend", function (e) {
            const pos = (e.target as maplibregl.Marker).getLngLat();
            pick.current?.(pos.lat, pos.lng);
          });
        bounds.extend([site.lon!, site.lat!]);
      }
      if (!bounds.isEmpty())
        map.fitBounds(bounds, { padding: 65, maxZoom: 13, duration: 0 });
      if (pick.current)
        map.on("click", (e) =>
          pick.current?.(
            Number(e.lngLat.lat.toFixed(6)),
            Number(e.lngLat.lng.toFixed(6)),
          ),
        );
      return () => map.remove();
    } catch {
      setError(
        "Tu navegador no pudo abrir el mapa. Usa las coordenadas manuales.",
      );
    }
  }, [sites, assets]);
  return (
    <div className="map-wrapper">
      <div ref={el} className="map-canvas" aria-label="Mapa de sedes" />
      {error && (
        <p role="status" className="message">
          {error}
        </p>
      )}
      {onPick && (
        <p>
          Haz clic en el mapa o arrastra el pin para completar las coordenadas.
        </p>
      )}
    </div>
  );
}
