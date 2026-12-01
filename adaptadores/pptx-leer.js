// Abrir presentaciones de PowerPoint (.pptx) sin librerías, en el orden de las diapositivas:
// el título de cada diapositiva (marcador de título o, si no hay, el primer cuadro con texto) -> titulo,
// cada renglón de los demás cuadros -> parrafo, y las tablas -> tabla.
import { unzip } from "./unzip.js";
import { atributo, decodificar, relaciones, resolver } from "./xml.js";

const renglones = xml => (xml.match(/<a:p\b[^>]*>.*?<\/a:p>|<a:p\/>/gs) || [])
  .map(p => decodificar((p.match(/<a:t>[^<]*<\/a:t>/g) || []).map(t => t.slice(5, -6)).join("")).trim())
  .filter(Boolean);
const numero = v => (v !== "" && !isNaN(v) ? Number(v) : v);

export function leerDiapositiva(xml) {
  const formas = xml.match(/<p:sp\b.*?<\/p:sp>|<p:graphicFrame\b.*?<\/p:graphicFrame>/gs) || [];
  let titulo = null;
  const resto = [];
  for (const f of formas) {
    if (f.startsWith("<p:graphicFrame")) {
      const filas = (f.match(/<a:tr\b.*?<\/a:tr>/gs) || []).map(tr => (tr.match(/<a:tc\b.*?<\/a:tc>|<a:tc\/>/gs) || []).map(tc => renglones(tc).join("\n")));
      if (filas.length) resto.push({ tipo: "tabla", filas: filas.map((r, i) => (i ? r.map(numero) : r)) });
      continue;
    }
    const lineas = renglones(f);
    if (!lineas.length) continue;
    const ph = f.match(/<p:ph\b[^>]*>/)?.[0];
    if (!titulo && ph && /type="(title|ctrTitle)"/.test(ph)) titulo = lineas.join(" ");
    else resto.push({ tipo: "texto", lineas });
  }
  if (!titulo && resto[0]?.tipo === "texto") titulo = resto.shift().lineas.join(" ");
  return { titulo, resto };
}

export async function importar(bytes, nombre = "presentacion") {
  const p = await unzip(bytes, n => n.startsWith("ppt/"));
  const dec = b => (b ? new TextDecoder().decode(b) : "");
  const pres = dec(p.get("ppt/presentation.xml"));
  if (!pres) throw new Error("no es una presentación de PowerPoint (.pptx)");
  const rels = relaciones(dec(p.get("ppt/_rels/presentation.xml.rels")));
  const cuenta = {}, id = x => x + (cuenta[x] = (cuenta[x] || 0) + 1);
  const raiz = { id: "doc", tipo: "documento", props: { nombre }, hijos: [] };
  for (const s of pres.match(/<p:sldId\b[^>]*>/g) || []) {
    const destino = rels[atributo(s, "r:id")]?.destino;
    if (!destino) continue;
    const { titulo, resto } = leerDiapositiva(dec(p.get(resolver("ppt/presentation.xml", destino))));
    if (titulo) raiz.hijos.push({ id: id("t"), tipo: "titulo", props: { texto: titulo } });
    for (const r of resto) {
      if (r.tipo === "tabla") raiz.hijos.push({ id: id("tb"), tipo: "tabla", props: { titulo: titulo || "Tabla", filas: r.filas } });
      else for (const l of r.lineas) raiz.hijos.push({ id: id("p"), tipo: "parrafo", props: { texto: l } });
    }
  }
  if (!raiz.hijos.length) throw new Error("la presentación no tiene texto");
  return raiz;
}
