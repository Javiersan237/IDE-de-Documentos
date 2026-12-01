// Lenguaje de comandos de Raíz: cada línea de código se traduce a UNA operación del núcleo,
// la misma que haría el ratón. Así el panel de código y las vistas nunca se contradicen.
//
//   doc["t1"].texto = "Hola"            cambia el texto de un título, párrafo o tarjeta
//   doc["tb1"].celda(1, 2) = 25         cambia una celda de una tabla (fila y columna desde 0; la fila 0 son los encabezados)
//   doc["k1"].mover("Hecho")            mueve una tarjeta a la columna con ese título
//   doc.insertar("parrafo", "Texto")    agrega un párrafo (o "titulo") al final del documento
//   doc.insertar("tarjeta", "Texto", "Por hacer")   agrega una tarjeta en esa columna
//   doc.borrar("p2")                    borra un nodo y todo lo que tenga dentro
//   deshacer()                          deshace la última operación

const CADENA = String.raw`"((?:[^"\\]|\\.)*)"`;
const NUM = String.raw`(-?\d+(?:\.\d+)?)`;
const VALOR = `(?:${CADENA}|${NUM})`;
const leer = s => JSON.parse(`"${s}"`);   // respeta \" y \n dentro de las comillas

const PATRONES = [
  [new RegExp(String.raw`^doc\[${CADENA}\]\.texto\s*=\s*${CADENA}$`), (m, [id, t]) => {
    const n = m.nodo(leer(id));
    if (!["titulo", "parrafo", "tarjeta", "columna"].includes(n.tipo)) throw new Error(`#${n.id} es ${n.tipo}: no tiene texto`);
    return { op: "set", id: n.id, prop: n.tipo === "columna" ? "titulo" : "texto", valor: leer(t) };
  }],
  [new RegExp(String.raw`^doc\[${CADENA}\]\.celda\((\d+),\s*(\d+)\)\s*=\s*${VALOR}$`), (m, [id, f, c, s, num]) => {
    const n = m.nodo(leer(id));
    if (n.tipo !== "tabla") throw new Error(`#${n.id} no es una tabla`);
    const filas = n.props.filas.map(r => [...r]);
    if (!filas[+f] || filas[+f][+c] === undefined) throw new Error(`La tabla #${n.id} no tiene la celda (${f}, ${c})`);
    filas[+f][+c] = s !== undefined ? leer(s) : Number(num);
    return { op: "set", id: n.id, prop: "filas", valor: filas };
  }],
  [new RegExp(String.raw`^doc\[${CADENA}\]\.mover\(${CADENA}\)$`), (m, [id, col]) => {
    const n = m.nodo(leer(id));
    if (n.tipo !== "tarjeta") throw new Error(`#${n.id} no es una tarjeta`);
    return { op: "mover", id: n.id, padre: columna(m, leer(col)).id };
  }],
  [new RegExp(String.raw`^doc\.insertar\(${CADENA},\s*${CADENA}(?:,\s*${CADENA})?\)$`), (m, [tipo, texto, col]) => {
    tipo = leer(tipo);
    if (tipo === "tarjeta") {
      if (col === undefined) throw new Error("Una tarjeta necesita su columna: doc.insertar(\"tarjeta\", \"Texto\", \"Por hacer\")");
      return { op: "insertar", padre: columna(m, leer(col)).id, nodo: { id: nuevoId(m, "k"), tipo, props: { texto: leer(texto) } } };
    }
    if (!["titulo", "parrafo"].includes(tipo)) throw new Error(`Tipo «${tipo}»: usa "titulo", "parrafo" o "tarjeta"`);
    const raiz = m.arbol().id, hijos = m.nodo(raiz).hijos;
    const tablero = hijos.findIndex(h => m.nodo(h).tipo === "tablero");   // el texto va antes del tablero
    return { op: "insertar", padre: raiz, pos: tablero < 0 ? undefined : tablero,
             nodo: { id: nuevoId(m, tipo === "titulo" ? "t" : "p"), tipo, props: { texto: leer(texto) } } };
  }],
  [new RegExp(String.raw`^doc\.borrar\(${CADENA}\)$`), (m, [id]) => {
    const n = m.nodo(leer(id));
    if (!n.padre) throw new Error("No se puede borrar la raíz del documento");
    return { op: "borrar", id: n.id };
  }],
];

function columna(m, nombre) {
  const c = m.buscar({ tipo: "columna" }).find(c => c.props.titulo === nombre || c.id === nombre);
  if (!c) throw new Error(`No hay columna «${nombre}». Columnas: ${m.buscar({ tipo: "columna" }).map(c => c.props.titulo).join(", ")}`);
  return c;
}

export function nuevoId(m, prefijo) {
  for (let i = 1; ; i++) {
    try { m.nodo(prefijo + i); } catch { return prefijo + i; }
  }
}

// Traduce una línea a su operación SIN aplicarla (sirve para validar antes).
export function traducir(m, linea) {
  const l = linea.trim().replace(/;$/, "");
  for (const [re, f] of PATRONES) {
    const r = l.match(re);
    if (r) return f(m, r.slice(1));
  }
  throw new Error("No entendí la línea. Ejemplos: doc[\"t1\"].texto = \"Hola\" · doc[\"k1\"].mover(\"Hecho\") · deshacer()");
}

// Ejecuta una línea; devuelve la operación aplicada, o null si fue deshacer().
export function ejecutar(m, linea) {
  if (/^deshacer\(\)\s*;?$/.test(linea.trim())) {
    if (!m.deshacer()) throw new Error("No hay nada que deshacer");
    return null;
  }
  return m.aplicar(traducir(m, linea), "código");
}
