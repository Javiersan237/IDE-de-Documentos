"""Adaptador Markdown: árbol de Raíz <-> texto .md (ida y vuelta).
titulo -> «#», parrafo -> texto, tabla -> tabla GFM, tablero -> «## Título», columnas «###» y tareas «- [ ]» / «- [x]».
"""
import re

from .comun import Ids, nivel, numero, tableros_sin_tarjetas

HECHO = re.compile(r"^(hecho|terminado|listo|done)$", re.I)


def _celda(v):
    return str(v).replace("|", "\\|").replace("\n", " ")


def _es_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def exportar(arbol):
    partes = []
    for n in arbol["hijos"]:
        p = n.get("props") or {}
        if n["tipo"] == "titulo":
            partes.append(f"{'#' * nivel(n)} {p['texto']}")
        elif n["tipo"] == "parrafo":
            partes.append(p["texto"])
        elif n["tipo"] == "tabla":
            cab, *filas = p["filas"]
            num = [bool(filas) and all(_es_num(f[c]) for f in filas) for c in range(len(cab))]
            partes.append("\n".join([f"| {' | '.join(_celda(c) for c in cab)} |", "|" + "|".join("---:" if x else "---" for x in num) + "|",
                                     *(f"| {' | '.join(_celda(v) for v in f)} |" for f in filas)]))
        elif n["tipo"] == "tablero":
            b = [f"## {p.get('titulo', 'Tablero')}"]
            for c in n["hijos"]:
                b += ["", f"### {c['props']['titulo']}"]
                b += [f"- [{'x' if HECHO.match(c['props']['titulo']) else ' '}] {k['props']['texto']}" for k in c["hijos"]]
            partes.append("\n".join(b))
    return "\n\n".join(partes) + "\n"


def importar(md, nombre="documento"):
    id_ = Ids()
    raiz = {"id": "doc", "tipo": "documento", "props": {"nombre": nombre}, "hijos": []}
    lineas = md.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    tablero = columna = None
    parrafo = []

    def cerrar():
        if parrafo:
            raiz["hijos"].append({"id": id_("p"), "tipo": "parrafo", "props": {"texto": " ".join(parrafo)}, "hijos": []})
            parrafo.clear()

    i = 0
    while i < len(lineas):
        l = lineas[i].rstrip()
        if not l.strip():
            cerrar()
        elif m := re.match(r"^# (.+)", l):
            cerrar(); tablero = None
            raiz["hijos"].append({"id": id_("t"), "tipo": "titulo", "props": {"texto": m[1]}, "hijos": []})
        elif m := re.match(r"^## (.+)", l):
            cerrar()
            tablero = {"id": id_("tablero"), "tipo": "tablero", "props": {"titulo": m[1]}, "hijos": []}
            raiz["hijos"].append(tablero); columna = None
        elif (m := re.match(r"^### (.+)", l)) and tablero:
            columna = {"id": id_("c"), "tipo": "columna", "props": {"titulo": m[1]}, "hijos": []}
            tablero["hijos"].append(columna)
        elif m := re.match(r"^### (.+)", l):
            cerrar()
            raiz["hijos"].append({"id": id_("t"), "tipo": "titulo", "props": {"texto": m[1], "nivel": 3}, "hijos": []})
        elif (m := re.match(r"^- \[[ xX]\] (.+)", l)) and columna:
            columna["hijos"].append({"id": id_("k"), "tipo": "tarjeta", "props": {"texto": m[1]}, "hijos": []})
        elif l.startswith("|"):
            cerrar()
            bloque = []
            while i < len(lineas) and lineas[i].strip().startswith("|"):
                bloque.append(lineas[i].strip()); i += 1
            i -= 1
            celdas = lambda f: [c.strip().replace("\\|", "|") for c in re.split(r"(?<!\\)\|", f[1:-1])]
            filas = [celdas(f) for f in bloque if not re.fullmatch(r"\|[\s:|-]+\|", f)]
            filas = [f if r == 0 else [numero(v) for v in f] for r, f in enumerate(filas)]
            raiz["hijos"].append({"id": id_("tb"), "tipo": "tabla", "props": {"filas": filas}, "hijos": []})
        else:
            tablero = None
            parrafo.append(l.strip())
        i += 1
    cerrar()
    return tableros_sin_tarjetas(raiz, lambda c: {"id": c["id"], "tipo": "titulo", "props": {"texto": c["props"]["titulo"], "nivel": 3}, "hijos": []})
