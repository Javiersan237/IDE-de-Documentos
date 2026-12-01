// El documento escrito como código: lo que muestra el panel «Código» del IDE.
// Es el primer paso hacia un lenguaje propio: se lee como el documento y cada nodo lleva su #id.
const q = v => (typeof v === "number" ? String(v) : JSON.stringify(v));

export function exportar(arbol) {
  const lineas = [`documento ${q(arbol.props?.nombre || "documento")} {`];
  for (const n of arbol.hijos) {
    if (n.tipo === "tabla") {
      lineas.push(`  tabla #${n.id} [`, ...n.props.filas.map((f, i, a) => `    [${f.map(q).join(", ")}]${i < a.length - 1 ? "," : ""}`), "  ]");
    } else if (n.tipo === "tablero") {
      lineas.push(`  tablero #${n.id} ${q(n.props.titulo || "Tablero")} {`);
      for (const c of n.hijos) {
        lineas.push(`    columna #${c.id} ${q(c.props.titulo)} {`, ...c.hijos.map(k => `      tarjeta #${k.id} ${q(k.props.texto)}`), "    }");
      }
      lineas.push("  }");
    } else if (n.tipo === "opaco") lineas.push(`  opaco #${n.id} ${q(n.props.clase || "elemento")} de ${q(n.props.formato)}`);
    else lineas.push(`  ${n.tipo} #${n.id} ${q(n.props.texto ?? "")}${n.props.nivel > 1 ? ` nivel ${n.props.nivel}` : ""}`);
  }
  return [...lineas, "}"].join("\n") + "\n";
}
