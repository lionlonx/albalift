import { readdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const root = "demo-para-subir";
// maplibre-gl resolves its worker at runtime as "./maplibre-gl-worker.mjs"
// relative to its own bundled chunk URL. Vite never sees a static import for
// it, so the prebuilt file from the package must be copied in by hand.
// The worker file itself imports the unbundled "./maplibre-gl-shared.mjs"
// sibling, which needs to sit next to it too.
for (const file of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"])
  await copyFile("node_modules/maplibre-gl/dist/" + file, root + "/assets/" + file);
async function walk(dir) {
  let files = [];
  for (const f of await readdir(dir, { withFileTypes: true })) {
    const path = dir + "/" + f.name;
    if (f.isDirectory()) files = files.concat(await walk(path));
    else if (!["_headers", "sw.js"].includes(f.name))
      files.push(path.slice(root.length + 1));
  }
  return files;
}
const files = await walk(root);
const version = createHash("sha256");
for (const file of files) version.update(await readFile(root + "/" + file));
const cache = "albalift-static-" + version.digest("hex").slice(0, 12);
await writeFile(
  root + "/sw.js",
  `/* AlbaLift: static demo shell only. No Auth/API/remote-map cache. */
const CACHE=${JSON.stringify(cache)};
const FILES=${JSON.stringify(files.map((p) => "./" + p))};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('albalift-static-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin||url.pathname.includes('/api/')||url.pathname.includes('/login'))return;event.respondWith(caches.match(event.request,{ignoreVary:true}).then(cached=>cached||fetch(event.request).catch(error=>{if(event.request.mode==='navigate')return caches.match(new URL('./index.html',self.registration.scope),{ignoreVary:true});throw error;})));});
`,
);
console.log("PWA: " + files.length + " static files · " + cache);
