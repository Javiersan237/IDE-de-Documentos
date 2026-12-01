// Adaptador Word (.docx) sin librerías: el árbol se escribe como WordprocessingML y se empaqueta con zip.js.
// titulo -> Título 1, parrafo -> Normal, tabla -> tabla con bordes (encabezado en negritas, números a la derecha),
// tablero -> Título 2 + una lista de casillas por columna.
import { zip } from "./zip.js";
import { nivel } from "./comun.js";
import { resolver } from "./xml.js";
import { deB64 } from "./opaco.js";

const x = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const run = (t, negrita) => `<w:r>${negrita ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
const p = (t, { estilo, negrita, derecha } = {}) =>
  `<w:p>${estilo || derecha ? `<w:pPr>${estilo ? `<w:pStyle w:val="${estilo}"/>` : ""}${derecha ? '<w:jc w:val="right"/>' : ""}</w:pPr>` : ""}${run(t, negrita)}</w:p>`;

function tabla(filas) {
  const cols = filas[0].length, ancho = Math.floor(9000 / cols);
  const borde = l => `<w:${l} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(borde).join("")}</w:tblBorders></w:tblPr>` +
    `<w:tblGrid>${`<w:gridCol w:w="${ancho}"/>`.repeat(cols)}</w:tblGrid>` +
    filas.map((f, i) => `<w:tr>${f.map(v => `<w:tc><w:tcPr><w:tcW w:w="${ancho}" w:type="dxa"/></w:tcPr>${
      p(v, { negrita: i === 0, derecha: i > 0 && typeof v === "number" })}</w:tc>`).join("")}</w:tr>`).join("") + "</w:tbl>" + p("");
}

export function documentXml(arbol) {
  const cuerpo = arbol.hijos.map(n => {
    if (n.tipo === "titulo") return p(n.props.texto, { estilo: "Heading" + nivel(n) });
    if (n.tipo === "parrafo") return p(n.props.texto);
    if (n.tipo === "tabla") return tabla(n.props.filas);
    if (n.tipo === "tablero") {
      return p(n.props.titulo || "Tablero", { estilo: "Heading2" }) + n.hijos.map(c =>
        p(c.props.titulo, { negrita: true }) + c.hijos.map(k => p(`${/^hecho$/i.test(c.props.titulo) ? "☑" : "☐"} ${k.props.texto}`)).join("")).join("");
    }
    if (n.tipo === "opaco" && n.props.formato === "docx") return n.props.xml;   // tal cual llegó (imagen, ecuación…)
    return "";
  }).join("");
  const ns = Object.entries(Object.assign({}, ...opacos(arbol).map(o => o.props.ns || {}))).map(([k, v]) => ` ${k}="${x(v)}"`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}${ns}><w:body>${cuerpo}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
}

const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}>
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="es-MX"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="160" w:after="60"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>
</w:styles>`;

const opacos = arbol => arbol.hijos.filter(n => n.tipo === "opaco" && n.props.formato === "docx");

export function exportar(arbol) {
  // Archivos a los que apuntan los nodos opacos (imágenes…): mismas rutas y mismos rId que en el original.
  const refs = new Map();
  for (const o of opacos(arbol)) for (const [rid, r] of Object.entries(o.props.partes || {})) refs.set(rid, r);
  const internas = [...refs.values()].filter(r => !r.externo && r.b64).map(r => ({ ...r, ruta: resolver("word/document.xml", r.destino) }));
  const unicas = [...new Map(internas.map(r => [r.ruta, r])).values()];
  return zip([
    { nombre: "[Content_Types].xml", datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      unicas.filter(r => r.contenido).map(r => `<Override PartName="/${x(r.ruta)}" ContentType="${x(r.contenido)}"/>`).join("") + "</Types>" },
    { nombre: "_rels/.rels", datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
    { nombre: "word/_rels/document.xml.rels", datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdRaizEstilos" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      [...refs].map(([rid, r]) => `<Relationship Id="${x(rid)}" Type="${x(r.tipo)}" Target="${x(r.destino)}"${r.externo ? ' TargetMode="External"' : ""}/>`).join("") + "</Relationships>" },
    { nombre: "word/document.xml", datos: documentXml(arbol) },
    { nombre: "word/styles.xml", datos: ESTILOS },
    ...unicas.map(r => ({ nombre: r.ruta, datos: deB64(r.b64) })),
  ]);
}

export const TIPO = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
