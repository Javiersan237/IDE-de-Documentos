// Adaptador CSV: solo tablas (CSV no guarda títulos, párrafos ni tarjetas). Comillas según RFC 4180.
const campo = v => (/[",\n\r]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

export const exportarTabla = filas => filas.map(f => f.map(campo).join(",")).join("\r\n") + "\r\n";

// Todas las tablas del árbol: [{ id, csv }]
export const exportar = arbol => arbol.hijos.filter(n => n.tipo === "tabla").map(n => ({ id: n.id, csv: exportarTabla(n.props.filas) }));

export function importarTabla(texto) {
  const filas = [[]];
  let v = "", comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (comillas) {
      if (ch === '"' && texto[i + 1] === '"') { v += '"'; i++; }
      else if (ch === '"') comillas = false;
      else v += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === ",") { filas.at(-1).push(v); v = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && texto[i + 1] === "\n") i++;
      filas.at(-1).push(v); v = ""; filas.push([]);
    } else v += ch;
  }
  if (v || filas.at(-1).length) filas.at(-1).push(v);
  if (!filas.at(-1).length) filas.pop();
  return filas.map((f, r) => (r === 0 ? f : f.map(x => (x !== "" && !isNaN(x) ? Number(x) : x))));
}
