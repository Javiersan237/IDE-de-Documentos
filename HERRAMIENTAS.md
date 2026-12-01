# Herramientas de Raíz

Revisado el 1 dic 2026 en la PC de Javier. Todo es gratis y de código abierto.
**Regla:** nada de terceros se instala sin auditarlo antes y fijarlo a una versión exacta, sin actualizaciones automáticas.

| Herramienta | Para qué | En la PC | Fase |
|---|---|---|---|
| Node.js 26 + npm 11 | Correr el núcleo, las pruebas y la interfaz | ✅ instalado | 1 |
| Python 3.12 | Servidor de conversión | ✅ instalado | 5 |
| python-docx, python-pptx, openpyxl | Leer y escribir DOCX, PPTX y XLSX | ✅ instalados | 5 |
| Git | Control de versiones | ✅ instalado | 1 |
| VS Code | Editor | ✅ instalado | 1 |
| TipTap (ProseMirror) | Vista Documento | ⬜ auditar e instalar | 2 |
| Monaco | Panel de código | ⬜ auditar e instalar | 2 |
| Vite + Svelte o React | Interfaz web | ⬜ auditar e instalar (decidir cuál) | 2 |
| remark (unified) | Markdown | ⬜ auditar e instalar | 2 |
| Yjs 13.6.33 (+ lib0 0.2.119, isomorphic.js 0.2.5) | Tiempo real y colaboración | ✅ **instalado 1 dic 2026** tras auditarlo (`docs/auditoria-yjs.md`); aprobado por Javier; `.npmrc` con `ignore-scripts` | 3 |
| SortableJS | Arrastrar tarjetas | ⬜ auditar e instalar | 3 |
| Univer o HyperFormula | Fórmulas de la hoja (Univer: Apache 2.0; HyperFormula: GPL) | ⬜ decidir y auditar | 4 |
| SheetJS o ExcelJS | XLSX en el navegador | ⬜ auditar | 4 |
| FastAPI + uvicorn | Servidor de conversión | ⬜ auditar e instalar | 5 |
| Pandoc | Conversión general de documentos | ⬜ auditar e instalar | 5 |
| Playwright (Chromium) | Exportar a PDF | ⬜ auditar e instalar | 5 |
| LibreOffice | ODT, ODS y ODP | ⬜ opcional | 7 |
| Konva | Lienzo de diapositivas | ⬜ auditar e instalar | 6 |
| Rust + Tauri 2 | App de escritorio | ⬜ auditar e instalar (pesa ~2–3 GB) | final |

Cuando se audita algo: anotar aquí la versión fijada y la fecha, y también en `Documents\Claude\inventario.md`.
