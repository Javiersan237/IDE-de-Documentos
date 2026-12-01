"""PowerPoint (.pptx) sin librerías.

Exportar: cada título abre una diapositiva con los párrafos que le siguen; cada tabla y el tablero tienen su propia
diapositiva con una gráfica de barras dibujada con formas nativas. diapositivas() también la usa la vista
«Diapositivas» de la app: lo que ves es lo que se exporta.
Abrir: en orden, el título de cada diapositiva -> titulo, cada renglón de los demás cuadros -> parrafo, tablas -> tabla.
"""
import io
import re
import zipfile
from xml.sax.saxutils import escape

from .comun import Ids, numero, suma
from .xmlutil import atributo, decodificar, relaciones, resolver

TIPO = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
x = lambda s: escape(str(s), {'"': "&quot;"})


def diapositivas(arbol):
    lista, cur = [], None
    for h in arbol["hijos"]:
        p = h.get("props") or {}
        if h["tipo"] == "titulo":
            cur = {"id": h["id"], "titulo": p["texto"], "textos": [], "barras": []}
            lista.append(cur)
        elif h["tipo"] == "tabla":
            lista.append({"id": h["id"], "titulo": p.get("titulo") or "Tabla", "textos": [], "barras": [{"etiqueta": str(f[0]), "valor": suma(f)} for f in p["filas"][1:]]})
            cur = None
        elif h["tipo"] == "tablero":
            lista.append({"id": h["id"], "titulo": p.get("titulo") or "Tablero", "textos": [], "barras": [{"etiqueta": c["props"]["titulo"], "valor": len(c["hijos"])} for c in h["hijos"]]})
            cur = None
        elif h["tipo"] == "parrafo":
            if cur is None:
                cur = {"id": h["id"], "titulo": "", "textos": [], "barras": []}
                lista.append(cur)
            cur["textos"].append(p["texto"])
    return lista


NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/"
VACIO = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>'
W, H, M = 12192000, 6858000, 609600   # 16:9, margen de media pulgada (EMU)


def _rels(lista):
    return XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + "".join(
        f'<Relationship Id="{i}" Type="{REL}{t}" Target="{d}"/>' for i, t, d in lista) + "</Relationships>"


def _slide(d):
    sig = [2]

    def caja(x0, y0, cx, cy, parrafos, relleno=None):
        n = sig[0]; sig[0] += 1
        negrita, texto_caja = ' b="1"', ' txBox="1"'
        pars = "".join(f'<a:p><a:r><a:rPr lang="es-MX" sz="{sz}"{negrita if b else ""}><a:solidFill><a:srgbClr val="{color}"/></a:solidFill></a:rPr><a:t>{x(t)}</a:t></a:r></a:p>'
                       for t, sz, b, color in (parrafos or [("", 2000, False, "121212")]))
        fondo = f'<a:solidFill><a:srgbClr val="{relleno}"/></a:solidFill><a:ln><a:noFill/></a:ln>' if relleno else "<a:noFill/>"
        return (f'<p:sp><p:nvSpPr><p:cNvPr id="{n}" name="Forma {n}"/><p:cNvSpPr{"" if relleno else texto_caja}/><p:nvPr/></p:nvSpPr>'
                f'<p:spPr><a:xfrm><a:off x="{round(x0)}" y="{round(y0)}"/><a:ext cx="{max(1, round(cx))}" cy="{round(cy)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>{fondo}</p:spPr>'
                f'<p:txBody><a:bodyPr wrap="square" anchor="ctr" lIns="0" rIns="0"/><a:lstStyle/>{pars}</p:txBody></p:sp>')

    formas = caja(M, 457200, W - 2 * M, 1143000, [(d["titulo"], 3600, True, "121212")])
    if d["textos"]:
        formas += caja(M, 1828800, W - 2 * M, 4114800, [(t, 2400, False, "55606A") for t in d["textos"]])
    if d["barras"]:
        maximo = max([1] + [b["valor"] for b in d["barras"]])
        alto = min(685800, 4114800 / len(d["barras"]))
        x0 = M + 2895600
        largo = W - x0 - M - 1066800
        for i, b in enumerate(d["barras"]):
            y = 1828800 + i * alto
            formas += caja(M, y, 2743200, alto, [(b["etiqueta"], 1800, False, "121212")])
            formas += caja(x0, y + alto * 0.2, b["valor"] / maximo * largo, alto * 0.6, [], relleno="2E6F8E")
            formas += caja(x0 + b["valor"] / maximo * largo + 76200, y, 990600, alto, [(str(b["valor"]), 1800, True, "121212")])
    return f'{XML}<p:sld {NS}><p:cSld><p:spTree>{VACIO}{formas}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>'


