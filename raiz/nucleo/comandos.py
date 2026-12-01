"""Lenguaje de comandos de Raíz: cada línea de código se traduce a UNA operación del núcleo, la misma que haría el
ratón. Así el panel de código y las vistas nunca se contradicen.

  doc["t1"].texto = "Hola"            cambia el texto de un título, párrafo, tarjeta o columna
  doc["tb1"].celda(1, 2) = 25         cambia una celda (fila y columna desde 0; la fila 0 son los encabezados)
  doc["k1"].mover("Hecho")            mueve una tarjeta a la columna con ese título
  doc.insertar("parrafo", "Texto")    agrega un párrafo (o "titulo") al final del documento
  doc.insertar("tarjeta", "Texto", "Por hacer")   agrega una tarjeta en esa columna
  doc.borrar("p2")                    borra un nodo y todo lo que tenga dentro
  deshacer()                          deshace la última operación
"""
import json
import re

from .modelo import ErrorRaiz

CADENA = r'"((?:[^"\\]|\\.)*)"'
NUM = r"(-?\d+(?:\.\d+)?)"
leer = lambda s: json.loads(f'"{s}"')   # respeta \" y \n dentro de las comillas


def nuevo_id(m, prefijo):
    i = 1
    while any(n["id"] == f"{prefijo}{i}" for n in m.buscar()):
        i += 1
    return f"{prefijo}{i}"


def _columna(m, nombre):
    cols = m.buscar(tipo="columna")
    for c in cols:
        if c["props"].get("titulo") == nombre or c["id"] == nombre:
            return c
    raise ErrorRaiz(f"No hay columna «{nombre}». Columnas: {', '.join(c['props'].get('titulo', '') for c in cols)}")


def _texto(m, id_, t):
    n = m.nodo(leer(id_))
    if n["tipo"] not in ("titulo", "parrafo", "tarjeta", "columna"):
        raise ErrorRaiz(f"#{n['id']} es {n['tipo']}: no tiene texto")
    return {"op": "set", "id": n["id"], "prop": "titulo" if n["tipo"] == "columna" else "texto", "valor": leer(t)}


def _celda(m, id_, f, c, s, num):
    n = m.nodo(leer(id_))
    if n["tipo"] != "tabla":
        raise ErrorRaiz(f"#{n['id']} no es una tabla")
    filas = [list(r) for r in n["props"]["filas"]]
    f, c = int(f), int(c)
    if f >= len(filas) or c >= len(filas[f]):
        raise ErrorRaiz(f"La tabla #{n['id']} no tiene la celda ({f}, {c})")
    filas[f][c] = leer(s) if s is not None else (float(num) if "." in num else int(num))
    return {"op": "set", "id": n["id"], "prop": "filas", "valor": filas}


def _mover(m, id_, col):
    n = m.nodo(leer(id_))
    if n["tipo"] != "tarjeta":
        raise ErrorRaiz(f"#{n['id']} no es una tarjeta")
    return {"op": "mover", "id": n["id"], "padre": _columna(m, leer(col))["id"]}


def _insertar(m, tipo, texto, col):
    tipo = leer(tipo)
    if tipo == "tarjeta":
        if col is None:
            raise ErrorRaiz('Una tarjeta necesita su columna: doc.insertar("tarjeta", "Texto", "Por hacer")')
        return {"op": "insertar", "padre": _columna(m, leer(col))["id"], "nodo": {"id": nuevo_id(m, "k"), "tipo": tipo, "props": {"texto": leer(texto)}}}
    if tipo not in ("titulo", "parrafo"):
        raise ErrorRaiz(f'Tipo «{tipo}»: usa "titulo", "parrafo" o "tarjeta"')
    raiz = m.arbol()
    tablero = next((i for i, h in enumerate(raiz["hijos"]) if h["tipo"] == "tablero"), None)   # el texto va antes del tablero
    return {"op": "insertar", "padre": raiz["id"], "pos": tablero,
            "nodo": {"id": nuevo_id(m, "t" if tipo == "titulo" else "p"), "tipo": tipo, "props": {"texto": leer(texto)}}}


def _borrar(m, id_):
    n = m.nodo(leer(id_))
    if not n["padre"]:
        raise ErrorRaiz("No se puede borrar la raíz del documento")
    return {"op": "borrar", "id": n["id"]}


PATRONES = [
    (re.compile(rf'^doc\[{CADENA}\]\.texto\s*=\s*{CADENA}$'), _texto),
    (re.compile(rf'^doc\[{CADENA}\]\.celda\((\d+),\s*(\d+)\)\s*=\s*(?:{CADENA}|{NUM})$'), _celda),
    (re.compile(rf'^doc\[{CADENA}\]\.mover\({CADENA}\)$'), _mover),
    (re.compile(rf'^doc\.insertar\({CADENA},\s*{CADENA}(?:,\s*{CADENA})?\)$'), _insertar),
    (re.compile(rf'^doc\.borrar\({CADENA}\)$'), _borrar),
]


def traducir(m, linea):
    """Traduce una línea a su operación SIN aplicarla."""
    l = linea.strip().rstrip(";")
    for patron, f in PATRONES:
        r = patron.match(l)
        if r:
            return f(m, *r.groups())
    raise ErrorRaiz('No entendí la línea. Ejemplos: doc["t1"].texto = "Hola" · doc["k1"].mover("Hecho") · deshacer()')


def ejecutar(m, linea):
    """Ejecuta una línea; devuelve la operación aplicada, o None si fue deshacer()."""
    if re.fullmatch(r"deshacer\(\)\s*;?", linea.strip()):
        if not m.deshacer():
            raise ErrorRaiz("No hay nada que deshacer")
        return None
    return m.aplicar(traducir(m, linea), "código")
