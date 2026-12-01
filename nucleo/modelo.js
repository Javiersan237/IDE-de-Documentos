// Núcleo de Raíz: el árbol de nodos con ID y las operaciones que lo cambian.
// Toda edición (del ratón o del código) es una operación; así deshacer, el registro y el tiempo real salen gratis.
// Sin dependencias: corre con `node` tal cual. Fase 1 del plan (docs/propuesta.html).

export function crearModelo(raiz = { id: "raiz", tipo: "documento", props: {}, hijos: [] }) {
  const nodos = new Map();
  const historial = [];          // operaciones aplicadas, con lo necesario para deshacerlas
  const oyentes = new Set();     // vistas que se redibujan al cambiar algo

  const registrar = (n, padre = null) => {
    if (nodos.has(n.id)) throw new Error(`ID repetido: ${n.id}`);
    nodos.set(n.id, { ...n, padre, props: { ...(n.props || {}) }, hijos: [] });
    for (const h of n.hijos || []) { registrar(h, n.id); nodos.get(n.id).hijos.push(h.id); }
  };
  registrar(raiz);

  const nodo = id => {
    const n = nodos.get(id);
    if (!n) throw new Error(`No existe el nodo #${id}`);
    return n;
  };

  // Cada operación devuelve su inversa: deshacer = aplicar la inversa.
  const OPS = {
    set({ id, prop, valor }) {
      const n = nodo(id), antes = n.props[prop];
      n.props[prop] = valor;
      return { op: "set", id, prop, valor: antes };
    },
    insertar({ padre, nodo: nuevo, pos }) {
      const p = nodo(padre);
      registrar(nuevo, padre);
      p.hijos.splice(pos ?? p.hijos.length, 0, nuevo.id);
      return { op: "borrar", id: nuevo.id };
    },
    borrar({ id }) {
      const n = nodo(id), p = nodo(n.padre), pos = p.hijos.indexOf(id);
      const copia = arbol(id);
      const quitar = x => { for (const h of nodo(x).hijos) quitar(h); nodos.delete(x); };
      quitar(id);
      p.hijos.splice(pos, 1);
      return { op: "insertar", padre: p.id, nodo: copia, pos };
    },
    mover({ id, padre, pos }) {
      const n = nodo(id), viejo = nodo(n.padre), nuevo = nodo(padre), antes = viejo.hijos.indexOf(id);
      viejo.hijos.splice(antes, 1);
      nuevo.hijos.splice(pos ?? nuevo.hijos.length, 0, id);
      n.padre = padre;
      return { op: "mover", id, padre: viejo.id, pos: antes };
    },
  };

  function aplicar(op, origen = "código", guardar = true) {
    if (!OPS[op.op]) throw new Error(`Operación desconocida: ${op.op}`);
    const inversa = OPS[op.op](op);
    if (guardar) historial.push({ op, inversa, origen });
    for (const f of oyentes) f(op, origen);
    return op;
  }

  function deshacer() {
    const ult = historial.pop();
    if (ult) aplicar(ult.inversa, "deshacer", false);
    return !!ult;
  }

  // El árbol como objeto plano: lo que se guarda en .raiz (JSON) y lo que leen los adaptadores.
  function arbol(id = raiz.id) {
    const n = nodo(id);
    return { id: n.id, tipo: n.tipo, props: { ...n.props }, hijos: n.hijos.map(h => arbol(h)) };
  }

  const buscar = filtro => [...nodos.values()].filter(n => Object.entries(filtro).every(([k, v]) => n[k] === v));

  // Reemplaza todo el árbol con el que llegó de otra ventana o persona. No entra al historial (no se deshace
  // aquí: lo deshace quien lo hizo), pero el historial local se conserva para seguir deshaciendo lo propio.
  function cargar(nuevo, origen = "remoto") {
    const respaldo = new Map(nodos);
    nodos.clear();
    try { registrar(nuevo); } catch (e) { nodos.clear(); respaldo.forEach((v, k) => nodos.set(k, v)); throw e; }
    raiz = nuevo;
    for (const f of oyentes) f({ op: "cargar" }, origen);
  }

  return { aplicar, deshacer, arbol, nodo, buscar, cargar, historial, alCambiar: f => (oyentes.add(f), () => oyentes.delete(f)) };
}
