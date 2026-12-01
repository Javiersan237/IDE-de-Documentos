"""Núcleo de Raíz: el árbol de nodos con ID y las operaciones que lo cambian.

Toda edición (del ratón o del código) es una operación; así deshacer, el registro y el tiempo real salen gratis.
Un nodo es un dict {id, tipo, props, hijos}; el árbol completo es lo que se guarda en .raiz (JSON).
"""
import copy


class ErrorRaiz(Exception):
    """Error con un mensaje que se le puede mostrar a la persona."""


class Modelo:
    def __init__(self, raiz=None):
        raiz = raiz or {"id": "raiz", "tipo": "documento", "props": {}, "hijos": []}
        self._nodos = {}
        self.historial = []        # operaciones aplicadas, con lo necesario para deshacerlas
        self._oyentes = []         # vistas que se redibujan al cambiar algo
        self._registrar(raiz, None)
        self._raiz = raiz["id"]

    # ------------------------------------------------------------------ interno
    def _registrar(self, n, padre):
        if n["id"] in self._nodos:
            raise ErrorRaiz(f"ID repetido: {n['id']}")
        self._nodos[n["id"]] = {"id": n["id"], "tipo": n["tipo"], "padre": padre,
                                "props": copy.deepcopy(n.get("props") or {}), "hijos": []}
        for h in n.get("hijos") or []:
            self._registrar(h, n["id"])
            self._nodos[n["id"]]["hijos"].append(h["id"])

    def nodo(self, id_):
        n = self._nodos.get(id_)
        if n is None:
            raise ErrorRaiz(f"No existe el nodo #{id_}")
        return n

    # Cada operación devuelve su inversa: deshacer = aplicar la inversa.
    def _set(self, op):
        n = self.nodo(op["id"])
        antes = copy.deepcopy(n["props"].get(op["prop"]))
        n["props"][op["prop"]] = copy.deepcopy(op["valor"])
        return {"op": "set", "id": n["id"], "prop": op["prop"], "valor": antes}

    def _insertar(self, op):
        p = self.nodo(op["padre"])
        self._registrar(op["nodo"], p["id"])
        pos = op.get("pos")
        p["hijos"].insert(len(p["hijos"]) if pos is None else pos, op["nodo"]["id"])
        return {"op": "borrar", "id": op["nodo"]["id"]}

    def _borrar(self, op):
        n = self.nodo(op["id"])
        p = self.nodo(n["padre"])
        pos = p["hijos"].index(n["id"])
        copia = self.arbol(n["id"])

        def quitar(x):
            for h in self.nodo(x)["hijos"]:
                quitar(h)
            del self._nodos[x]

        quitar(n["id"])
        p["hijos"].pop(pos)
        return {"op": "insertar", "padre": p["id"], "nodo": copia, "pos": pos}

    def _mover(self, op):
        n = self.nodo(op["id"])
        viejo, nuevo = self.nodo(n["padre"]), self.nodo(op["padre"])
        antes = viejo["hijos"].index(n["id"])
        viejo["hijos"].pop(antes)
        pos = op.get("pos")
        nuevo["hijos"].insert(len(nuevo["hijos"]) if pos is None else pos, n["id"])
        n["padre"] = nuevo["id"]
        return {"op": "mover", "id": n["id"], "padre": viejo["id"], "pos": antes}

    # ------------------------------------------------------------------ público
    def aplicar(self, op, origen="código", guardar=True):
        f = {"set": self._set, "insertar": self._insertar, "borrar": self._borrar, "mover": self._mover}.get(op.get("op"))
        if f is None:
            raise ErrorRaiz(f"Operación desconocida: {op.get('op')}")
        inversa = f(op)
        if guardar:
            self.historial.append({"op": op, "inversa": inversa, "origen": origen})
        for o in list(self._oyentes):
            o(op, origen)
        return op

    def deshacer(self):
        if not self.historial:
            return False
        ult = self.historial.pop()
        self.aplicar(ult["inversa"], "deshacer", guardar=False)
        return True

    def arbol(self, id_=None):
        """El árbol como dicts planos: lo que se guarda en .raiz y lo que leen los adaptadores."""
        n = self.nodo(id_ or self._raiz)
        return {"id": n["id"], "tipo": n["tipo"], "props": copy.deepcopy(n["props"]), "hijos": [self.arbol(h) for h in n["hijos"]]}

    def buscar(self, **filtro):
        return [n for n in self._nodos.values() if all(n.get(k) == v for k, v in filtro.items())]

    def cargar(self, nuevo, origen="remoto"):
        """Reemplaza todo el árbol (lo que llegó de otra ventana o persona). No entra al historial."""
        respaldo = self._nodos
        self._nodos = {}
        try:
            self._registrar(nuevo, None)
        except ErrorRaiz:
            self._nodos = respaldo
            raise
        self._raiz = nuevo["id"]
        for o in list(self._oyentes):
            o({"op": "cargar"}, origen)

    def al_cambiar(self, f):
        """Avisa a f(op, origen) en cada cambio. Devuelve la función para dejar de avisar."""
        self._oyentes.append(f)
        return lambda: self._oyentes.remove(f) if f in self._oyentes else None