TEMA = (XML + '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Raíz"><a:themeElements><a:clrScheme name="Raíz">'
        '<a:dk1><a:srgbClr val="121212"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1A2830"/></a:dk2><a:lt2><a:srgbClr val="E3ECF0"/></a:lt2>'
        + "".join(f'<a:accent{i + 1}><a:srgbClr val="{c}"/></a:accent{i + 1}>' for i, c in enumerate(["2E6F8E", "E3120B", "55606A", "9FB0BA", "1A2830", "CFD8DD"]))
        + '<a:hlink><a:srgbClr val="2E6F8E"/></a:hlink><a:folHlink><a:srgbClr val="55606A"/></a:folHlink></a:clrScheme>'
        '<a:fontScheme name="Raíz"><a:majorFont><a:latin typeface="Georgia"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>'
        '<a:fmtScheme name="Raíz"><a:fillStyleLst>' + '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>' * 3 + '</a:fillStyleLst><a:lnStyleLst>'
        + '<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>' * 3 + "</a:lnStyleLst><a:effectStyleLst>" + "<a:effectStyle><a:effectLst/></a:effectStyle>" * 3
        + "</a:effectStyleLst><a:bgFillStyleLst>" + '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>' * 3 + "</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>")


def exportar(arbol):
    ds = diapositivas(arbol) or [{"id": "vacia", "titulo": (arbol.get("props") or {}).get("nombre", "Documento"), "textos": [], "barras": []}]
    ct = "application/vnd.openxmlformats-officedocument.presentationml."
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
                   f'<Override PartName="/ppt/presentation.xml" ContentType="{ct}presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="{ct}slideMaster+xml"/>'
                   f'<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="{ct}slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>'
                   + "".join(f'<Override PartName="/ppt/slides/slide{i + 1}.xml" ContentType="{ct}slide+xml"/>' for i in range(len(ds))) + "</Types>")
        z.writestr("_rels/.rels", _rels([("rId1", "officeDocument", "ppt/presentation.xml")]))
        z.writestr("ppt/presentation.xml", f'{XML}<p:presentation {NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>'
                   + "".join(f'<p:sldId id="{256 + i}" r:id="rId{i + 3}"/>' for i in range(len(ds))) + f'</p:sldIdLst><p:sldSz cx="{W}" cy="{H}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>')
        z.writestr("ppt/_rels/presentation.xml.rels", _rels([("rId1", "slideMaster", "slideMasters/slideMaster1.xml"), ("rId2", "theme", "theme/theme1.xml")]
                                                            + [(f"rId{i + 3}", "slide", f"slides/slide{i + 1}.xml") for i in range(len(ds))]))
        z.writestr("ppt/slideMasters/slideMaster1.xml", f'{XML}<p:sldMaster {NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>{VACIO}</p:spTree></p:cSld>'
                   '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>'
                   '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>')
        z.writestr("ppt/slideMasters/_rels/slideMaster1.xml.rels", _rels([("rId1", "slideLayout", "../slideLayouts/slideLayout1.xml"), ("rId2", "theme", "../theme/theme1.xml")]))
        z.writestr("ppt/slideLayouts/slideLayout1.xml", f'{XML}<p:sldLayout {NS} type="blank" preserve="1"><p:cSld name="En blanco"><p:spTree>{VACIO}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>')
        z.writestr("ppt/slideLayouts/_rels/slideLayout1.xml.rels", _rels([("rId1", "slideMaster", "../slideMasters/slideMaster1.xml")]))
        z.writestr("ppt/theme/theme1.xml", TEMA)
        for i, d in enumerate(ds):
            z.writestr(f"ppt/slides/slide{i + 1}.xml", _slide(d))
            z.writestr(f"ppt/slides/_rels/slide{i + 1}.xml.rels", _rels([("rId1", "slideLayout", "../slideLayouts/slideLayout1.xml")]))
    return b.getvalue()


