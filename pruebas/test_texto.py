"""Adaptadores de texto: Markdown, CSV, HTML y vista de código."""
import unittest

from raiz.adaptadores import html, markdown as md, tablas_csv as csv, texto
from raiz.nucleo.ejemplo import ejemplo


class Markdown(unittest.TestCase):
    def test_exporta_titulo_tabla_y_tareas(self):
        s = md.exportar(ejemplo())
        self.assertTrue(s.startswith("# Reporte de ventas de diciembre\n"))
        self.assertIn("| Producto | Semana 1 | Semana 2 |\n|---|---:|---:|", s)
        self.assertIn("### Hecho\n- [x] Cotizar material", s)
        self.assertIn("### Por hacer\n- [ ] Grabar 10 termos", s)

    def test_ida_y_vuelta_sin_perder_nada(self):
        s = md.exportar(ejemplo())
        de_vuelta = md.importar(s, "ventas")
        self.assertEqual(md.exportar(de_vuelta), s)
        tabla = next(n for n in de_vuelta["hijos"] if n["tipo"] == "tabla")
        self.assertEqual(tabla["props"]["filas"], ejemplo()["hijos"][2]["props"]["filas"])

    def test_barra_vertical_en_una_celda(self):
        a = {"id": "doc", "tipo": "documento", "props": {}, "hijos": [{"id": "tb1", "tipo": "tabla", "props": {"filas": [["a|b", "c"], ["x", 1]]}, "hijos": []}]}
        self.assertEqual(md.importar(md.exportar(a))["hijos"][0]["props"]["filas"], [["a|b", "c"], ["x", 1]])

    def test_subtitulos_sin_tareas_no_son_tablero(self):
        s = "# Informe\n\n## Antecedentes\n\n### Origen\n\nTexto normal\n"
        a = md.importar(s)
        self.assertEqual([(n["tipo"], n["props"].get("nivel")) for n in a["hijos"]], [("titulo", None), ("titulo", 2), ("titulo", 3), ("parrafo", None)])
        self.assertEqual(md.exportar(a), s)


class Otros(unittest.TestCase):
    def test_html_conserva_ids_y_escapa(self):
        a = ejemplo()
        a["hijos"][1]["props"]["texto"] = '<script>alert("x")</script>'
        s = html.exportar(a)
        self.assertIn('<h1 id="t1">Reporte de ventas', s)
        self.assertIn('<li id="k1">Grabar 10 termos</li>', s)
        self.assertNotIn("<script>alert", s)

    def test_csv_comillas_comas_y_saltos(self):
        filas = [["Producto", "Nota"], ['Termo "Pro"', "rojo, azul"], ["Taza", "línea 1\nlínea 2"], ["Vaso", 3]]
        self.assertEqual(csv.importar_tabla(csv.exportar_tabla(filas)), filas)
        self.assertEqual(csv.exportar(ejemplo())[0][0], "tb1")

    def test_codigo_con_ids(self):
        s = texto.exportar(ejemplo())
        self.assertTrue(s.startswith('documento "ventas" {'))
        self.assertIn('titulo #t1 "Reporte de ventas de diciembre"', s)
        self.assertIn('["Termo 500 ml", 12, 18],', s)
        self.assertIn('columna #c3 "Hecho" {\n      tarjeta #k3 "Cotizar material"', s)


if __name__ == "__main__":
    unittest.main()
