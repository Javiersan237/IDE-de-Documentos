// Raíz como aplicación de escritorio: su propia ventana (el «modo app» de Edge o Chrome), sin barra de direcciones
// ni pestañas, con su ícono en la barra de tareas. El servidor corre escondido y se apaga solo al cerrar la ventana.
//   npm run app        (en Windows, el acceso del menú Inicio lo abre sin consola: ver Raiz.vbs)
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { servidor } from "./estatico.js";

const PUERTO = Number(process.env.PUERTO) || 5180;   // fijo: el último documento se guarda por dirección, así no se pierde
const e = process.env;
const CANDIDATOS = process.platform === "win32"
  ? [e["ProgramFiles(x86)"], e.ProgramFiles, e.LOCALAPPDATA].filter(Boolean).flatMap(b => [
      join(b, "Microsoft", "Edge", "Application", "msedge.exe"), join(b, "Google", "Chrome", "Application", "chrome.exe")])
  : process.platform === "darwin"
    ? ["/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium"]
    : ["/usr/bin/microsoft-edge", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
const navegador = CANDIDATOS.find(existsSync);
// Perfil propio: la ventana es independiente de tu navegador normal y se sabe cuándo la cierras.
const perfil = join(e.LOCALAPPDATA || join(homedir(), ".config"), "Raiz", "ventana");
mkdirSync(perfil, { recursive: true });
const prueba = process.argv.includes("--prueba");   // para las pruebas automáticas: sin ventana visible

function abrirVentana(url, alCerrar) {
  if (!navegador) {
    console.log(`No encontré Edge ni Chrome. Abre ${url} en tu navegador.`);
    return;
  }
  const p = spawn(navegador, [`--app=${url}`, `--user-data-dir=${perfil}`, "--no-first-run", "--no-default-browser-check",
    "--window-size=1440,900", ...(prueba ? ["--headless=new", "--remote-debugging-port=0"] : [])], { stdio: "ignore" });
  p.on("exit", alCerrar);
  console.log(`Raíz abierto en su ventana (${url})`);
}

const srv = servidor();
srv.on("error", async err => {
  if (err.code !== "EADDRINUSE") throw err;
  // Ya hay un Raíz abierto en ese puerto: otra ventana del mismo (y quedan conectadas en vivo).
  const r = await fetch(`http://127.0.0.1:${PUERTO}/`).then(r => r.text()).catch(() => "");
  if (r.includes("Raíz")) return abrirVentana(`http://127.0.0.1:${PUERTO}/`, () => process.exit(0));
  console.log(`El puerto ${PUERTO} lo usa otro programa. Prueba con otro: PUERTO=5181 npm run app`);
  process.exit(1);
});
srv.listen(PUERTO, "127.0.0.1", () => abrirVentana(`http://127.0.0.1:${PUERTO}/`, () => { srv.close(); process.exit(0); }));
