import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "AlbaLift · Gestión de Montacargas",
  description: "Gestión operativa de montacargas por AlbaVision",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es-CO">
      <body>{children}</body>
    </html>
  );
}
