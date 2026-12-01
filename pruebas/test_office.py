"""Word, Excel y PowerPoint: exportar, abrir de regreso y casos escritos por Office."""
import io
import unittest
import zipfile

from raiz.adaptadores import docx, markdown as md, pptx, xlsx
from raiz.nucleo.ejemplo import ejemplo


def zip_de(archivos):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        for n, d in archivos.items():
            z.writestr(n, d)
    return b.getvalue()


class Word(unittest.TestCase):
    def test_ida_y_vuelta(self):
        self.assertEqual(md.exportar(docx.importar(docx.exportar(ejemplo()), "ventas")), md.exportar(ejemplo()))

    def test_xml_titulo_texto_escapado_y_casillas(self):
        a = ejemplo()
        a["hijos"][1]["props"]["texto"] = 'Precio <especial> & "nuevo"'
        s = docx.document_xml(a)
        self.assertIn('<w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">Reporte de ventas', s)
        self.assertIn("Precio &lt;especial&gt; &amp; &quot;nuevo&quot;", s)
        self.assertIn("☑ Cotizar material", s)

    def test_word_de_otra_persona(self):
        xml = """<w:document><w:body>
          <w:p><w:pPr><w:pStyle w:val="Ttulo1"/></w:pPr><w:r><w:t>Informe &amp; resumen</w:t></w:r></w:p>
          <w:p><w:r><w:t xml:space="preserve">Primera </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>línea</w:t></w:r><w:r><w:br/><w:t>segunda</w:t></w:r></w:p>
          <w:p/>
          <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Concepto</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Monto</w:t></w:r></w:p></w:tc></w:tr>
            <w:tr><w:tc><w:tbl><w:tr><w:tc><w:p><w:r><w:t>anidada</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:p><w:r><w:t>Luz</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>350</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
          <w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Antecedentes</w:t></w:r></w:p>
          <w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Nota en negritas</w:t></w:r></w:p>
          <w:p><w:r><w:t>Fin &#233;xito</w:t></w:r></w:p><w:sectPr/></w:body></w:document>"""
        a = docx.desde_xml(xml)
        self.assertEqual([n["tipo"] for n in a["hijos"]], ["titulo", "parrafo", "tabla", "titulo", "parrafo", "parrafo"])
        self.assertEqual(a["hijos"][0]["props"]["texto"], "Informe & resumen")
        self.assertEqual(a["hijos"][1]["props"]["texto"], "Primera línea\nsegunda")
        self.assertEqual(a["hijos"][2]["props"]["filas"], [["Concepto", "Monto"], ["Luz", 350]])
        self.assertEqual(a["hijos"][3]["props"]["nivel"], 2)            # sección normal, no tablero
        self.assertEqual(a["hijos"][5]["props"]["texto"], "Fin éxito")

    def test_imagen_se_conserva_con_su_archivo(self):
        png = bytes([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 250])
        dibujo = '<w:p><w:r><w:drawing><wp:inline><a:graphic xmlns:a="A"><a:graphicData><pic:pic xmlns:pic="P"><pic:blipFill><a:blip r:embed="rId9"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
        original = zip_de({
            "[Content_Types].xml": '<Types><Default Extension="png" ContentType="image/png"/></Types>',
            "word/document.xml": f'<w:document xmlns:w="W" xmlns:r="R" xmlns:wp="WP" xmlns:w14="W14"><w:body><w:p><w:r><w:t>Antes</w:t></w:r></w:p>{dibujo}<w:p><w:r><w:t>Después</w:t></w:r></w:p></w:body></w:document>',
            "word/_rels/document.xml.rels": '<Relationships><Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/></Relationships>',
            "word/media/image1.png": png,
        })
        a = docx.importar(original)
        self.assertEqual([n["tipo"] + ":" + n["props"].get("clase", "") for n in a["hijos"]], ["parrafo:", "opaco:imagen", "parrafo:"])
        self.assertEqual(sorted(a["hijos"][1]["props"]["ns"]), ["xmlns:r", "xmlns:wp"])
        z = zipfile.ZipFile(io.BytesIO(docx.exportar(a)))
        self.assertIn(dibujo, z.read("word/document.xml").decode())
        self.assertEqual(z.read("word/media/image1.png"), png)
        self.assertIn('Id="rId9"', z.read("word/_rels/document.xml.rels").decode())
        self.assertIn('PartName="/word/media/image1.png" ContentType="image/png"', z.read("[Content_Types].xml").decode())

    def test_error_claro(self):
        with self.assertRaisesRegex(ValueError, "no es un archivo de Word"):
            docx.importar(b"\x01\x02")


