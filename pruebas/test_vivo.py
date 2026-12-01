"""Tiempo real: dos copias del documento (dos ventanas o dos personas) siempre terminan iguales."""
import asyncio
import unittest

from raiz.colaboracion.puente import Puente
from raiz.colaboracion.red import Red
from raiz.nucleo.comandos import ejecutar
from raiz.nucleo.ejemplo import ejemplo
from raiz.nucleo.modelo import Modelo


def dos_personas():
    """A y B conectados directamente; red["activa"]=False simula que se desconectan y editan a la vez."""
    red = {"activa": True, "pendientes": []}
    pa, pb = Puente(), Puente()

    def de_a(u):
        (pb.recibir(u) if red["activa"] else red["pendientes"].append((pb, u)))

    def de_b(u):
        (pa.recibir(u) if red["activa"] else red["pendientes"].append((pa, u)))
    pa.enviar, pb.enviar = de_a, de_b
    A = Modelo(ejemplo()); pa.enlazar(A)
    B = Modelo(ejemplo()); pb.enlazar(B)
    pa.volcar(A.arbol())          # A es la primera: pone el documento; B lo recibe
    red["reconectar"] = lambda: (red.update(activa=True), [p.recibir(u) for p, u in red["pendientes"]], red["pendientes"].clear())
    return A, B, red


class Puentes(unittest.TestCase):
    def test_lo_que_A_hace_aparece_en_B(self):
        A, B, _ = dos_personas()
        ejecutar(A, 'doc["t1"].texto = "Ventas navideñas"')
        A.aplicar({"op": "mover", "id": "k1", "padre": "c3"}, "ratón")
        ejecutar(A, 'doc["tb1"].celda(1, 2) = 25')
        self.assertEqual(B.nodo("t1")["props"]["texto"], "Ventas navideñas")
        self.assertEqual(B.nodo("k1")["padre"], "c3")
        self.assertEqual(B.nodo("tb1")["props"]["filas"][1][2], 25)          # entero, no 25.0
        self.assertEqual(B.arbol(), A.arbol())

    def test_insertar_borrar_y_deshacer_viajan(self):
        A, B, _ = dos_personas()
        ejecutar(A, 'doc.insertar("tarjeta", "Pedir tapas", "En curso")')
        self.assertEqual(B.nodo("c2")["hijos"], ["k2", "k4"])
        ejecutar(B, 'doc.borrar("p2")')
        with self.assertRaises(Exception):
            A.nodo("p2")
        ejecutar(A, "deshacer()")
        self.assertEqual(B.nodo("c2")["hijos"], ["k2"])
        ejecutar(B, "deshacer()")
        self.assertEqual(A.nodo("p2")["props"]["texto"], "Siguiente paso: preparar el pedido de enero.")
        self.assertEqual(A.arbol(), B.arbol())

    def test_ediciones_al_mismo_tiempo_se_juntan(self):
        A, B, red = dos_personas()
        red["activa"] = False
        ejecutar(A, 'doc["t1"].texto = "Título de A"')
        ejecutar(B, 'doc["p1"].texto = "Párrafo de B"')
        ejecutar(A, 'doc.insertar("tarjeta", "Tarjeta de A", "Por hacer")')
        ejecutar(B, 'doc.insertar("parrafo", "Nota de B")')
        red["reconectar"]()
        self.assertEqual(A.arbol(), B.arbol())
        self.assertEqual(A.nodo("t1")["props"]["texto"], "Título de A")
        self.assertEqual(A.nodo("p1")["props"]["texto"], "Párrafo de B")
        self.assertTrue(any(k["props"]["texto"] == "Tarjeta de A" for k in A.buscar(tipo="tarjeta")))
        self.assertTrue(any(p["props"]["texto"] == "Nota de B" for p in A.buscar(tipo="parrafo")))

    def test_misma_tarjeta_movida_a_la_vez_queda_en_un_solo_lugar(self):
        A, B, red = dos_personas()
        red["activa"] = False
        A.aplicar({"op": "mover", "id": "k1", "padre": "c2"}, "ratón")
        B.aplicar({"op": "mover", "id": "k1", "padre": "c3"}, "ratón")
        red["reconectar"]()
        self.assertEqual(A.arbol(), B.arbol())
        self.assertEqual(sum("k1" in c["hijos"] for c in A.buscar(tipo="columna")), 1)


class Ventanas(unittest.IsolatedAsyncioTestCase):
    """Tres «ventanas» por sockets reales (puerto de prueba), incluida la que se cierra."""

    async def ventana(self, puerto, doc=None):
        m, p = Modelo(doc or ejemplo()), Puente()
        p.enlazar(m)
        estado = {"pares": None}
        r = Red(p, listo=lambda recibido: recibido or p.volcar(m.arbol()), pares=lambda n: estado.update(pares=n), puerto=puerto)
        await r.iniciar()
        return m, r, estado

    async def esperar(self, cond):
        for _ in range(100):
            if cond():
                return True
            await asyncio.sleep(0.02)
        return False

    async def test_tres_ventanas_y_el_centro_se_cierra(self):
        puerto = 5197
        A, ra, ea = await self.ventana(puerto)
        B, rb, eb = await self.ventana(puerto, {"id": "doc", "tipo": "documento", "props": {}, "hijos": []})   # B tenía otro documento
        self.assertTrue(await self.esperar(lambda: B.arbol() == A.arbol()), "B recibe el documento de A")
        C, rc, ec = await self.ventana(puerto)
        self.assertTrue(await self.esperar(lambda: ea["pares"] == 2 and eb["pares"] == 2))
        ejecutar(B, 'doc["t1"].texto = "Desde B"')
        self.assertTrue(await self.esperar(lambda: A.nodo("t1")["props"]["texto"] == C.nodo("t1")["props"]["texto"] == "Desde B"))
        ra.cerrar()                                   # se cierra la primera ventana (el centro)
        await asyncio.sleep(0.1)
        ejecutar(C, 'doc.insertar("parrafo", "Después de cerrar A")')
        self.assertTrue(await self.esperar(lambda: any(p["props"]["texto"] == "Después de cerrar A" for p in B.buscar(tipo="parrafo"))),
                        "B y C siguen conectadas: una tomó el lugar del centro")
        self.assertEqual(B.arbol(), C.arbol())
        rb.cerrar(); rc.cerrar()


if __name__ == "__main__":
    unittest.main()
