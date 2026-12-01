// Abrir archivos de Word (.docx) sin librerías: lee word/document.xml y lo convierte al árbol de Raíz.
// Título 1/2/3 / Title -> titulo · párrafos -> parrafo · tablas -> tabla (números como números) ·
// Título 2 seguido de un párrafo en negritas y líneas «☐ …» / «☑ …» -> tablero (así exporta Raíz sus tableros).
// Imágenes, ecuaciones, índices y todo lo que Raíz aún no edita -> nodo opaco: se conserva tal cual (opaco.js).
import { unzip } from "./unzip.js";
import { tablerosSinTarjetas } from "./comun.js";
import { relaciones } from "./xml.js";
import { opacoDocx, tiposDeContenido } from "./opaco.js";

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const texto = xml => (xml.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>|<w:tab\/>|<w:br\/>/g) || [])
  .map(t => (t === "<w:tab/>" ? "\t" : t === "<w:br/>" ? "\n" : t.replace(/<[^>]+>/g, "")))
  .join("").replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));
const estilo = xml => xml.match(/<w:pStyle w:val="([^"]+)"/)?.[1] || "";
const esTitulo = (e, n) => new RegExp(`^(Heading|Ttulo|Titulo|Título)${n}$`, "i").test(e) || (n === 1 && /^(Title|Puesto)$/i.test(e));
const negrita = xml => /<w:b\/>|<w:b w:val="(1|true|on)"\/>/.test(xml.match(/<w:rPr>.*?<\/w:rPr>/s)?.[0] || "");
const RARO = /<w:drawing\b|<w:pict\b|<w:object\b|<m:oMath|<mc:AlternateContent\b|<w:fldSimple\b|<w:instrText\b/;   // párrafos que no son solo texto

// Elementos de primer nivel con esas etiquetas w:…, en orden, contando niveles: una tabla dentro de una celda
// (o un párrafo dentro de un cuadro de texto) queda dentro de su padre y no se confunde con los de afuera.
function elementos(xml, etiquetas) {
  const re = new RegExp(`<(/?)w:(${etiquetas})\\b[^>]*?(/?)>`, "g"), out = [];
  let nivel = 0, ini = 0, tipo = null, m;
  while ((m = re.exec(xml))) {
    const [, cierra, nombre, sola] = m;
    if (nivel === 0) {
      if (cierra) continue;
      if (sola) { out.push({ tipo: nombre, xml: m[0] }); continue; }
      tipo = nombre; ini = m.index; nivel = 1;
    } else if (nombre === tipo && !sola) {
      nivel += cierra ? -1 : 1;
      if (nivel === 0) out.push({ tipo, xml: xml.slice(ini, re.lastIndex) });
    }
  }
  return out;
}

// TODOS los hijos directos (cualquier etiqueta con prefijo), en orden: así nada del cuerpo se pierde.
function hijosDirectos(xml) {
  const re = /<(\/?)([\w.-]+:[\w.-]+)((?:\s+[^\s=>/]+\s*=\s*"[^"]*")*)\s*(\/?)>/g, out = [];
  let nivel = 0, ini = 0, m;
  while ((m = re.exec(xml))) {
    const [todo, cierra, nombre, , sola] = m;
    if (cierra) { if (--nivel === 0) out.push({ tipo: nombre, xml: xml.slice(ini, re.lastIndex) }); continue; }
    if (sola) { if (nivel === 0) out.push({ tipo: nombre, xml: todo }); continue; }
    if (nivel++ === 0) ini = m.index;
  }
  return out;
}

const interior = xml => xml.replace(/^<[^>]+>/, "").replace(/<\/[^>]+>$/, "");   // sin la etiqueta propia
const celdas = fila => elementos(interior(fila), "tc").map(c => elementos(interior(c.xml), "p|tbl").filter(b => b.tipo === "p").map(b => texto(b.xml)).join("\n").trim());

/** xml: word/document.xml. contexto (opcional): { rels, partes, tipoDe } para conservar imágenes y demás. */
export function desdeXml(xml, nombre = "documento", contexto = { rels: {}, partes: new Map(), tipoDe: () => undefined }) {
  const cuerpo = xml.match(/<w:body>(.*)<\/w:body>/s)?.[1] ?? "";
  const raizXml = xml.match(/<w:document\b[^>]*>/)?.[0] || "";
  const cuenta = {}, id = p => p + (cuenta[p] = (cuenta[p] || 0) + 1);
  const raiz = { id: "doc", tipo: "documento", props: { nombre }, hijos: [] };
  const opaco = b => { tablero = null; raiz.hijos.push(opacoDocx(id("o"), b.xml, { raizXml, ...contexto })); };
  let tablero = null, columna = null;
  for (const b of hijosDirectos(cuerpo)) {
    if (b.tipo === "w:sectPr") continue;   // tamaño de página: Raíz pone el suyo al exportar
    if (b.tipo === "w:tbl") {
      tablero = null;
      const filas = elementos(interior(b.xml), "tr").map(f => celdas(f.xml))
        .map((f, r) => (r === 0 ? f : f.map(v => (v !== "" && !isNaN(v) ? Number(v) : v))));
      if (filas.length) raiz.hijos.push({ id: id("tb"), tipo: "tabla", props: { filas } });
      continue;
    }
    if (b.tipo !== "w:p" || RARO.test(b.xml)) { opaco(b); continue; }
    const t = texto(b.xml).trim(), e = estilo(b.xml);
    if (!t) continue;
    if (esTitulo(e, 1)) { tablero = null; raiz.hijos.push({ id: id("t"), tipo: "titulo", props: { texto: t } }); }
    else if (esTitulo(e, 3)) { tablero = null; raiz.hijos.push({ id: id("t"), tipo: "titulo", props: { texto: t, nivel: 3 } }); }
    else if (esTitulo(e, 2)) {
      tablero = { id: id("tablero"), tipo: "tablero", props: { titulo: t }, hijos: [] };
      raiz.hijos.push(tablero); columna = null;
    } else if (tablero && /^[☐☑]\s*/.test(t) && columna) columna.hijos.push({ id: id("k"), tipo: "tarjeta", props: { texto: t.replace(/^[☐☑]\s*/, "") } });
    else if (tablero && negrita(b.xml)) tablero.hijos.push(columna = { id: id("c"), tipo: "columna", props: { titulo: t }, hijos: [] });
    else { tablero = null; raiz.hijos.push({ id: id("p"), tipo: "parrafo", props: { texto: t } }); }
  }
  return tablerosSinTarjetas(raiz, c => ({ id: c.id, tipo: "parrafo", props: { texto: c.props.titulo } }));
}

export async function importar(bytes, nombre) {
  const partes = await unzip(bytes, n => n.startsWith("word/") || n === "[Content_Types].xml");
  const dec = b => (b ? new TextDecoder().decode(b) : "");
  const doc = partes.get("word/document.xml");
  if (!doc) throw new Error("no es un documento de Word (.docx)");
  const rels = Object.fromEntries(Object.entries(relaciones(dec(partes.get("word/_rels/document.xml.rels")))).map(([k, r]) => [k, { ...r, externo: false }]));
  for (const m of dec(partes.get("word/_rels/document.xml.rels")).matchAll(/<Relationship\b[^>]*TargetMode="External"[^>]*>/g)) {
    const rid = m[0].match(/Id="([^"]+)"/)?.[1];
    if (rels[rid]) rels[rid].externo = true;
  }
  return desdeXml(dec(doc), nombre, { rels, partes, tipoDe: tiposDeContenido(dec(partes.get("[Content_Types].xml"))) });
}
