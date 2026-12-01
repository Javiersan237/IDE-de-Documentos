// Adaptador Markdown: árbol de Raíz <-> texto .md (ida y vuelta).
// titulo -> "# ", parrafo -> texto, tabla -> tabla GFM, tablero -> "## Título", columnas "### " y tareas "- [ ]" / "- [x]".
import { tablerosSinTarjetas, nivel } from "./comun.js";

const HECHO = /^(hecho|terminado|listo|done)$/i;

const celdaMd = v => String(v).replace(/\|/g, "\\|").replace(/\n/g, " ");

export function exportar(arbol) {
  const partes = [];
  for (const n of arbol.hijos) {
    if (n.tipo === "titulo") partes.push(`${"#".repeat(nivel(n))} ${n.props.texto}`);
    else if (n.tipo === "parrafo") partes.push(n.props.texto);
    else if (n.tipo === "tabla") {
      const [cab, ...filas] = n.props.filas;
      const num = cab.map((_, c) => filas.length > 0 && filas.every(f => typeof f[c] === "number"));
      partes.push([
        `| ${cab.map(celdaMd).join(" | ")} |`,
        `|${num.map(x => (x ? "---:" : "---")).join("|")}|`,
        ...filas.map(f => `| ${f.map(celdaMd).join(" | ")} |`),
      ].join("\n"));
    } else if (n.tipo === "tablero") {
      const bloque = [`## ${n.props.titulo || "Tablero"}`];
      for (const c of n.hijos) {
        bloque.push("", `### ${c.props.titulo}`);
        for (const k of c.hijos) bloque.push(`- [${HECHO.test(c.props.titulo) ? "x" : " "}] ${k.props.texto}`);
      }
      partes.push(bloque.join("\n"));
    }
  }
  return partes.join("\n\n") + "\n";
}

export function importar(md, nombre = "documento") {
  const cuenta = {};
  const id = p => p + (cuenta[p] = (cuenta[p] || 0) + 1);
  const raiz = { id: "doc", tipo: "documento", props: { nombre }, hijos: [] };
  const lineas = md.replace(/\r\n?/g, "\n").split("\n");
  let tablero = null, columna = null, parrafo = [];
  const cerrarParrafo = () => {
    if (parrafo.length) raiz.hijos.push({ id: id("p"), tipo: "parrafo", props: { texto: parrafo.join(" ") } });
    parrafo = [];
  };
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i].trimEnd();
    let m;
    if (!l.trim()) { cerrarParrafo(); continue; }
    if ((m = l.match(/^# (.+)/))) { cerrarParrafo(); tablero = null; raiz.hijos.push({ id: id("t"), tipo: "titulo", props: { texto: m[1] } }); }
    else if ((m = l.match(/^## (.+)/))) {
      cerrarParrafo();
      tablero = { id: id("tablero"), tipo: "tablero", props: { titulo: m[1] }, hijos: [] };
      raiz.hijos.push(tablero); columna = null;
    } else if ((m = l.match(/^### (.+)/)) && tablero) {
      columna = { id: id("c"), tipo: "columna", props: { titulo: m[1] }, hijos: [] };
      tablero.hijos.push(columna);
    } else if ((m = l.match(/^### (.+)/))) {
      cerrarParrafo(); raiz.hijos.push({ id: id("t"), tipo: "titulo", props: { texto: m[1], nivel: 3 } });
    } else if ((m = l.match(/^- \[[ xX]\] (.+)/)) && columna) {
      columna.hijos.push({ id: id("k"), tipo: "tarjeta", props: { texto: m[1] } });
    } else if (l.startsWith("|")) {
      cerrarParrafo();
      const bloque = [];
      while (i < lineas.length && lineas[i].trim().startsWith("|")) bloque.push(lineas[i++].trim());
      i--;
      const celdas = f => f.slice(1, -1).split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, "|"));
      const filas = bloque.filter(f => !/^\|[\s:|-]+\|$/.test(f)).map(celdas)
        .map((f, r) => (r === 0 ? f : f.map(v => (v !== "" && !isNaN(v) ? Number(v) : v))));
      raiz.hijos.push({ id: id("tb"), tipo: "tabla", props: { filas } });
    } else { tablero = null; parrafo.push(l.trim()); }
  }
  cerrarParrafo();
  return tablerosSinTarjetas(raiz, c => ({ id: c.id, tipo: "titulo", props: { texto: c.props.titulo, nivel: 3 } }));
}
