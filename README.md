# IDE de Documentos · Raíz

Un **programa de escritorio** para escribir y editar cualquier documento (Word, PowerPoint, Excel, Kanban, Markdown…)
desde un solo lugar, con el ratón o con código. Hecho en **Python + Flet**: ventana nativa (Flutter), sin páginas web por dentro.

**Estado:** prototipo funcional, con tiempo real entre ventanas. Idea de un profesor de Javier (1 dic 2026).

Word, PowerPoint, Excel y Kanban son **vistas** de un mismo árbol de nodos con ID. Se edita con el ratón o con código;
los dos hacen la misma operación, todas las vistas se actualizan al instante y todo se puede deshacer.

## Instalar en tu computadora (Windows)

1. **Python 3.11 o más nuevo**, solo de la página oficial: https://www.python.org/downloads/ (al instalar marca «Add python.exe to PATH»).
2. **Descarga el proyecto:** `git clone https://github.com/Javiersan237/IDE-de-Documentos.git`, o en GitHub **Code → Download ZIP** y descomprímelo.
3. En la carpeta del proyecto: clic derecho en **`instalar.ps1` → Ejecutar con PowerShell**. Eso:
   - crea su entorno `.venv` con **Flet 1.0.4** y **pycrdt 0.14.13** (tiempo real) en versiones exactas (`requirements.txt`), solo paquetes ya compilados (no corre código al instalar);
   - pone **«Raíz»** en el menú Inicio, con su ícono (no crea nada en el Escritorio).
4. Ábrelo como cualquier programa: tecla Windows → **Raíz**. También con doble clic en `Raiz.pyw`.

La primera vez tarda un poco: Flet baja su ventana nativa una sola vez. Para actualizar: `git pull` y otra vez `instalar.ps1`.

## Cómo se usa

- **Vistas:** Documento, Hoja (con totales), Kanban y Diapositivas, del mismo documento.
- **Con el ratón:** escribe en títulos, párrafos y celdas (Enter o clic fuera guarda); arrastra tarjetas entre columnas o usa ◀ ▶; «+ Título», «+ Párrafo», «+ Tarjeta».
- **Con código:** escribe una línea en el panel derecho y Enter (abajo hay ejemplos para tocar):
  ```
  doc["t1"].texto = "Hola"            cambia el texto de un título, párrafo o tarjeta
  doc["tb1"].celda(1, 2) = 25         cambia una celda (fila y columna desde 0)
  doc["k1"].mover("Hecho")            mueve una tarjeta a esa columna
  doc.insertar("parrafo", "Texto")    agrega un párrafo (o "titulo"; o "tarjeta", "Texto", "Columna")
  doc.borrar("p2")                    borra un nodo
  deshacer()                          deshace la última operación
  ```
- Abajo, **Operaciones** muestra cada cambio y de dónde vino (ratón, código, deshacer o remoto).
- **En vivo:** abre Raíz dos o más veces y edita en cualquier ventana: las demás cambian al instante (pycrdt, el Yjs de Python).
  Arriba dice «● En vivo · N ventanas». Si cierras la primera, otra toma su lugar. Por ahora es solo entre ventanas de la misma computadora.
- **Abrir:** `.raiz`, Word (`.docx`), Excel (`.xlsx`), PowerPoint (`.pptx`), Markdown (`.md`) o CSV.
- **Exportar:** Word, Excel (con fórmulas =SUMA reales), PowerPoint (con gráficas), Markdown, HTML o CSV.
- **Lo que Raíz aún no edita** (imágenes, ecuaciones, índices de Word) se conserva tal cual y regresa intacto al exportar a Word.
- Lo último que editaste se guarda solo (`%LOCALAPPDATA%\Raiz\ultimo.raiz`). «Nuevo» deja el anterior en `respaldo.raiz`.

## Estructura

| Carpeta | Qué va ahí |
|---|---|
| `raiz/nucleo/` | Árbol de nodos con ID, operaciones (`set`, `insertar`, `borrar`, `mover`), deshacer, avisos y el lenguaje de comandos |
| `raiz/adaptadores/` | Un archivo por formato (abrir y exportar), sin librerías: Word, Excel y PowerPoint se arman con `zipfile` de Python |
| `raiz/app/` | La interfaz en Flet (`ventana.py`) y el ícono |
| `raiz/colaboracion/` | Tiempo real: `puente.py` (núcleo ↔ pycrdt) y `red.py` (sockets locales entre ventanas) |
| `pruebas/` | 34 pruebas: `python -m unittest` (incluye tres ventanas reales por sockets) |
| `docs/` | Propuesta y auditorías |

## Pendiente

- **Dos computadoras en vivo:** abrir el transporte a la red local o Tailscale, con contraseña.
- Abrir imágenes y ecuaciones de PowerPoint y Excel como nodos opacos (hoy solo en Word).

## Reglas

- Ninguna herramienta de terceros se instala sin auditarla y fijar su versión (ver `HERRAMIENTAS.md`).
