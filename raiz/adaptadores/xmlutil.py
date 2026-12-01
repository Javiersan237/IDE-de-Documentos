"""Ayudas mínimas para leer el XML de Office con expresiones regulares (rápido y sin dependencias)."""
import html
import posixpath
import re


def decodificar(s):
    return html.unescape(s)


def atributo(etiqueta, nombre):
    m = re.search(rf'\s{re.escape(nombre)}="([^"]*)"', etiqueta)
    return decodificar(m[1]) if m else None


def relaciones(xml):
    """{rId: {destino, tipo, externo}} de un archivo .rels"""
    out = {}
    for r in re.findall(r"<Relationship\b[^>]*>", xml or ""):
        out[atributo(r, "Id")] = {"destino": atributo(r, "Target"), "tipo": atributo(r, "Type"), "externo": atributo(r, "TargetMode") == "External"}
    return out


def resolver(desde, destino):
    """Ruta de una parte relativa a la carpeta de otra: ("xl/workbook.xml", "worksheets/sheet1.xml") -> "xl/worksheets/sheet1.xml" """
    if destino.startswith("/"):
        return destino[1:]
    return posixpath.normpath(posixpath.join(posixpath.dirname(desde), destino))


def elementos(xml, etiquetas, prefijo="w"):
    """Elementos de primer nivel con esas etiquetas (p. ej. "p|tbl"), en orden, contando niveles: una tabla dentro de
    una celda queda dentro de su padre y no se confunde con las de afuera."""
    re_ = re.compile(rf"<(/?){prefijo}:({etiquetas})\b[^>]*?(/?)>")
    out, nivel, ini, tipo = [], 0, 0, None
    for m in re_.finditer(xml):
        cierra, nombre, sola = m.groups()
        if nivel == 0:
            if cierra:
                continue
            if sola:
                out.append((nombre, m[0]))
                continue
            tipo, ini, nivel = nombre, m.start(), 1
        elif nombre == tipo and not sola:
            nivel += -1 if cierra else 1
            if nivel == 0:
                out.append((tipo, xml[ini:m.end()]))
    return out


def hijos_directos(xml):
    """TODOS los hijos directos (cualquier etiqueta con prefijo), en orden: así nada se pierde."""
    re_ = re.compile(r'<(/?)([\w.-]+:[\w.-]+)((?:\s+[^\s=>/]+\s*=\s*"[^"]*")*)\s*(/?)>')
    out, nivel, ini = [], 0, 0
    for m in re_.finditer(xml):
        cierra, nombre, _, sola = m.groups()
        if cierra:
            nivel -= 1
            if nivel == 0:
                out.append((nombre, xml[ini:m.end()]))
        elif sola:
            if nivel == 0:
                out.append((nombre, m[0]))
        else:
            if nivel == 0:
                ini = m.start()
            nivel += 1
    return out


def interior(xml):
    """Sin la etiqueta propia de apertura y cierre."""
    return re.sub(r"</[^>]+>$", "", re.sub(r"^<[^>]+>", "", xml, count=1), count=1)
