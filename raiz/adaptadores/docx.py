"""Word (.docx) sin librerías: exportar el árbol como WordprocessingML y abrir .docx de cualquiera.

Exportar: titulo -> Título 1/2/3, parrafo -> Normal, tabla -> tabla con bordes (encabezado en negritas, números a la
derecha), tablero -> Título 2 + casillas por columna, opaco -> su XML original con sus archivos (imágenes…).
Abrir: lo mismo de regreso; lo que Raíz aún no edita (imágenes, ecuaciones, índices) entra como nodo opaco.
"""
import io
import re
import zipfile
from xml.sax.saxutils import escape

from .comun import Ids, nivel, numero, tableros_sin_tarjetas
from .opaco import de_b64, opaco_docx, tipos_de_contenido
from .xmlutil import decodificar, elementos, hijos_directos, interior, relaciones, resolver

TIPO = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
x = lambda s: escape(str(s), {'"': "&quot;"})


def _run(t, negrita=False):
    return f'<w:r>{"<w:rPr><w:b/></w:rPr>" if negrita else ""}<w:t xml:space="preserve">{x(t)}</w:t></w:r>'


def _p(t, estilo=None, negrita=False, derecha=False):
    ppr = (f'<w:pStyle w:val="{estilo}"/>' if estilo else "") + ('<w:jc w:val="right"/>' if derecha else "")
    return f'<w:p>{f"<w:pPr>{ppr}</w:pPr>" if ppr else ""}{_run(t, negrita)}</w:p>'


def _tabla(filas):
    cols = max(len(f) for f in filas)
    ancho = 9000 // cols
    borde = lambda l: f'<w:{l} w:val="single" w:sz="4" w:space="0" w:color="999999"/>'
    return ('<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>' + "".join(map(borde, ["top", "left", "bottom", "right", "insideH", "insideV"]))
            + "</w:tblBorders></w:tblPr><w:tblGrid>" + f'<w:gridCol w:w="{ancho}"/>' * cols + "</w:tblGrid>"
            + "".join("<w:tr>" + "".join(f'<w:tc><w:tcPr><w:tcW w:w="{ancho}" w:type="dxa"/></w:tcPr>'
                                         + _p(v, negrita=i == 0, derecha=i > 0 and isinstance(v, (int, float))) + "</w:tc>" for v in f) + "</w:tr>"
                      for i, f in enumerate(filas)) + "</w:tbl>" + _p(""))


def _opacos(arbol):
    return [n for n in arbol["hijos"] if n["tipo"] == "opaco" and n["props"].get("formato") == "docx"]


def document_xml(arbol):
    partes = []
    for n in arbol["hijos"]:
        p = n.get("props") or {}
        if n["tipo"] == "titulo":
            partes.append(_p(p["texto"], estilo=f"Heading{nivel(n)}"))
        elif n["tipo"] == "parrafo":
            partes.append(_p(p["texto"]))
        elif n["tipo"] == "tabla":
            partes.append(_tabla(p["filas"]))
        elif n["tipo"] == "tablero":
            partes.append(_p(p.get("titulo", "Tablero"), estilo="Heading2"))
            for c in n["hijos"]:
                hecho = re.match(r"^hecho$", c["props"]["titulo"], re.I)
                partes.append(_p(c["props"]["titulo"], negrita=True) + "".join(_p(f"{'☑' if hecho else '☐'} {k['props']['texto']}") for k in c["hijos"]))
        elif n["tipo"] == "opaco" and p.get("formato") == "docx":
            partes.append(p["xml"])   # tal cual llegó (imagen, ecuación…)
    ns = {}
    for o in _opacos(arbol):
        ns.update(o["props"].get("ns") or {})
    extra = "".join(f' {k}="{x(v)}"' for k, v in ns.items())
    return (f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document {W}{extra}><w:body>{"".join(partes)}'
            '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>')


