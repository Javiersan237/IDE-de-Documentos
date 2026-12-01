"""Ayudas compartidas por los adaptadores."""


def nivel(n):
    """Nivel de un título: 1, 2 o 3."""
    return min(3, max(1, int((n.get("props") or {}).get("nivel") or 1)))


def tableros_sin_tarjetas(raiz, columna_como):
    """Al abrir un .md o un .docx, «subtítulo + líneas» parece un tablero. Si no trae ni una tarjeta, no era tablero
    sino una sección normal: se vuelve un título de nivel 2, y sus «columnas» lo que diga columna_como."""
    nuevos = []
    for n in raiz["hijos"]:
        if n["tipo"] != "tablero" or any(c["hijos"] for c in n["hijos"]):
            nuevos.append(n)
            continue
        nuevos.append({"id": n["id"].replace("tablero", "st", 1), "tipo": "titulo", "props": {"texto": n["props"]["titulo"], "nivel": 2}, "hijos": []})
        nuevos.extend(columna_como(c) for c in n["hijos"])
    raiz["hijos"] = nuevos
    return raiz


def suma(fila):
    return sum(v for v in fila if isinstance(v, (int, float)) and not isinstance(v, bool))


def numero(v):
    """«12» -> 12, «7.5» -> 7.5; lo demás queda como texto."""
    if isinstance(v, str) and v.strip():
        try:
            f = float(v)
            return int(f) if f.is_integer() and "." not in v and "e" not in v.lower() else f
        except ValueError:
            pass
    return v


class Ids:
    """Genera IDs por prefijo: t1, t2, p1…"""
    def __init__(self):
        self.cuenta = {}

    def __call__(self, prefijo):
        self.cuenta[prefijo] = self.cuenta.get(prefijo, 0) + 1
        return f"{prefijo}{self.cuenta[prefijo]}"
