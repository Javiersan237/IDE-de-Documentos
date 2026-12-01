// Abrir archivos de Excel (.xlsx) sin librerías: cada hoja con datos se vuelve una tabla (el nombre de la hoja
// es su título). Textos compartidos, texto en línea, números y booleanos; de las fórmulas se toma el último
// valor que Excel calculó. Una columna hecha SOLO de fórmulas sin valor guardado (como el «Total» que exporta
// Raíz) se omite: es un dato derivado.
import { unzip } from "./unzip.js";
import { atributo, decodificar, relaciones, resolver } from "./xml.js";

const columna = ref => [...ref.replace(/\d+/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const textos = xml => (xml.match(/<t(?:\s[^>]*)?>[^<]*<\/t>/g) || []).map(t => decodificar(t.replace(/<[^>]+>/g, ""))).join("");

export function leerHoja(xml, compartidos = []) {
  const filas = [], formulas = new Set();
  for (const fila of xml.match(/<row\b[^>]*>.*?<\/row>|<row\b[^>]*\/>/gs) || []) {
    const r = Number(atributo(fila.match(/<row\b[^>]*>/)[0], "r")) - 1;
    for (const c of fila.match(/<c\b[^>]*\/>|<c\b[^>]*>.*?<\/c>/gs) || []) {
      const abre = c.match(/<c\b[^>]*>/)[0], ref = atributo(abre, "r"), tipo = atributo(abre, "t");
      const j = columna(ref), v = c.match(/<v>([^<]*)<\/v>/)?.[1];
      let valor;
      if (tipo === "s") valor = compartidos[Number(v)] ?? "";
      else if (tipo === "inlineStr") valor = textos(c.match(/<is>.*?<\/is>/s)?.[0] || "");
      else if (tipo === "b") valor = v === "1" ? "VERDADERO" : "FALSO";
      else if (tipo === "str" || tipo === "e") valor = v !== undefined ? decodificar(v) : "";
      else valor = v !== undefined && v !== "" ? Number(v) : "";
      if (c.includes("<f")) formulas.add(`${r},${j}${v === undefined ? ",sin-valor" : ""}`);
      (filas[r] ||= [])[j] = valor;
    }
  }
  const ancho = Math.max(0, ...filas.filter(Boolean).map(f => f.length));
  let tabla = Array.from(filas, f => Array.from({ length: ancho }, (_, j) => f?.[j] ?? "")).filter(f => f.some(v => v !== ""));
  // Columnas derivadas (se omiten con su encabezado): todas sus celdas de datos son fórmulas y, o no traen valor
  // guardado, o la columna se llama «Total». Raíz vuelve a calcular el total; si se quedara, se sumaría doble.
  const cab = tabla[0] || [], fs = [...formulas].map(k => k.split(","));
  const derivadas = [...Array(ancho).keys()].filter(j => {
    const deEsta = fs.filter(([r, c]) => +c === j && +r > 0);
    const conValor = tabla.slice(1).filter(f => f[j] !== "").length;   // celdas vacías no cuentan
    return deEsta.length > 0 && deEsta.length >= conValor &&
      (deEsta.every(k => k[2] === "sin-valor") || /^total$/i.test(String(cab[j]).trim()));
  });
  if (derivadas.length) tabla = tabla.map(f => f.filter((_, j) => !derivadas.includes(j)));
  return tabla;
}

export async function importar(bytes, nombre = "libro") {
  const p = await unzip(bytes, n => n.startsWith("xl/"));
  const dec = b => (b ? new TextDecoder().decode(b) : "");
  const libro = dec(p.get("xl/workbook.xml"));
  if (!libro) throw new Error("no es un libro de Excel (.xlsx)");
  const rels = relaciones(dec(p.get("xl/_rels/workbook.xml.rels")));
  const compartidos = (dec(p.get("xl/sharedStrings.xml")).match(/<si>.*?<\/si>/gs) || []).map(textos);
  const raiz = { id: "doc", tipo: "documento", props: { nombre }, hijos: [] };
  let n = 0;
  for (const hoja of libro.match(/<sheet\b[^>]*>/g) || []) {
    const rid = atributo(hoja, "r:id"), destino = rels[rid]?.destino;
    if (!destino) continue;
    const filas = leerHoja(dec(p.get(resolver("xl/workbook.xml", destino))), compartidos);
    if (filas.length) raiz.hijos.push({ id: "tb" + ++n, tipo: "tabla", props: { titulo: atributo(hoja, "name"), filas } });
  }
  if (!raiz.hijos.length) throw new Error("el libro no tiene datos");
  return raiz;
}