class Excel(unittest.TestCase):
    def test_ida_y_vuelta_sin_la_columna_total(self):
        a = xlsx.importar(xlsx.exportar(ejemplo()))
        self.assertEqual(a["hijos"][0]["props"]["titulo"], "Ventas por semana")
        self.assertEqual(a["hijos"][0]["props"]["filas"], ejemplo()["hijos"][2]["props"]["filas"])
        self.assertEqual(a["hijos"][1]["props"]["filas"][0], ["Por hacer", "En curso", "Hecho"])

    def test_formula_total_y_nombres_de_hoja(self):
        z = zipfile.ZipFile(io.BytesIO(xlsx.exportar(ejemplo())))
        self.assertIn("<f>SUM(B2:C2)</f>", z.read("xl/worksheets/sheet1.xml").decode())
        a = {"id": "doc", "tipo": "documento", "props": {}, "hijos": [
            {"id": "tb1", "tipo": "tabla", "props": {"titulo": "Ventas: [enero]/febrero", "filas": [["a"], [1]]}, "hijos": []},
            {"id": "tb2", "tipo": "tabla", "props": {"titulo": "ventas  [enero] febrero", "filas": [["a"], [1]]}, "hijos": []}]}
        h1, h2 = (h["nombre"] for h in xlsx.hojas(a))
        self.assertFalse(any(c in h1 + h2 for c in "[]:*?/\\"))
        self.assertNotEqual(h1.lower(), h2.lower())

    def test_hoja_escrita_por_excel(self):
        hoja = """<worksheet><sheetData>
          <row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c><c r="D1" t="inlineStr"><is><t>Total</t></is></c></row>
          <row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>3.5</v></c><c r="C2"><f>B2*2</f><v>7</v></c><c r="D2"><f>SUM(B2:C2)</f><v>10.5</v></c></row>
          <row r="4"><c r="A4" t="inlineStr"><is><t>Luz &amp; agua</t></is></c><c r="C4" t="b"><v>1</v></c></row>
          <row r="5"><c r="AA5"><v>5</v></c></row>
        </sheetData></worksheet>"""
        filas = xlsx.leer_hoja(hoja, ["Concepto", "Doble", "Renta"])
        self.assertEqual(filas[0][:3], ["Concepto", "", "Doble"])
        self.assertEqual(filas[1][:3], ["Renta", 3.5, 7])           # fórmula con valor guardado: se queda
        self.assertEqual(filas[2][:3], ["Luz & agua", "", "VERDADERO"])
        self.assertEqual(len(filas[0]), 26)                           # «Total» (solo fórmulas) se omitió; AA es la 27.ª, queda la 26.ª
        self.assertEqual(filas[3][-1], 5)


class PowerPoint(unittest.TestCase):
    def test_diapositivas_y_paquete(self):
        ds = pptx.diapositivas(ejemplo())
        self.assertEqual([d["titulo"] for d in ds], ["Reporte de ventas de diciembre", "Ventas por semana", "", "Pendientes"])
        self.assertEqual([b["valor"] for b in ds[1]["barras"]], [30, 18, 14])
        z = zipfile.ZipFile(io.BytesIO(pptx.exportar(ejemplo())))
        self.assertEqual(len(z.namelist()), 9 + 2 * 4)

    def test_ida_y_vuelta(self):
        a = pptx.importar(pptx.exportar(ejemplo()))
        self.assertEqual([(n["tipo"], n["props"].get("texto")) for n in a["hijos"][:2]],
                         [("titulo", "Reporte de ventas de diciembre"), ("parrafo", "Las ventas de termos grabados subieron con la temporada navideña.")])

    def test_diapositiva_hecha_en_powerpoint(self):
        xml = """<p:sld><p:cSld><p:spTree>
          <p:sp><p:nvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>Primera idea</a:t></a:r></a:p><a:p><a:r><a:t>Costos &amp; tiempos</a:t></a:r></a:p><a:p/></p:txBody></p:sp>
          <p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>Plan </a:t></a:r><a:r><a:t>2026</a:t></a:r></a:p></p:txBody></p:sp>
          <p:graphicFrame><a:graphic><a:graphicData><a:tbl><a:tr><a:tc><a:txBody><a:p><a:r><a:t>Mes</a:t></a:r></a:p></a:txBody></a:tc><a:tc><a:txBody><a:p><a:r><a:t>Ventas</a:t></a:r></a:p></a:txBody></a:tc></a:tr>
            <a:tr><a:tc><a:txBody><a:p><a:r><a:t>Enero</a:t></a:r></a:p></a:txBody></a:tc><a:tc><a:txBody><a:p><a:r><a:t>120</a:t></a:r></a:p></a:txBody></a:tc></a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>
        </p:spTree></p:cSld></p:sld>"""
        titulo, resto = pptx.leer_diapositiva(xml)
        self.assertEqual(titulo, "Plan 2026")
        self.assertEqual(resto, [("texto", ["Primera idea", "Costos & tiempos"]), ("tabla", [["Mes", "Ventas"], ["Enero", 120]])])


if __name__ == "__main__":
    unittest.main()
