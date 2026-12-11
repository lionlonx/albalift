import { z } from "zod";
const result = z.array(z.object({ lat: z.string(), lon: z.string() }));
async function search(query: string) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");
  url.searchParams.set("countrycodes", "co");
  const res = await fetch(url, {
    headers: { "User-Agent": "AlbaLift/1.0 (AlbaVision)", "Accept-Language": "es" },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return null;
  const first = result.parse(await res.json())[0];
  if (!first) return null;
  const lat = Number(first.lat);
  const lon = Number(first.lon);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}
// Normaliza direcciones colombianas ("Cra 48 #22-15") a algo que Nominatim
// entienda mejor ("Carrera 48 22-15").
function normalize(address: string) {
  return address
    .replace(/\b(cra|kr|cr)\.?\s/gi, "Carrera ")
    .replace(/\b(cll|cl)\.?\s/gi, "Calle ")
    .replace(/\b(av|avda)\.?\s/gi, "Avenida ")
    .replace(/\b(diag|dg)\.?\s/gi, "Diagonal ")
    .replace(/\b(trans|tv)\.?\s/gi, "Transversal ")
    .replace(/#\s*/g, "")
    .trim();
}
// Geocodifica con Nominatim (OpenStreetMap, sin clave): dirección completa,
// luego calle sin número, luego la ciudad (aproximada). Si nada funciona
// devuelve null y la sede queda con "coordenadas pendientes".
export async function geocode(address: string, city: string) {
  if (!address.trim() && !city.trim()) return null;
  const street = normalize(address);
  const streetOnly = street.replace(/\s\d+[\s-]*\d*\s*$/, "").trim();
  const attempts: { q: string; approximate: boolean }[] = [];
  if (street) attempts.push({ q: [street, city, "Colombia"].filter(Boolean).join(", "), approximate: false });
  if (streetOnly && streetOnly !== street)
    attempts.push({ q: [streetOnly, city, "Colombia"].filter(Boolean).join(", "), approximate: true });
  if (city.trim()) attempts.push({ q: `${city}, Colombia`, approximate: true });
  for (const a of attempts) {
    try {
      const found = await search(a.q);
      if (found) return { ...found, approximate: a.approximate };
    } catch {
      /* siguiente intento */
    }
  }
  return null;
}
