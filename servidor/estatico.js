// Servidor local sin dependencias para abrir el IDE en el navegador (los módulos ES no cargan desde file://).
//   npm start   ->   http://localhost:5173
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const PUERTO = Number(process.env.PUERTO) || 5173;
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
                ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".md": "text/markdown; charset=utf-8" };

export const servidor = () => createServer(async (pet, res) => {
  const ruta = decodeURIComponent(new URL(pet.url, "http://x").pathname);
  const archivo = normalize(join(RAIZ, ruta === "/" ? "index.html" : ruta));
  if (!archivo.startsWith(RAIZ + sep)) { res.writeHead(403).end(); return; }   // nada fuera de la carpeta del proyecto
  try {
    // «lib0/array» llega como /node_modules/lib0/array: si no existe tal cual, se prueba con .js
    const datos = await readFile(archivo).catch(e => (extname(archivo) ? Promise.reject(e) : readFile(archivo + ".js")));
    res.writeHead(200, { "Content-Type": TIPOS[extname(archivo) || ".js"] || "application/octet-stream", "Cache-Control": "no-store" }).end(datos);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("No existe: " + ruta);
  }
});

// `npm start` (o `node servidor/estatico.js`): servidor en el puerto fijo. La app de escritorio (app.js) lo importa y usa un puerto libre.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  servidor().listen(PUERTO, "127.0.0.1", () => console.log(`Raíz abierto en http://localhost:${PUERTO}`));
}
