// Cache de lecturas GET repetidas entre pantallas (contador de alertas y perfil
// del menú): evita dos peticiones extra en cada navegación.
const store = new Map<string, { at: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();
export async function cachedJson(url: string, ttlMs: number): Promise<unknown> {
  const hit = store.get(url);
  if (hit && Date.now() - hit.at < ttlMs) return hit.data;
  const pending = inflight.get(url);
  if (pending) return pending;
  const request = fetch(url)
    .then(async (r) => {
      if (!r.ok) return null;
      const data: unknown = await r.json();
      store.set(url, { at: Date.now(), data });
      return data;
    })
    .finally(() => inflight.delete(url));
  inflight.set(url, request);
  return request;
}
export function invalidateCache(prefix = "") {
  for (const k of store.keys()) if (k.startsWith(prefix)) store.delete(k);
}
