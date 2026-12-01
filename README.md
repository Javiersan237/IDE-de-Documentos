# IDE de Documentos · Raíz

Un IDE para escribir y editar cualquier documento (Word, PowerPoint, Excel, Kanban, Markdown, HTML…) desde un solo lugar, con el ratón o con código.

**Estado:** prototipo funcional (fases 1 y 2): vistas Documento, Hoja, Kanban y Diapositivas, panel de código, Markdown/HTML/CSV

Un solo IDE donde Word, PowerPoint, Excel y Kanban son **vistas** de un mismo árbol de nodos con ID.
Se edita con el ratón o con código; los dos hacen la misma operación y todas las vistas se actualizan en tiempo real.
Idea de un profesor de Javier (1 dic 2026).

- Propuesta completa (arquitectura, maqueta interactiva, formatos, herramientas, plan): `docs/propuesta.html`
  y en línea en https://claude.ai/artifact/DRhxHmameL3qmhkbMcu75e
- Herramientas y qué falta instalar: `HERRAMIENTAS.md`

## Estructura

| Carpeta | Qué va ahí | Fase |
|---|---|---|
| `nucleo/` | Árbol de nodos con ID, operaciones (`set`, `insertar`, `borrar`, `mover`), deshacer y avisos a las vistas | 1 ✅ empezado |
| `vistas/` | La interfaz: Documento, Hoja, Kanban, Diapositivas y panel de código (`app.js`, `estilos.css`) | 2 ✅ prototipo |
| `adaptadores/` | Un archivo por formato: Markdown (ida y vuelta), HTML, CSV, vista de código y Word (.docx, sin librerías) ✅; XLSX y PPTX después | 2–6 |
| `servidor/` | Conversión en Python (FastAPI + python-docx/pptx/openpyxl + Pandoc) | 5 |
| `docs/` | Propuesta y decisiones | — |

## Empezar

Solo necesita Node.js; no se instala nada más.

```bash
npm start         # abre el IDE en http://localhost:5173
npm test          # corre todas las pruebas (node --test)
```

En el IDE:
- **Con el ratón:** escribe en títulos, párrafos y celdas (Enter guarda, Esc cancela), arrastra tarjetas entre columnas, «+ Párrafo», «+ Tarjeta».
- **Con código:** escribe una línea en el panel derecho, p. ej. `doc["k1"].mover("Hecho")` o `doc["tb1"].celda(1, 2) = 25`.
- Las dos formas generan la **misma operación**: la ves abajo en «Operaciones», y se deshace igual (botón o Ctrl+Z).
- **Abrir** `.raiz`, `.md` o `.csv`; **Guardar** `.raiz`; **Exportar** a Word (.docx), Markdown, HTML, CSV o JSON. Lo último que editaste se guarda solo en el navegador.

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
