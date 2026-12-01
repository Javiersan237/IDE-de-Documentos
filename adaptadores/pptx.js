// Adaptador PowerPoint (.pptx) sin librerías. Cada título abre una diapositiva con los párrafos que le siguen;
// cada tabla y el tablero tienen su propia diapositiva con una gráfica de barras (dibujada con formas nativas).
// diapositivas() también la usa la vista «Diapositivas» del IDE: lo que ves es lo que se exporta.
import { zip } from "./zip.js";

const suma = f => f.reduce((a, v) => a + (typeof v === "number" ? v : 0), 0);

export function diapositivas(arbol) {
  const lista = [];
  let cur = null;
  for (const h of arbol.hijos) {
    if (h.tipo === "titulo") lista.push(cur = { id: h.id, titulo: h.props.texto, textos: [], barras: [] });
    else if (h.tipo === "tabla") {
      lista.push({ id: h.id, titulo: h.props.titulo || "Tabla", textos: [], barras: h.props.filas.slice(1).map(f => ({ etiqueta: String(f[0]), valor: suma(f) })) });
      cur = null;
    } else if (h.tipo === "tablero") {
      lista.push({ id: h.id, titulo: h.props.titulo || "Tablero", textos: [], barras: h.hijos.map(c => ({ etiqueta: c.props.titulo, valor: c.hijos.length })) });
      cur = null;
    } else if (h.tipo === "parrafo") {
      if (!cur) lista.push(cur = { id: h.id, titulo: "", textos: [], barras: [] });
      cur.textos.push(h.props.texto);
    }
  }
  return lista;
}

// ---------------------------------------------------------------- XML
const x = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
const rels = lista => `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${lista.map(([id, tipo, destino]) => `<Relationship Id="${id}" Type="${REL}${tipo}" Target="${destino}"/>`).join("")}</Relationships>`;
const ARBOL_VACIO = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
const W = 12192000, H = 6858000, M = 609600;   // 16:9, margen de 0.5 pulgadas (EMU)

let sig = 2;
const caja = (x0, y0, cx, cy, parrafos, { relleno, alinear } = {}) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${sig++}" name="Forma ${sig}"/><p:cNvSpPr${relleno ? "" : ' txBox="1"'}/><p:nvPr/></p:nvSpPr>` +
  `<p:spPr><a:xfrm><a:off x="${Math.round(x0)}" y="${Math.round(y0)}"/><a:ext cx="${Math.max(1, Math.round(cx))}" cy="${Math.round(cy)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${
    relleno ? `<a:solidFill><a:srgbClr val="${relleno}"/></a:solidFill><a:ln><a:noFill/></a:ln>` : "<a:noFill/>"}</p:spPr>` +
  `<p:txBody><a:bodyPr wrap="square" anchor="ctr" lIns="0" rIns="0"/><a:lstStyle/>${
    (parrafos.length ? parrafos : [{ t: "" }]).map(({ t, sz = 2000, b, color = "121212" }) =>
      `<a:p>${alinear ? `<a:pPr algn="${alinear}"/>` : ""}<a:r><a:rPr lang="es-MX" sz="${sz}"${b ? ' b="1"' : ""}><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:rPr><a:t>${x(t)}</a:t></a:r></a:p>`).join("")}</p:txBody></p:sp>`;

