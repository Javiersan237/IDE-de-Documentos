"""El documento escrito como código: lo que muestra el panel «Código». Se lee como el documento y cada nodo lleva su #id."""
import json


def q(v):
    return str(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else json.dumps(v, ensure_ascii=False)


def exportar(arbol):
    lineas = [f'documento {q((arbol.get("props") or {}).get("nombre", "documento"))} {{']
    for n in arbol["hijos"]:
        p = n.get("props") or {}
        if n["tipo"] == "tabla":
            filas = p["filas"]
            lineas.append(f"  tabla #{n['id']} [")
            lineas += [f"    [{', '.join(q(v) for v in f)}]{',' if i < len(filas) - 1 else ''}" for i, f in enumerate(filas)]
            lineas.append("  ]")
        elif n["tipo"] == "tablero":
            lineas.append(f"  tablero #{n['id']} {q(p.get('titulo', 'Tablero'))} {{")
            for c in n["hijos"]:
                lineas.append(f"    columna #{c['id']} {q(c['props'].get('titulo', ''))} {{")
                lineas += [f"      tarjeta #{k['id']} {q(k['props'].get('texto', ''))}" for k in c["hijos"]]
                lineas.append("    }")
            lineas.append("  }")
        elif n["tipo"] == "opaco":
            lineas.append(f"  opaco #{n['id']} {q(p.get('clase', 'elemento'))} de {q(p.get('formato', ''))}")
        else:
            extra = f" nivel {p['nivel']}" if (p.get("nivel") or 1) > 1 else ""
            lineas.append(f"  {n['tipo']} #{n['id']} {q(p.get('texto', ''))}{extra}")
    return "\n".join(lineas + ["}"]) + "\n"
