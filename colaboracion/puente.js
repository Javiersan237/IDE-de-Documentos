// Puente entre el núcleo de Raíz y Yjs (tiempo real). Yjs es un CRDT: varias copias del documento se editan al
// mismo tiempo y siempre terminan iguales, sin servidor que decida.
//
// En Yjs el árbol vive así:  meta.raiz = "doc"
//                            nodos: id -> Y.Map { tipo, padre, props: Y.Map, hijos: Y.Array<id> }
// Cada operación LOCAL del núcleo (ratón, código o deshacer) se refleja en Yjs; cuando Yjs recibe cambios de
// otra copia, el árbol se vuelve a leer y se carga en el núcleo (m.cargar), y las vistas se repintan solas.
import * as Y from "yjs";

export function crearPuente(doc = new Y.Doc(), { alRemoto = () => {} } = {}) {
  const nodos = doc.getMap("nodos"), meta = doc.getMap("meta");
  const LOCAL = { puente: "local" };   // origen de nuestras transacciones (para no reaccionar a lo propio)
  let m = null, soltar = () => {};

  const escribir = (n, padre) => {
    const y = new Y.Map();
    nodos.set(n.id, y);
    y.set("tipo", n.tipo);
    y.set("padre", padre);
    const props = new Y.Map();
    y.set("props", props);
    for (const [k, v] of Object.entries(n.props || {})) props.set(k, v);
    const hijos = new Y.Array();
    y.set("hijos", hijos);
    hijos.push((n.hijos || []).map(h => h.id));
    for (const h of n.hijos || []) escribir(h, n.id);
  };
  const quitar = id => {
    const y = nodos.get(id);
    if (!y) return;
    for (const h of y.get("hijos").toArray()) quitar(h);
    nodos.delete(id);
  };
  const sacarDe = (padre, id) => {
    const arr = nodos.get(padre)?.get("hijos");
    if (!arr) return;
    const a = arr.toArray();
    for (let i = a.length - 1; i >= 0; i--) if (a[i] === id) arr.delete(i, 1);
  };
  const meterEn = (padre, id, pos) => {
    const arr = nodos.get(padre)?.get("hijos");
    if (arr) arr.insert(Math.min(pos ?? arr.length, arr.length), [id]);
  };

  // Una operación del núcleo -> la misma en Yjs
  function reflejar(op) {
    doc.transact(() => {
      if (op.op === "set") nodos.get(op.id)?.get("props").set(op.prop, op.valor);
      else if (op.op === "insertar") { escribir(op.nodo, op.padre); meterEn(op.padre, op.nodo.id, op.pos); }
      else if (op.op === "borrar") { sacarDe(nodos.get(op.id)?.get("padre"), op.id); quitar(op.id); }
      else if (op.op === "mover") {
        const y = nodos.get(op.id);
        if (!y) return;
        sacarDe(y.get("padre"), op.id); meterEn(op.padre, op.id, op.pos); y.set("padre", op.padre);
      }
    }, LOCAL);
  }

  // Yjs -> árbol plano. Si dos personas movieron la misma tarjeta a la vez, puede quedar dos veces: se queda la primera.
  function leer() {
    const id0 = meta.get("raiz");
    if (!id0 || !nodos.get(id0)) return null;
    const vistos = new Set();
    const armar = id => {
      const y = nodos.get(id);
      if (!y || vistos.has(id)) return null;
      vistos.add(id);
      return { id, tipo: y.get("tipo"), props: y.get("props").toJSON(), hijos: y.get("hijos").toArray().map(armar).filter(Boolean) };
    };
    return armar(id0);
  }

  // Todo el documento a Yjs (al empezar, al abrir un archivo o con «Nuevo»)
  function volcar(arbol) {
    doc.transact(() => {
      for (const k of [...nodos.keys()]) nodos.delete(k);
      escribir(arbol, null);
      meta.set("raiz", arbol.id);
    }, LOCAL);
  }

  // Conecta un modelo del núcleo (se puede cambiar de modelo al abrir otro documento)
  function enlazar(modelo) {
    soltar();
    m = modelo;
    soltar = m.alCambiar((op, origen) => { if (origen !== "remoto" && op.op !== "cargar") reflejar(op); });
  }

  doc.on("afterTransaction", tr => {
    if (tr.origin === LOCAL || !tr.changed.size) return;
    const arbol = leer();
    if (!arbol) return;
    if (m) m.cargar(arbol, "remoto");
    alRemoto(arbol);
  });

  return { doc, enlazar, volcar, leer, vacio: () => !meta.get("raiz") };
}
