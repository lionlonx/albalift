import { spawn } from "node:child_process";
// El servidor de F1 es solo local. Ver docs/SECURITY.md antes de exponer Next.js.
const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1"],
  { stdio: "inherit" },
);
child.on("exit", (code) => process.exit(code ?? 1));
