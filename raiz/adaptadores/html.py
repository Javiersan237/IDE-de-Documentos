"""Exportar a HTML (como archivo, para publicar o enviar). Cada nodo conserva su ID como id=""."""
from html import escape

from .comun import nivel
from .opaco import imagen


def cuerpo(arbol):
    partes = []
    for n in arbol["hijos"]:
        p, i = n.get("props") or {}, escape(n["id"])
        if n["tipo"] == "titulo":
            partes.append(f'<h{nivel(n)} id="{i}">{escape(p["texto"])}</h{nivel(n)}>')
        elif n["tipo"] == "parrafo":
            partes.append(f'<p id="{i}">{escape(p["texto"])}</p>')
        elif n["tipo"] == "tabla":
            cab, *filas = p["filas"]
            partes.append(f'<table id="{i}"><thead><tr>{"".join(f"<th>{escape(str(c))}</th>" for c in cab)}</tr></thead><tbody>'
                          + "".join("<tr>" + "".join(f"<td>{escape(str(v))}</td>" for v in f) + "</tr>" for f in filas) + "</tbody></table>")
        elif n["tipo"] == "tablero":
            cols = "".join(f'<div id="{escape(c["id"])}" class="columna"><h3>{escape(c["props"]["titulo"])}</h3><ul>'
                           + "".join(f'<li id="{escape(k["id"])}">{escape(k["props"]["texto"])}</li>' for k in c["hijos"]) + "</ul></div>" for c in n["hijos"])
            partes.append(f'<section id="{i}" class="tablero"><h2>{escape(p.get("titulo", "Tablero"))}</h2>{cols}</section>')
        elif n["tipo"] == "opaco":
            src = imagen(n)
            partes.append(f'<figure id="{i}"><img src="{src}" alt="" style="max-width:100%"></figure>' if src
                          else f'<!-- {escape(p.get("clase", "elemento"))} conservado de {escape(p.get("formato", ""))} -->')
    return "\n".join(partes)


def exportar(arbol):
    titulo = next((n["props"]["texto"] for n in arbol["hijos"] if n["tipo"] == "titulo"), (arbol.get("props") or {}).get("nombre", "Documento"))
    return f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{escape(titulo)}</title>
<style>body{{font:16px/1.55 system-ui,sans-serif;max-width:46em;margin:2em auto;padding:0 1em}}table{{border-collapse:collapse}}th,td{{border-bottom:1px solid #ccc;padding:.3em .6em;text-align:left}}.tablero{{display:flex;gap:1em;flex-wrap:wrap}}.columna{{flex:1;min-width:10em;background:#f3f5f7;padding:.5em}}</style>
</head><body>
{cuerpo(arbol)}
</body></html>
"""
