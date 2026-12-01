"""Puente entre el núcleo de Raíz y pycrdt (Yjs para Python, auditado: docs/auditoria-pycrdt.md).

pycrdt es un CRDT: varias copias del documento se editan a la vez y siempre terminan iguales, sin servidor que decida.
En pycrdt el árbol vive así:   meta["raiz"] = "doc"
                               nodos: id -> Map { tipo, padre, props: Map, hijos: Array[id] }
Cada operación LOCAL del núcleo (ratón, código o deshacer) se refleja en pycrdt y su actualización (bytes) se manda
con `enviar`. Lo que llega de otra copia se aplica con `recibir`, el árbol se vuelve a leer y se carga en el núcleo.
"""
from pycrdt import Array, Doc, Map


def _normal(v):
    """Yrs guarda los números como decimales: 12 regresa como 12.0. Se devuelven a enteros cuando no tienen decimales."""
    if isinstance(v, float) and v.is_integer():
        return int(v)
    if isinstance(v, list):
        return [_normal(x) for x in v]
    if isinstance(v, dict):
        return {k: _normal(x) for k, x in v.items()}
    return v


class Puente:
    def __init__(self, enviar=None):
        self.doc = Doc()
        self.nodos = self.doc.get("nodos", type=Map)
        self.meta = self.doc.get("meta", type=Map)
        self.enviar = enviar          # función(bytes) para mandar las actualizaciones locales
        self.m = None
        self._soltar = None
        self._remoto = False          # True mientras se aplica algo que llegó de afuera (no se reenvía)
        self.doc.observe(lambda ev: self.enviar and not self._remoto and self.enviar(ev.update))

    # ------------------------------------------------------------------ escribir en pycrdt
    def _escribir(self, n, padre):
        y = Map()
        self.nodos[n["id"]] = y
        y["tipo"] = n["tipo"]
        y["padre"] = padre
        props = Map()
        y["props"] = props
        for k, v in (n.get("props") or {}).items():
            props[k] = v
        hijos = Array()
        y["hijos"] = hijos
        hijos.extend([h["id"] for h in n.get("hijos") or []])
        for h in n.get("hijos") or []:
            self._escribir(h, n["id"])

    def _quitar(self, id_):
        y = self.nodos.get(id_)
        if y is None:
            return
        for h in y["hijos"].to_py():
            self._quitar(h)
        del self.nodos[id_]

    def _sacar_de(self, padre, id_):
        y = self.nodos.get(padre) if padre else None
        if y is None:
            return
        arr = y["hijos"]
        for i in reversed(range(len(arr))):
            if arr[i] == id_:
                del arr[i]

    def _meter_en(self, padre, id_, pos):
        y = self.nodos.get(padre)
        if y is not None:
            arr = y["hijos"]
            arr.insert(len(arr) if pos is None else min(pos, len(arr)), id_)

    def reflejar(self, op):
        """Una operación del núcleo -> la misma en pycrdt."""
        with self.doc.transaction(origin="local"):
            o = op["op"]
            if o == "set":
                y = self.nodos.get(op["id"])
                if y is not None:
                    y["props"][op["prop"]] = op["valor"]
            elif o == "insertar":
                self._escribir(op["nodo"], op["padre"])
                self._meter_en(op["padre"], op["nodo"]["id"], op.get("pos"))
            elif o == "borrar":
                y = self.nodos.get(op["id"])
                if y is not None:
                    self._sacar_de(y["padre"], op["id"])
                    self._quitar(op["id"])
            elif o == "mover":
                y = self.nodos.get(op["id"])
                if y is not None:
                    self._sacar_de(y["padre"], op["id"])
                    self._meter_en(op["padre"], op["id"], op.get("pos"))
                    y["padre"] = op["padre"]

    def volcar(self, arbol):
        """Todo el documento a pycrdt (al empezar, al abrir un archivo o con «Nuevo»)."""
        with self.doc.transaction(origin="local"):
            for k in list(self.nodos.keys()):
                del self.nodos[k]
            self._escribir(arbol, None)
            self.meta["raiz"] = arbol["id"]

    # ------------------------------------------------------------------ leer de pycrdt
    def leer(self):
        """pycrdt -> árbol plano. Si dos personas movieron la misma tarjeta a la vez puede quedar dos veces: se queda la primera."""
        raiz = self.meta.get("raiz")
        if not raiz or self.nodos.get(raiz) is None:
            return None
        vistos = set()

        def armar(id_):
            y = self.nodos.get(id_)
            if y is None or id_ in vistos:
                return None
            vistos.add(id_)
            hijos = [h for h in (armar(x) for x in y["hijos"].to_py()) if h]
            return {"id": id_, "tipo": y["tipo"], "props": _normal(y["props"].to_py()), "hijos": hijos}
        return armar(raiz)

    def vacio(self):
        return not self.meta.get("raiz")

    def estado(self):
        """Todo el documento como una sola actualización (para quien se acaba de conectar)."""
        return self.doc.get_update()

    # ------------------------------------------------------------------ conectar con el núcleo
    def enlazar(self, modelo):
        """Conecta un modelo del núcleo (se cambia de modelo al abrir otro documento)."""
        if self._soltar:
            self._soltar()
        self.m = modelo
        self._soltar = modelo.al_cambiar(lambda op, origen: origen != "remoto" and op["op"] != "cargar" and self.reflejar(op))

    def recibir(self, actualizacion):
        """Aplica lo que llegó de otra copia y lo carga en el núcleo (las vistas se repintan solas)."""
        self._remoto = True
        try:
            self.doc.apply_update(actualizacion)
        finally:
            self._remoto = False
        arbol = self.leer()
        if arbol and self.m:
            self.m.cargar(arbol, "remoto")
        return arbol
