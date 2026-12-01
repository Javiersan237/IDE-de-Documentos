"""«Nodos opacos»: lo que Raíz todavía no sabe editar (imágenes, ecuaciones, índices, controles…) se guarda TAL CUAL
— su XML, los prefijos de nombres que usa y los archivos a los que apunta (p. ej. word/media/image1.png) — y al exportar
al mismo formato se vuelve a escribir igual. Así abrir y guardar no borra nada."""
import base64
import re

from .xmlutil import resolver

a_b64 = lambda b: base64.b64encode(b).decode("ascii")
de_b64 = base64.b64decode


def tipos_de_contenido(xml):
    """[Content_Types].xml -> función ruta -> tipo de contenido"""
    por_ext = {m[0].lower(): m[1] for m in re.findall(r'<Default\b[^>]*Extension="([^"]+)"[^>]*ContentType="([^"]+)"', xml or "")}
    por_ruta = dict(re.findall(r'<Override\b[^>]*PartName="([^"]+)"[^>]*ContentType="([^"]+)"', xml or ""))
    return lambda ruta: por_ruta.get("/" + ruta) or por_ext.get(ruta.rsplit(".", 1)[-1].lower())


def clase(xml):
    """Qué es, para mostrarlo en las vistas."""
    if re.search(r"<w:drawing\b|<w:pict\b|<v:imagedata\b", xml):
        return "imagen"
    if "<m:oMath" in xml:
        return "ecuación"
    if re.search(r"<w:sdt\b", xml):
        return "índice" if 'docPartGallery w:val="Table of Contents"' in xml else "control de contenido"
    if re.search(r"<w:object\b", xml):
        return "objeto incrustado"
    m = re.match(r"<([\w.-]+:[\w.-]+)", xml)
    return m[1] if m else "elemento"


def opaco_docx(id_, xml, raiz_xml, rels, partes, tipo_de):
    """Nodo opaco de Word. raiz_xml: la etiqueta <w:document …> original (de ahí salen los xmlns)."""
    prefijos = {a or b for a, b in re.findall(r"</?([\w.-]+):|\s([\w.-]+):[\w.-]+=", xml)}
    ns = {f"xmlns:{p}": uri for p, uri in re.findall(r'\sxmlns:([\w.-]+)="([^"]*)"', raiz_xml) if p in prefijos and p != "w"}
    refs = {}
    for rid in re.findall(r'\sr:(?:id|embed|link|pict|dm|lo|qs|cs)="([^"]+)"', xml):
        r = rels.get(rid)
        if not r or rid in refs:
            continue
        if r["externo"]:
            refs[rid] = {"tipo": r["tipo"], "destino": r["destino"], "externo": True}
            continue
        ruta = resolver("word/document.xml", r["destino"])
        if ruta in partes:
            refs[rid] = {"tipo": r["tipo"], "destino": r["destino"], "contenido": tipo_de(ruta), "b64": a_b64(partes[ruta])}
    return {"id": id_, "tipo": "opaco", "props": {"formato": "docx", "clase": clase(xml), "xml": xml, "ns": ns, "partes": refs}, "hijos": []}


def imagen_bytes(n):
    """(tipo, bytes) de la primera imagen de un nodo opaco, o None."""
    for p in ((n.get("props") or {}).get("partes") or {}).values():
        if p.get("b64") and re.fullmatch(r"image/(png|jpe?g|gif|bmp|webp)", p.get("contenido") or ""):
            return p["contenido"], de_b64(p["b64"])
    return None


def imagen(n):
    """La primera imagen como data: URI (para HTML)."""
    for p in ((n.get("props") or {}).get("partes") or {}).values():
        if p.get("b64") and re.fullmatch(r"image/(png|jpe?g|gif|bmp|svg\+xml|webp)", p.get("contenido") or ""):
            return f"data:{p['contenido']};base64,{p['b64']}"
    return None
