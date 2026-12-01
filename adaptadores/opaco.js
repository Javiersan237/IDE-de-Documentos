// «Nodos opacos»: lo que Raíz todavía no sabe editar (imágenes, ecuaciones, índices, controles…) se guarda
// TAL CUAL — su XML, los prefijos de nombres que usa y los archivos a los que apunta (p. ej. word/media/image1.png) —
// y al exportar al mismo formato se vuelve a escribir igual. Así abrir y guardar no borra nada.
import { resolver } from "./xml.js";

export function aB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export const deB64 = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

// [Content_Types].xml -> función ruta -> tipo de contenido
export function tiposDeContenido(xml) {
  const porExt = {}, porRuta = {};
  for (const d of xml.match(/<Default\b[^>]*>/g) || []) porExt[d.match(/Extension="([^"]+)"/)[1].toLowerCase()] = d.match(/ContentType="([^"]+)"/)[1];
  for (const o of xml.match(/<Override\b[^>]*>/g) || []) porRuta[o.match(/PartName="([^"]+)"/)[1]] = o.match(/ContentType="([^"]+)"/)[1];
  return ruta => porRuta["/" + ruta] || porExt[ruta.split(".").pop().toLowerCase()];
}

// Qué es, para mostrarlo en las vistas
export function clase(xml) {
  if (/<w:drawing\b|<w:pict\b|<v:imagedata\b/.test(xml)) return "imagen";
  if (/<m:oMath/.test(xml)) return "ecuación";
  if (/<w:sdt\b/.test(xml)) return /docPartGallery w:val="Table of Contents"/.test(xml) ? "índice" : "control de contenido";
  if (/<w:object\b/.test(xml)) return "objeto incrustado";
  return xml.match(/^<([\w.-]+:[\w.-]+)/)?.[1] || "elemento";
}

/**
 * Crea un nodo opaco de Word. raizXml: la etiqueta <w:document …> original (de ahí salen los xmlns);
 * rels: { rId: { destino, tipo, externo } }; partes: Map(ruta -> bytes); tipoDe: ruta -> tipo de contenido.
 */
export function opacoDocx(id, xml, { raizXml, rels, partes, tipoDe }) {
  const prefijos = new Set([...xml.matchAll(/<\/?([\w.-]+):|\s([\w.-]+):[\w.-]+=/g)].map(m => m[1] || m[2]));
  const ns = {};
  for (const [, p, uri] of raizXml.matchAll(/\sxmlns:([\w.-]+)="([^"]*)"/g)) if (prefijos.has(p) && p !== "w") ns["xmlns:" + p] = uri;
  const refs = {};
  for (const [, rid] of xml.matchAll(/\sr:(?:id|embed|link|pict|dm|lo|qs|cs)="([^"]+)"/g)) {
    const r = rels[rid];
    if (!r || refs[rid]) continue;
    if (r.externo) { refs[rid] = { tipo: r.tipo, destino: r.destino, externo: true }; continue; }
    const ruta = resolver("word/document.xml", r.destino), bytes = partes.get(ruta);
    if (bytes) refs[rid] = { tipo: r.tipo, destino: r.destino, contenido: tipoDe(ruta), b64: aB64(bytes) };
  }
  return { id, tipo: "opaco", props: { formato: "docx", clase: clase(xml), xml, ns, partes: refs } };
}

// La primera imagen de un nodo opaco como data: URI (para mostrarla en el IDE y en HTML)
export function imagen(n) {
  const p = Object.values(n.props.partes || {}).find(p => p.b64 && /^image\/(png|jpe?g|gif|bmp|svg\+xml|webp)$/.test(p.contenido || ""));
  return p ? `data:${p.contenido};base64,${p.b64}` : null;
}
