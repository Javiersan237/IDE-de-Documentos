# IDE de Documentos · Raíz

Un programa de escritorio para escribir y editar cualquier documento (Word, PowerPoint, Excel, Kanban, Markdown…)
desde un solo lugar, con el ratón o con código.

**Estado:** en proceso. Se está pasando a **Python + Flet** (programa nativo; sin páginas web por dentro).

Word, PowerPoint, Excel y Kanban son **vistas** de un mismo árbol de nodos con ID. Se edita con el ratón o con
código; los dos hacen la misma operación y todas las vistas se actualizan al instante. Idea de un profesor de Javier (1 dic 2026).

- Propuesta (arquitectura, formatos, plan): `docs/propuesta.html`
- Herramientas y qué falta: `HERRAMIENTAS.md`

## Estructura

| Carpeta | Qué va ahí |
|---|---|
| `raiz/nucleo/` | Árbol de nodos con ID, operaciones (`set`, `insertar`, `borrar`, `mover`), deshacer, avisos y el lenguaje de comandos |
| `raiz/adaptadores/` | Un archivo por formato: abrir y exportar |
| `raiz/app/` | La interfaz (Flet) |
| `pruebas/` | Pruebas (`python -m unittest`) |

## Pruebas

```bash
python -m unittest
```

## Lenguaje de comandos

```
doc["t1"].texto = "Hola"            cambia el texto de un título, párrafo o tarjeta
doc["tb1"].celda(1, 2) = 25         cambia una celda de una tabla
doc["k1"].mover("Hecho")            mueve una tarjeta a esa columna
doc.insertar("parrafo", "Texto")    agrega un párrafo (o "titulo"; o "tarjeta", "Texto", "Columna")
doc.borrar("p2")                    borra un nodo
deshacer()                          deshace la última operación
```

## Reglas

- Ninguna herramienta de terceros se instala sin auditarla y fijar su versión (ver `HERRAMIENTAS.md`).