ESTILOS = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles {W}>
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="es-MX"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
''' + "".join(f'<w:style w:type="paragraph" w:styleId="Heading{n}"><w:name w:val="heading {n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="{b}" w:after="{a}"/><w:outlineLvl w:val="{n - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="{s}"/></w:rPr></w:style>\n'
              for n, b, a, s in [(1, 240, 120, 36), (2, 200, 80, 28), (3, 160, 60, 24)]) + "</w:styles>"


def exportar(arbol):
    # Archivos a los que apuntan los nodos opacos (imágenes…): mismas rutas y mismos rId que en el original.
    refs = {}
    for o in _opacos(arbol):
        refs.update(o["props"].get("partes") or {})
    internas = {resolver("word/document.xml", r["destino"]): r for r in refs.values() if not r.get("externo") and r.get("b64")}
    tipos = "".join(f'<Override PartName="/{x(ruta)}" ContentType="{x(r["contenido"])}"/>' for ruta, r in internas.items() if r.get("contenido"))
    externo = ' TargetMode="External"'
    rels = "".join(f'<Relationship Id="{x(rid)}" Type="{x(r["tipo"])}" Target="{x(r["destino"])}"{externo if r.get("externo") else ""}/>' for rid, r in refs.items())
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' + tipos + "</Types>")
        z.writestr("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
        z.writestr("word/_rels/document.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdRaizEstilos" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' + rels + "</Relationships>")
        z.writestr("word/document.xml", document_xml(arbol))
        z.writestr("word/styles.xml", ESTILOS)
        for ruta, r in internas.items():
            z.writestr(ruta, de_b64(r["b64"]))
    return b.getvalue()


# ------------------------------------------------------------------ abrir
RARO = re.compile(r"<w:drawing\b|<w:pict\b|<w:object\b|<m:oMath|<mc:AlternateContent\b|<w:fldSimple\b|<w:instrText\b")


def _texto(xml):
    partes = re.findall(r"<w:t(?:\s[^>]*)?>([^<]*)</w:t>|(<w:tab/>)|(<w:br/>)", xml)
    return decodificar("".join("\t" if tab else "\n" if br else t for t, tab, br in partes))


def _estilo(xml):
    m = re.search(r'<w:pStyle w:val="([^"]+)"', xml)
    return m[1] if m else ""


def _es_titulo(e, n):
    return bool(re.fullmatch(rf"(Heading|Ttulo|Titulo|Título){n}", e, re.I)) or (n == 1 and bool(re.fullmatch(r"Title|Puesto", e, re.I)))


def _negrita(xml):
    m = re.search(r"<w:rPr>.*?</w:rPr>", xml, re.S)
    return bool(m and re.search(r'<w:b/>|<w:b w:val="(1|true|on)"/>', m[0]))


def _celdas(fila):
    return ["\n".join(_texto(b) for t, b in elementos(interior(c), "p|tbl") if t == "p").strip() for _, c in elementos(interior(fila), "tc")]


def desde_xml(xml, nombre="documento", rels=None, partes=None, tipo_de=None):
    cuerpo = (re.search(r"<w:body>(.*)</w:body>", xml, re.S) or [None, ""])[1]
    raiz_xml = (re.search(r"<w:document\b[^>]*>", xml) or [""])[0]
    rels, partes, tipo_de = rels or {}, partes or {}, tipo_de or (lambda _: None)
    id_ = Ids()
    raiz = {"id": "doc", "tipo": "documento", "props": {"nombre": nombre}, "hijos": []}
    tablero = columna = None
    for etiqueta, b in hijos_directos(cuerpo):
        if etiqueta == "w:sectPr":
            continue   # tamaño de página: Raíz pone el suyo al exportar
        if etiqueta == "w:tbl":
            tablero = None
            filas = [_celdas(f) for _, f in elementos(interior(b), "tr")]
            filas = [f if r == 0 else [numero(v) for v in f] for r, f in enumerate(filas)]
            if filas:
                raiz["hijos"].append({"id": id_("tb"), "tipo": "tabla", "props": {"filas": filas}, "hijos": []})
            continue
        if etiqueta != "w:p" or RARO.search(b):
            tablero = None
            raiz["hijos"].append(opaco_docx(id_("o"), b, raiz_xml, rels, partes, tipo_de))
            continue
        t, e = _texto(b).strip(), _estilo(b)
        if not t:
            continue
        if _es_titulo(e, 1) or _es_titulo(e, 3):
            tablero = None
            props = {"texto": t} | ({"nivel": 3} if _es_titulo(e, 3) else {})
            raiz["hijos"].append({"id": id_("t"), "tipo": "titulo", "props": props, "hijos": []})
        elif _es_titulo(e, 2):
            tablero = {"id": id_("tablero"), "tipo": "tablero", "props": {"titulo": t}, "hijos": []}
            raiz["hijos"].append(tablero); columna = None
        elif tablero and columna and re.match(r"^[☐☑]\s*", t):
            columna["hijos"].append({"id": id_("k"), "tipo": "tarjeta", "props": {"texto": re.sub(r"^[☐☑]\s*", "", t)}, "hijos": []})
        elif tablero and _negrita(b):
            columna = {"id": id_("c"), "tipo": "columna", "props": {"titulo": t}, "hijos": []}
            tablero["hijos"].append(columna)
        else:
            tablero = None
            raiz["hijos"].append({"id": id_("p"), "tipo": "parrafo", "props": {"texto": t}, "hijos": []})
    return tableros_sin_tarjetas(raiz, lambda c: {"id": c["id"], "tipo": "parrafo", "props": {"texto": c["props"]["titulo"]}, "hijos": []})


def importar(datos, nombre="documento"):
    try:
        z = zipfile.ZipFile(io.BytesIO(datos))
    except zipfile.BadZipFile:
        raise ValueError("no es un archivo de Word (.docx) o está dañado")
    nombres = set(z.namelist())
    if "word/document.xml" not in nombres:
        raise ValueError("no es un documento de Word (.docx)")
    leer = lambda n: z.read(n).decode("utf-8") if n in nombres else ""
    partes = {n: z.read(n) for n in nombres if n.startswith("word/") and n != "word/document.xml"}   # lo que puede usar un nodo opaco
    return desde_xml(leer("word/document.xml"), nombre, relaciones(leer("word/_rels/document.xml.rels")), partes, tipos_de_contenido(leer("[Content_Types].xml")))
