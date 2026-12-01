# IDE de Documentos · Raíz

Un IDE para escribir y editar cualquier documento (Word, PowerPoint, Excel, Kanban, Markdown, HTML…) desde un solo lugar, con el ratón o con código.

**Estado:** en proceso (fase 1: núcleo)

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
| `vistas/` | Documento, Diapositivas, Hoja, Kanban y Código | 2–6 |
| `adaptadores/` | Un archivo por formato: `importar` y `exportar` | 2–6 |
| `servidor/` | Conversión en Python (FastAPI + python-docx/pptx/openpyxl + Pandoc) | 5 |
| `docs/` | Propuesta y decisiones | — |

## Empezar

```bash
cd "Documents/Programacion/Raiz"
npm test          # corre las pruebas del núcleo (node --test), sin instalar nada
```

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
