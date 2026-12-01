// Adaptador Excel (.xlsx) sin librerías: una hoja por tabla (encabezado en negritas y una columna Total con
// fórmulas =SUMA reales que Excel calcula al abrir) y una hoja «Tablero» con una columna por columna del tablero.
import { zip } from "./zip.js";

const x = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const letra = i => (i >= 26 ? letra(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

function celda(ref, v, estilo = 0) {
  if (v === "" || v == null) return "";
  const s = estilo ? ` s="${estilo}"` : "";
  return typeof v === "number" ? `<c r="${ref}"${s}><v>${v}</v></c>` : `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
}

function hoja(filas, total) {
  const cols = Math.max(...filas.map(f => f.length));
  const nums = [...Array(cols).keys()].filter(j => filas.slice(1).some(f => typeof f[j] === "number"));
  const conTotal = total && nums.length > 0;
  const filasXml = filas.map((f, i) => {
    const r = i + 1;
    let c = f.map((v, j) => celda(letra(j) + r, v, i === 0 ? 1 : 0)).join("");
    if (conTotal) c += i === 0 ? celda(letra(cols) + r, "Total", 1)
      : `<c r="${letra(cols)}${r}"><f>SUM(${letra(nums[0])}${r}:${letra(nums.at(-1))}${r})</f></c>`;
    return `<row r="${r}">${c}</row>`;
  }).join("");
  const ancho = `<cols><col min="1" max="${cols + 1}" width="18" customWidth="1"/></cols>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet ${NS}>${ancho}<sheetData>${filasXml}</sheetData></worksheet>`;
}

// Nombres de hoja: máximo 31 caracteres, sin []:*?/\ y sin repetirse.
function nombres(lista) {
  const usados = new Set();
  return lista.map(n => {
    let base = String(n).replace(/[[\]:*?/\\]/g, " ").trim().slice(0, 31) || "Hoja", nombre = base;
    for (let k = 2; usados.has(nombre.toLowerCase()); k++) nombre = base.slice(0, 28) + " " + k;
    usados.add(nombre.toLowerCase());
    return nombre;
  });
}

export function hojas(arbol) {
  const lista = arbol.hijos.filter(n => n.tipo === "tabla").map(t => ({ nombre: t.props.titulo || t.id, filas: t.props.filas, total: true }));
  const tb = arbol.hijos.find(n => n.tipo === "tablero");
  if (tb) {
    const largo = Math.max(0, ...tb.hijos.map(c => c.hijos.length));
    const filas = [tb.hijos.map(c => c.props.titulo), ...Array.from({ length: largo }, (_, i) => tb.hijos.map(c => c.hijos[i]?.props.texto ?? ""))];
    lista.push({ nombre: tb.props.titulo || "Tablero", filas, total: false });
  }
  if (!lista.length) lista.push({ nombre: "Documento", filas: [["Contenido"], ...arbol.hijos.filter(n => n.props?.texto).map(n => [n.props.texto])], total: false });
  nombres(lista.map(h => h.nombre)).forEach((n, i) => (lista[i].nombre = n));
  return lista;
}

export function exportar(arbol) {
  const hs = hojas(arbol);
  return zip([
    { nombre: "[Content_Types].xml", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${
      hs.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>` },
    { nombre: "_rels/.rels", datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { nombre: "xl/workbook.xml", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook ${NS}><sheets>${
      hs.map((h, i) => `<sheet name="${x(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>` },
    { nombre: "xl/_rels/workbook.xml.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${
      hs.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")
    }<Relationship Id="rId${hs.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { nombre: "xl/styles.xml", datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
    ...hs.map((h, i) => ({ nombre: `xl/worksheets/sheet${i + 1}.xml`, datos: hoja(h.filas, h.total) })),
  ]);
}

export const TIPO = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
