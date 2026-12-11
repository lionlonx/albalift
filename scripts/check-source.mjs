import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
const roots = ["app", "components", "lib"];
const errors = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (/\.(ts|tsx)$/.test(path)) {
      const text = await readFile(path, "utf8");
      if (/@ts-ignore|@ts-nocheck|\bas any\b|:\s*any\b/.test(text))
        errors.push(path + ": supresión de tipos");
      if (/service_role|SUPABASE_SERVICE_ROLE/.test(text))
        errors.push(path + ": revisar credencial privilegiada");
    }
  }
}
for (const root of roots) await walk(root);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(
  "Sin supresiones de tipos ni clave administrativa en la aplicación.",
);
