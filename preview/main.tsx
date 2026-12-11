import React from "react";
import { createRoot } from "react-dom/client";
import FleetWorkspace from "../components/fleet-workspace";
import "../app/globals.css";
const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <React.StrictMode>
      <FleetWorkspace />
    </React.StrictMode>,
  );
if ("serviceWorker" in navigator && window.location.port !== "5173") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      /* Demo remains usable online if this browser declines offline installation. */
    });
  });
}
