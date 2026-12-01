# IDE de Documentos · Raíz

Un IDE para escribir y editar cualquier documento (Word, PowerPoint, Excel, Kanban, Markdown, HTML…) desde un solo lugar, con el ratón o con código.

**Estado:** prototipo funcional (fases 1 y 2): vistas Documento, Hoja, Kanban y Diapositivas, panel de código, Markdown/HTML/CSV

Un solo IDE donde Word, PowerPoint, Excel y Kanban son **vistas** de un mismo árbol de nodos con ID.
Se edita con el ratón o con código; los dos hacen la misma operación y todas las vistas se actualizan en tiempo real.
Idea de un profesor de Javier (1 dic 2026).

- Propuesta completa (arquitectura, maqueta interactiva, formatos, herramientas, plan): `docs/propuesta.html`
- Herramientas y qué falta instalar: `HERRAMIENTAS.md`

## Estructura

| Carpeta | Qué va ahí | Fase |
|---|---|---|
| `nucleo/` | Árbol de nodos con ID, operaciones (`set`, `insertar`, `borrar`, `mover`), deshacer y avisos a las vistas | 1 ✅ empezado |
| `vistas/` | La interfaz: Documento, Hoja, Kanban, Diapositivas y panel de código (`app.js`, `estilos.css`) | 2 ✅ prototipo |
| `adaptadores/` | Un archivo por formato: Markdown (ida y vuelta), HTML, CSV, vista de código, Word (.docx), Excel (.xlsx) y PowerPoint (.pptx) para abrir y exportar, sin librerías ✅ | 2–6 |
| `colaboracion/` | Tiempo real: `puente.js` (núcleo ↔ Yjs) y `pestanas.js` (BroadcastChannel entre ventanas) | 3 ✅ |
| `servidor/` | Conversión en Python (FastAPI + python-docx/pptx/openpyxl + Pandoc) | 5 |
| `docs/` | Propuesta y decisiones | — |

## Instalar en otra computadora (p. ej. tu laptop)

Necesita **Node.js** y **Edge o Chrome** (Windows ya trae Edge). La única librería es **Yjs** (tiempo real), auditada y fijada a versiones
exactas (`docs/auditoria-yjs.md`); el archivo `.npmrc` impide que corra cualquier script al instalar. Funciona sin internet.

1. **Instala Node.js** (versión 20 LTS o más nueva), solo de la página oficial: https://nodejs.org → botón **LTS** → siguiente, siguiente, instalar.
   Para comprobarlo, abre una terminal (en Windows: tecla Windows → «PowerShell») y escribe `node --version`. Debe salir algo como `v22.x.x`.
2. **Descarga el proyecto**, de una de estas dos formas:
   - **Con Git** (si lo tienes instalado):
     ```bash
     git clone https://github.com/Javiersan237/IDE-de-Documentos.git
     cd IDE-de-Documentos
     ```
   - **Sin Git:** en la página del repo, botón verde **Code → Download ZIP**, descomprímelo y abre una terminal dentro de la carpeta
     (en Windows: abre la carpeta, escribe `powershell` en la barra de la dirección y Enter).
3. **Instala Yjs** (una sola vez, ~1 MB, las versiones exactas del `package-lock.json`):
   ```bash
   npm ci
   ```
   Si te lo saltas, Raíz funciona igual pero sin tiempo real.
4. **Ábrelo como aplicación** (su propia ventana, sin barra de direcciones ni pestañas):
   ```bash
   npm run app
   ```
   Al cerrar la ventana, Raíz se apaga solo. Si la abres otra vez mientras sigue abierta, se abre otra ventana conectada en vivo.
5. **Ponlo en el menú Inicio** (Windows, una sola vez): clic derecho en `instalar-menu-inicio.ps1` → **Ejecutar con PowerShell**.
   Desde entonces lo abres como cualquier programa: tecla Windows → «Raíz» (sin consola). Ahí mismo puedes anclarlo a la barra de tareas.
   No crea nada en el Escritorio; para quitarlo, Win+R → `shell:programs` y borra «Raíz».
6. **Para actualizar** a la versión más nueva: `git pull` y otra vez `npm ci` dentro de la carpeta (o vuelve a descargar el ZIP).
   Tus documentos no se pierden: los guardas como `.raiz`, y el último que editaste queda guardado en la app.

Usa Edge o Chrome (Windows ya trae Edge). Si quieres usarlo en el navegador normal, `npm start` y entra a **http://localhost:5173**
(si el puerto está ocupado: en PowerShell `$env:PUERTO=5174; npm start`).

Para correr las pruebas: `npm test`.

## Cómo se usa

En el IDE:
- **Con el ratón:** escribe en títulos, párrafos y celdas (Enter guarda, Esc cancela), arrastra tarjetas entre columnas, «+ Párrafo», «+ Tarjeta».
- **Con código:** escribe una línea en el panel derecho, p. ej. `doc["k1"].mover("Hecho")` o `doc["tb1"].celda(1, 2) = 25`.
- Las dos formas generan la **misma operación**: la ves abajo en «Operaciones», y se deshace igual (botón o Ctrl+Z).
- **En vivo:** abre Raíz en dos pestañas o ventanas del mismo navegador y edita en cualquiera: la otra cambia al instante (Yjs).
  Arriba dice «En vivo · 2 ventanas». Para editar entre dos computadoras falta un proveedor de red (y-websocket o y-webrtc), que se audita aparte.
- **Lo que Raíz aún no edita** (imágenes, ecuaciones, índices de Word) se conserva tal cual como «nodo opaco» y regresa intacto al exportar a Word.
- **Abrir** `.raiz`, `.md`, `.csv`, **Word (`.docx`)**, **Excel (`.xlsx`)** o **PowerPoint (`.pptx`)**; **Guardar** `.raiz`; **Exportar** a Word (.docx), Excel (.xlsx), PowerPoint (.pptx), Markdown, HTML, CSV o JSON. Lo último que editaste se guarda solo en el navegador.

Ejemplo del núcleo:

```js
import { crearModelo } from "./nucleo/modelo.js";
const m = crearModelo({ id: "doc", tipo: "documento", hijos: [{ id: "t1", tipo: "titulo", props: { texto: "Hola" } }] });
m.alCambiar((op, origen) => console.log(origen, op));          // así se enteran las vistas
m.aplicar({ op: "set", id: "t1", prop: "texto", valor: "Adiós" }, "ratón");
m.deshacer();
console.log(JSON.stringify(m.arbol()));                         // lo que se guarda en .raiz
```

## Plan

1. Núcleo (2 sem) · 2. Documento + código, Markdown/HTML (3) · 3. Kanban + tiempo real = **MVP, semana 7** ·
4. Hoja + XLSX/CSV (3) · 5. Word y PDF (3) · 6. Diapositivas + PPTX (4) · 7. Extensiones (2)

## Reglas

- Ninguna herramienta de terceros se instala sin auditarla y fijar su versión (ver `HERRAMIENTAS.md`).
