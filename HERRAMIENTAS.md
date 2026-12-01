# Herramientas de Raíz

Actualizado el 1 dic 2026. **Regla:** nada de terceros se instala sin auditarlo antes y fijarlo a una versión exacta,
sin actualizaciones automáticas.

| Herramienta | Para qué | Estado |
|---|---|---|
| Python 3.11+ (estándar: `zipfile`, `json`, `csv`, `re`, `html`, `base64`) | Núcleo y todos los adaptadores (Word, Excel, PowerPoint, Markdown, CSV, HTML) | ✅ sin librerías externas |
| Flet 1.0.4 + flet-desktop 1.0.4 y sus dependencias (`requirements.txt`) | La interfaz nativa (Flutter) | ✅ las mismas versiones exactas que ya usa la app «Claude Code PC»; se instalan solo ruedas compiladas (`--only-binary=:all:`) |
| pycrdt 0.14.13 (Yjs para Python) | Tiempo real entre ventanas | ✅ auditado e instalado el 1 dic 2026 (`docs/auditoria-pycrdt.md`), aprobado por Javier |
| Pandoc / LibreOffice | Más formatos (ODT, ODS, ODP…) | ⬜ opcional |

La versión web anterior usaba Yjs 13.6.33 (auditoría en `docs/auditoria-yjs.md`); se retiró al pasar a programa nativo.
