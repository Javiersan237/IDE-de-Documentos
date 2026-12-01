# Adaptadores

Un archivo por formato con dos funciones: `importar(archivo) -> árbol` y `exportar(árbol) -> archivo`.
Lo que el adaptador no entienda va como **nodo opaco** (`tipo: "opaco"`, con el original en `props.origen`) y se vuelve a escribir igual.

Orden: markdown y html (fase 2), csv y xlsx (fase 4), docx y pdf (fase 5), pptx (fase 6).
