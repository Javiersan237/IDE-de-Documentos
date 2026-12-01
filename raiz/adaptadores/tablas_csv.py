"""Adaptador CSV: solo tablas (CSV no guarda títulos, párrafos ni tarjetas). Usa el módulo csv de Python."""
import csv
import io

from .comun import numero


def exportar_tabla(filas):
    s = io.StringIO()
    csv.writer(s, lineterminator="\r\n").writerows(filas)
    return s.getvalue()


def exportar(arbol):
    """Todas las tablas del árbol: [(id, texto_csv)]"""
    return [(n["id"], exportar_tabla(n["props"]["filas"])) for n in arbol["hijos"] if n["tipo"] == "tabla"]


def importar_tabla(texto):
    filas = [f for f in csv.reader(io.StringIO(texto.lstrip("﻿"), newline=""))]
    return [f if r == 0 else [numero(v) for v in f] for r, f in enumerate(filas)]
