"use client";
import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
type Site = { id: string; name: string; address: string; lat: number | null; lon: number | null };
export default function RealMap({
  sites,
  counts,
}: {
  sites: Site[];
  counts: Record<string, number>;
}) {
  const el = useRef<HTMLDivElement>(null);
  const fitRef = useRef<() => void>(() => undefined);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!el.current) return;
    let map: maplibregl.Map;
    try {
      // El bundler no detecta el worker de maplibre-gl (usa una URL armada en
      // tiempo de ejecución); se sirve manualmente desde public/.
      maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
      map = new maplibregl.Map({
        container: el.current,
        style: "https://tiles.openfreemap.org/styles/liberty",
        center: [-74.0721, 4.711],
        zoom: 11,
        attributionControl: { compact: true },
      });
      map.addControl(new maplibregl.NavigationControl(), "top-right");
      map.on("error", () =>
        setError(
          "El mapa no está disponible. Puedes usar el listado de sedes.",
        ),
      );
      const bounds = new maplibregl.LngLatBounds();
      for (const site of sites.filter((s) => s.lat !== null && s.lon !== null)) {
        const div = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = site.name;
        const p = document.createElement("p");
        p.textContent = `${counts[site.id] ?? 0} equipos confirmados · ${site.address}`;
        div.append(title, p);
        new maplibregl.Marker({ color: "#173d43" })
          .setLngLat([site.lon!, site.lat!])
          .setPopup(new maplibregl.Popup().setDOMContent(div))
          .addTo(map);
        bounds.extend([site.lon!, site.lat!]);
      }
      fitRef.current = () => {
        if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 65, maxZoom: 13, duration: 800 });
      };
      return () => map.remove();
    } catch {
      setError("Tu navegador no pudo abrir el mapa. Usa el listado de sedes.");
    }
  }, [sites, counts]);
  return (
    <div className="map-wrapper">
      <div ref={el} className="map-canvas" aria-label="Mapa de sedes" />
      <button type="button" className="btn" onClick={() => fitRef.current()}>
        Centrar en las sedes
      </button>
      {error && (
        <p role="status" className="message">
          {error}
        </p>
      )}
    </div>
  );
}
