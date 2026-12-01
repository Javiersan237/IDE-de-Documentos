// Ayudas mínimas para leer XML de Office sin DOMParser (que Node no trae): texto con entidades y atributos.
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export const decodificar = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) =>
  (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));
export const atributo = (etiqueta, nombre) => {
  const m = etiqueta.match(new RegExp(`\\s${nombre}="([^"]*)"`));
  return m ? decodificar(m[1]) : undefined;
};
// Relaciones de una parte (rId -> destino), p. ej. de xl/_rels/workbook.xml.rels
export const relaciones = xml => Object.fromEntries((xml.match(/<Relationship\b[^>]*>/g) || []).map(r => [atributo(r, "Id"), { destino: atributo(r, "Target"), tipo: atributo(r, "Type") }]));
// Ruta de una parte relativa a la carpeta de otra: ("xl/workbook.xml", "worksheets/sheet1.xml") -> "xl/worksheets/sheet1.xml"
export function resolver(desde, destino) {
  if (destino.startsWith("/")) return destino.slice(1);
  const partes = desde.split("/").slice(0, -1);
  for (const p of destino.split("/")) p === ".." ? partes.pop() : p !== "." && partes.push(p);
  return partes.join("/");
}
