import type { NextConfig } from "next";
// Bloqueo de publicación retirado el 22/09/2026: Next.js 16.3.6 (parche de
// GHSA-vcvr-r3jv-pc5j, https://nextjs.org/blog/upcoming-nextjs-security-release-september-22-2026)
// se publicó ese mismo día y ya está instalado; `npm run check` y `npm run build`
// se repitieron después de actualizar, conforme al camino de remediación descrito
// en docs/SECURITY.md. Siguen pendientes los demás puntos de esa lista (rate
// limit de login, RLS multi-organización, SMTP real, CSP con nonce): este
// servidor solo debe usarse como demo temporal y controlada, no como
// aprobación productiva de F1.
// El origen de Supabase se necesita en el CSP para mostrar las fotos de
// equipo (Storage) y para que el cliente pueda llamar a su API.
const supabaseOrigin = process.env.SUPABASE_URL
  ? new URL(process.env.SUPABASE_URL).origin
  : "";
const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Cache-Control", value: "private, no-store" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            // 'unsafe-eval' solo en desarrollo: Turbopack/React lo requieren para
            // el overlay de errores y el HMR. Nunca se agrega en producción.
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'" +
              (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "") +
              `; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tiles.openfreemap.org ${supabaseOrigin}; connect-src 'self' https://tiles.openfreemap.org ${supabaseOrigin}; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`,
          },
        ],
      },
    ];
  },
};
export default config;
