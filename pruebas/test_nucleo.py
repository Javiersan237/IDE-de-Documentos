"""Pruebas del núcleo y del lenguaje de comandos:  python -m unittest"""
import json
import unittest

from raiz.nucleo.comandos import ejecutar, traducir
from raiz.nucleo.ejemplo import ejemplo
from raiz.nucleo.modelo import ErrorRaiz, Modelo


class Nucleo(unittest.TestCase):
    def test_set_y_deshacer(self):
        m = Modelo(ejemplo())
        m.aplicar({"op": "set", "id": "t1", "prop": "texto", "valor": "Ventas de diciembre"})
        self.assertEqual(m.nodo("t1")["props"]["texto"], "Ventas de diciembre")
        m.deshacer()
        self.assertEqual(m.nodo("t1")["props"]["texto"], "Reporte de ventas de diciembre")

    def test_mover_con_raton_y_deshacer(self):
        m = Modelo(ejemplo())
        m.aplicar({"op": "mover", "id": "k1", "padre": "c3"}, "ratón")
        self.assertEqual(m.nodo("c3")["hijos"], ["k3", "k1"])
        self.assertEqual(m.historial[-1]["origen"], "ratón")
        m.deshacer()
        self.assertEqual(m.nodo("c1")["hijos"], ["k1"])

    def test_borrar_y_deshacer_devuelve_todo_en_su_lugar(self):
        m = Modelo(ejemplo())
        antes = json.dumps(m.arbol())
        m.aplicar({"op": "borrar", "id": "tablero"})
        with self.assertRaises(ErrorRaiz):
            m.nodo("k1")
        m.deshacer()
        self.assertEqual(json.dumps(m.arbol()), antes)

    def test_insertar_ids_repetidos_y_avisos(self):
        m = Modelo(ejemplo())
        vistos = []
        m.al_cambiar(lambda op, origen: vistos.append(f"{op['op']}:{origen}"))
        m.aplicar({"op": "insertar", "padre": "doc", "nodo": {"id": "p9", "tipo": "parrafo", "props": {"texto": "Hola"}}, "pos": 1})
        self.assertEqual(m.nodo("doc")["hijos"], ["t1", "p9", "p1", "tb1", "p2", "tablero"])
        with self.assertRaisesRegex(ErrorRaiz, "repetido"):
            m.aplicar({"op": "insertar", "padre": "doc", "nodo": {"id": "p9", "tipo": "parrafo"}})
        self.assertEqual(vistos, ["insertar:código"])
        self.assertEqual(len(m.buscar(tipo="tarjeta")), 3)

    def test_el_arbol_que_se_entrega_es_una_copia(self):
        m = Modelo(ejemplo())
        a = m.arbol()
        a["hijos"][2]["props"]["filas"][1][1] = 999   # tocar la copia no cambia el documento
        self.assertEqual(m.nodo("tb1")["props"]["filas"][1][1], 12)

    def test_cargar_reemplaza_sin_entrar_al_historial(self):
        m = Modelo(ejemplo())
        m.aplicar({"op": "set", "id": "t1", "prop": "texto", "valor": "x"})
        m.cargar({"id": "doc", "tipo": "documento", "props": {}, "hijos": [{"id": "t1", "tipo": "titulo", "props": {"texto": "Otro"}}]})
        self.assertEqual(m.nodo("t1")["props"]["texto"], "Otro")
        self.assertEqual(len(m.historial), 1)


class Comandos(unittest.TestCase):
    def test_texto_con_comillas_escapadas(self):
        m = Modelo(ejemplo())
        ejecutar(m, 'doc["t1"].texto = "Ventas \\"navideñas\\""')
        self.assertEqual(m.nodo("t1")["props"]["texto"], 'Ventas "navideñas"')
        self.assertEqual(m.historial[-1]["origen"], "código")

    def test_celdas_y_deshacer(self):
        m = Modelo(ejemplo())
        ejecutar(m, 'doc["tb1"].celda(1, 2) = 25')
        ejecutar(m, 'doc["tb1"].celda(3, 0) = "Taza grande"')
        ejecutar(m, 'doc["tb1"].celda(2, 1) = 7.5')
        self.assertEqual(m.nodo("tb1")["props"]["filas"][1][2], 25)
        self.assertEqual(m.nodo("tb1")["props"]["filas"][3][0], "Taza grande")
        self.assertEqual(m.nodo("tb1")["props"]["filas"][2][1], 7.5)
        for _ in range(3):
            ejecutar(m, "deshacer()")
        self.assertEqual(m.nodo("tb1")["props"]["filas"][1][2], 18)

    def test_mover_por_nombre_de_columna(self):
        m = Modelo(ejemplo())
        ejecutar(m, 'doc["k1"].mover("Hecho")')
        self.assertEqual(m.nodo("k1")["padre"], "c3")
        with self.assertRaisesRegex(ErrorRaiz, "No hay columna"):
            ejecutar(m, 'doc["k1"].mover("Archivado")')

    def test_insertar_parrafo_tarjeta_y_borrar(self):
        m = Modelo(ejemplo())
        ejecutar(m, 'doc.insertar("parrafo", "Nota final")')
        self.assertEqual(m.nodo("doc")["hijos"], ["t1", "p1", "tb1", "p2", "p3", "tablero"])
        ejecutar(m, 'doc.insertar("tarjeta", "Pedir tapas", "En curso")')
        self.assertEqual(m.nodo("c2")["hijos"], ["k2", "k4"])
        ejecutar(m, 'doc.borrar("p3")')
        with self.assertRaises(ErrorRaiz):
            m.nodo("p3")

    def test_errores_claros_sin_cambiar_nada(self):
        m = Modelo(ejemplo())
        antes = json.dumps(m.arbol())
        for linea, msj in [('doc["tb1"].texto = "x"', "no tiene texto"), ('doc["tb1"].celda(9, 9) = 1', "no tiene la celda"),
                           ('doc["zz"].texto = "x"', "No existe"), ("rm -rf /", "No entendí"), ('doc.borrar("doc")', "raíz")]:
            with self.assertRaisesRegex(ErrorRaiz, msj):
                ejecutar(m, linea)
        self.assertEqual(json.dumps(m.arbol()), antes)


if __name__ == "__main__":
    unittest.main()