# ------------------------------------------------------------------ abrir
def _renglones(xml):
    out = []
    for p in re.findall(r"<a:p\b[^>]*>.*?</a:p>|<a:p/>", xml, re.S):
        t = decodificar("".join(re.findall(r"<a:t>([^<]*)</a:t>", p))).strip()
        if t:
            out.append(t)
    return out


def leer_diapositiva(xml):
    titulo, resto = None, []
    for f in re.findall(r"<p:sp\b.*?</p:sp>|<p:graphicFrame\b.*?</p:graphicFrame>", xml, re.S):
        if f.startswith("<p:graphicFrame"):
            filas = [["\n".join(_renglones(tc)) for tc in re.findall(r"<a:tc\b.*?</a:tc>|<a:tc/>", tr, re.S)] for tr in re.findall(r"<a:tr\b.*?</a:tr>", f, re.S)]
            if filas:
                resto.append(("tabla", [r if i == 0 else [numero(v) for v in r] for i, r in enumerate(filas)]))
            continue
        lineas = _renglones(f)
        if not lineas:
            continue
        ph = re.search(r"<p:ph\b[^>]*>", f)
        if titulo is None and ph and re.search(r'type="(title|ctrTitle)"', ph[0]):
            titulo = " ".join(lineas)
        else:
            resto.append(("texto", lineas))
    if titulo is None and resto and resto[0][0] == "texto":
        titulo = " ".join(resto.pop(0)[1])
    return titulo, resto


def importar(datos, nombre="presentacion"):
    try:
        z = zipfile.ZipFile(io.BytesIO(datos))
    except zipfile.BadZipFile:
        raise ValueError("no es un archivo de PowerPoint (.pptx) o está dañado")
    nombres = set(z.namelist())
    leer = lambda n: z.read(n).decode("utf-8") if n in nombres else ""
    pres = leer("ppt/presentation.xml")
    if not pres:
        raise ValueError("no es una presentación de PowerPoint (.pptx)")
    rels = relaciones(leer("ppt/_rels/presentation.xml.rels"))
    id_ = Ids()
    raiz = {"id": "doc", "tipo": "documento", "props": {"nombre": nombre}, "hijos": []}
    for s in re.findall(r"<p:sldId\b[^>]*>", pres):
        destino = (rels.get(atributo(s, "r:id")) or {}).get("destino")
        if not destino:
            continue
        titulo, resto = leer_diapositiva(leer(resolver("ppt/presentation.xml", destino)))
        if titulo:
            raiz["hijos"].append({"id": id_("t"), "tipo": "titulo", "props": {"texto": titulo}, "hijos": []})
        for tipo, contenido in resto:
            if tipo == "tabla":
                raiz["hijos"].append({"id": id_("tb"), "tipo": "tabla", "props": {"titulo": titulo or "Tabla", "filas": contenido}, "hijos": []})
            else:
                raiz["hijos"] += [{"id": id_("p"), "tipo": "parrafo", "props": {"texto": l}, "hijos": []} for l in contenido]
    if not raiz["hijos"]:
        raise ValueError("la presentación no tiene texto")
    return raiz