function slideXml(d) {
  sig = 2;
  let formas = caja(M, 457200, W - 2 * M, 1143000, [{ t: d.titulo, sz: 3600, b: true }]);
  if (d.textos.length) formas += caja(M, 1828800, W - 2 * M, 4114800, d.textos.map(t => ({ t, sz: 2400, color: "55606A" })));
  if (d.barras.length) {
    const max = Math.max(1, ...d.barras.map(b => b.valor)), alto = Math.min(685800, 4114800 / d.barras.length);
    const x0 = M + 2895600, largo = W - x0 - M - 1066800;
    d.barras.forEach((b, i) => {
      const y = 1828800 + i * alto;
      formas += caja(M, y, 2743200, alto, [{ t: b.etiqueta, sz: 1800 }]);
      formas += caja(x0, y + alto * 0.2, (b.valor / max) * largo, alto * 0.6, [], { relleno: "2E6F8E" });
      formas += caja(x0 + (b.valor / max) * largo + 76200, y, 990600, alto, [{ t: String(b.valor), sz: 1800, b: true }]);
    });
  }
  return `${XML}<p:sld ${NS}><p:cSld><p:spTree>${ARBOL_VACIO}${formas}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
}

const TEMA = `${XML}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Raíz"><a:themeElements>
<a:clrScheme name="Raíz"><a:dk1><a:srgbClr val="121212"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1A2830"/></a:dk2><a:lt2><a:srgbClr val="E3ECF0"/></a:lt2>${
  ["2E6F8E", "E3120B", "55606A", "9FB0BA", "1A2830", "CFD8DD"].map((c, i) => `<a:accent${i + 1}><a:srgbClr val="${c}"/></a:accent${i + 1}>`).join("")
}<a:hlink><a:srgbClr val="2E6F8E"/></a:hlink><a:folHlink><a:srgbClr val="55606A"/></a:folHlink></a:clrScheme>
<a:fontScheme name="Raíz"><a:majorFont><a:latin typeface="Georgia"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>
<a:fmtScheme name="Raíz"><a:fillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${
  '<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>'.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${
  "<a:effectStyle><a:effectLst/></a:effectStyle>".repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${'<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3)}</a:bgFillStyleLst></a:fmtScheme>
</a:themeElements></a:theme>`;

export function exportar(arbol) {
  const ds = diapositivas(arbol);
  if (!ds.length) ds.push({ id: "vacia", titulo: arbol.props?.nombre || "Documento", textos: [], barras: [] });
  const CT = "application/vnd.openxmlformats-officedocument.presentationml.";
  return zip([
    { nombre: "[Content_Types].xml", datos: `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/ppt/presentation.xml" ContentType="${CT}presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${CT}slideMaster+xml"/>` +
      `<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${CT}slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>` +
      ds.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="${CT}slide+xml"/>`).join("") + "</Types>" },
    { nombre: "_rels/.rels", datos: rels([["rId1", "officeDocument", "ppt/presentation.xml"]]) },
    { nombre: "ppt/presentation.xml", datos: `${XML}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${
      ds.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join("")}</p:sldIdLst><p:sldSz cx="${W}" cy="${H}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>` },
    { nombre: "ppt/_rels/presentation.xml.rels", datos: rels([["rId1", "slideMaster", "slideMasters/slideMaster1.xml"], ["rId2", "theme", "theme/theme1.xml"],
      ...ds.map((_, i) => [`rId${i + 3}`, "slide", `slides/slide${i + 1}.xml`])]) },
    { nombre: "ppt/slideMasters/slideMaster1.xml", datos: `${XML}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${ARBOL_VACIO}</p:spTree></p:cSld>` +
      '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
      '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>' },
    { nombre: "ppt/slideMasters/_rels/slideMaster1.xml.rels", datos: rels([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"], ["rId2", "theme", "../theme/theme1.xml"]]) },
    { nombre: "ppt/slideLayouts/slideLayout1.xml", datos: `${XML}<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="En blanco"><p:spTree>${ARBOL_VACIO}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>` },
    { nombre: "ppt/slideLayouts/_rels/slideLayout1.xml.rels", datos: rels([["rId1", "slideMaster", "../slideMasters/slideMaster1.xml"]]) },
    { nombre: "ppt/theme/theme1.xml", datos: TEMA },
    ...ds.flatMap((d, i) => [
      { nombre: `ppt/slides/slide${i + 1}.xml`, datos: slideXml(d) },
      { nombre: `ppt/slides/_rels/slide${i + 1}.xml.rels`, datos: rels([["rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"]]) },
    ]),
  ]);
}

export const TIPO = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
