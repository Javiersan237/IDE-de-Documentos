"""Excel (.xlsx) sin librerías.

Exportar: una hoja por tabla (encabezado en negritas y columna Total con fórmulas =SUMA reales que Excel calcula al
abrir) y una hoja para el tablero. Abrir: cada hoja con datos es una tabla; de las fórmulas se toma el último valor
que Excel calculó. Las columnas derivadas (solo fórmulas: sin valor guardado, o llamadas «Total») se omiten para no
sumar doble.
"""
import io
import re
import zipfile
from xml.sax.saxutils import escape

from .xmlutil import atributo, decodificar, relaciones, resolver

TIPO = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
x = lambda s: escape(str(s), {'"': "&quot;"})
es_num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)


def letra(i):
    return (letra(i // 26 - 1) if i >= 26 else "") + chr(65 + i % 26)


def _celda(ref, v, estilo=0):
    if v is None or v == "":
        return ""
    s = f' s="{estilo}"' if estilo else ""
    return f'<c r="{ref}"{s}><v>{v}</v></c>' if es_num(v) else f'<c r="{ref}"{s} t="inlineStr"><is><t xml:space="preserve">{x(v)}</t></is></c>'


def _hoja(filas, total):
    cols = max(len(f) for f in filas)
    nums = [j for j in range(cols) if any(j < len(f) and es_num(f[j]) for f in filas[1:])]
    con_total = total and nums
    filas_xml = []
    for i, f in enumerate(filas):
        r = i + 1
        c = "".join(_celda(f"{letra(j)}{r}", v, 1 if i == 0 else 0) for j, v in enumerate(f))
        if con_total:
            c += _celda(f"{letra(cols)}{r}", "Total", 1) if i == 0 else f'<c r="{letra(cols)}{r}"><f>SUM({letra(nums[0])}{r}:{letra(nums[-1])}{r})</f></c>'
        filas_xml.append(f'<row r="{r}">{c}</row>')
    return (f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet {NS}><cols><col min="1" max="{cols + 1}" width="18" customWidth="1"/></cols>'
            f'<sheetData>{"".join(filas_xml)}</sheetData></worksheet>')


def _nombres(lista):
    """Nombres de hoja válidos: máximo 31 caracteres, sin []:*?/\\ y sin repetirse."""
    usados, out = set(), []
    for n in lista:
        base = re.sub(r"[\[\]:*?/\\]", " ", str(n)).strip()[:31] or "Hoja"
        nombre, k = base, 2
        while nombre.lower() in usados:
            nombre, k = f"{base[:28]} {k}", k + 1
        usados.add(nombre.lower())
        out.append(nombre)
    return out


def hojas(arbol):
    lista = [{"nombre": t["props"].get("titulo") or t["id"], "filas": t["props"]["filas"], "total": True} for t in arbol["hijos"] if t["tipo"] == "tabla"]
    tb = next((n for n in arbol["hijos"] if n["tipo"] == "tablero"), None)
    if tb:
        largo = max([len(c["hijos"]) for c in tb["hijos"]] + [0])
        filas = [[c["props"]["titulo"] for c in tb["hijos"]]] + [[c["hijos"][i]["props"]["texto"] if i < len(c["hijos"]) else "" for c in tb["hijos"]] for i in range(largo)]
        lista.append({"nombre": tb["props"].get("titulo") or "Tablero", "filas": filas, "total": False})
    if not lista:
        lista.append({"nombre": "Documento", "filas": [["Contenido"]] + [[n["props"]["texto"]] for n in arbol["hijos"] if (n.get("props") or {}).get("texto")], "total": False})
    for h, n in zip(lista, _nombres([h["nombre"] for h in lista])):
        h["nombre"] = n
    return lista


def exportar(arbol):
    hs = hojas(arbol)
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
                   + "".join(f'<Override PartName="/xl/worksheets/sheet{i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' for i in range(len(hs))) + "</Types>")
        z.writestr("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        z.writestr("xl/workbook.xml", f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook {NS}><sheets>'
                   + "".join(f'<sheet name="{x(h["nombre"])}" sheetId="{i + 1}" r:id="rId{i + 1}"/>' for i, h in enumerate(hs)) + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>')
        z.writestr("xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                   + "".join(f'<Relationship Id="rId{i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{i + 1}.xml"/>' for i in range(len(hs)))
                   + f'<Relationship Id="rId{len(hs) + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')
        z.writestr("xl/styles.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>')
        for i, h in enumerate(hs):
            z.writestr(f"xl/worksheets/sheet{i + 1}.xml", _hoja(h["filas"], h["total"]))
    return b.getvalue()


# ------------------------------------------------------------------ abrir
def _columna(ref):
    n = 0
    for ch in re.sub(r"\d+", "", ref):
        n = n * 26 + ord(ch) - 64
    return n - 1


def _textos(xml):
    return decodificar("".join(re.findall(r"<t(?:\s[^>]*)?>([^<]*)</t>", xml)))


def leer_hoja(xml, compartidos=()):
    filas, formulas = {}, []      # formulas: (fila, col, tiene_valor)
    for fila in re.findall(r"<row\b[^>]*>.*?</row>|<row\b[^>]*/>", xml, re.S):
        r = int(atributo(re.match(r"<row\b[^>]*>", fila)[0], "r")) - 1
        for c in re.findall(r"<c\b[^>]*/>|<c\b[^>]*>.*?</c>", fila, re.S):
            abre = re.match(r"<c\b[^>]*>", c)[0]
            j, tipo = _columna(atributo(abre, "r")), atributo(abre, "t")
            m = re.search(r"<v>([^<]*)</v>", c)
            v = m[1] if m else None
            if tipo == "s":
                valor = compartidos[int(v)] if v is not None and int(v) < len(compartidos) else ""
            elif tipo == "inlineStr":
                valor = _textos((re.search(r"<is>.*?</is>", c, re.S) or [""])[0])
            elif tipo == "b":
                valor = "VERDADERO" if v == "1" else "FALSO"
            elif tipo in ("str", "e"):
                valor = decodificar(v) if v is not None else ""
            else:
                valor = "" if v in (None, "") else (int(float(v)) if float(v).is_integer() and "." not in v and "E" not in v.upper() else float(v))
            if "<f" in c:
                formulas.append((r, j, v is not None))
            filas.setdefault(r, {})[j] = valor
    if not filas:
        return []
    ancho = max(max(f) for f in filas.values()) + 1
    tabla = [[filas.get(r, {}).get(j, "") for j in range(ancho)] for r in range(max(filas) + 1)]
    tabla = [f for f in tabla if any(v != "" for v in f)]
    cab = tabla[0] if tabla else []
    derivadas = []
    for j in range(ancho):
        de_esta = [(r, c, valor) for r, c, valor in formulas if c == j and r > 0]
        con_valor = sum(1 for f in tabla[1:] if f[j] != "")   # celdas vacías no cuentan
        if de_esta and len(de_esta) >= con_valor and (all(not v for _, _, v in de_esta) or re.fullmatch(r"total", str(cab[j]).strip(), re.I)):
            derivadas.append(j)
    return [[v for j, v in enumerate(f) if j not in derivadas] for f in tabla]


def importar(datos, nombre="libro"):
    try:
        z = zipfile.ZipFile(io.BytesIO(datos))
    except zipfile.BadZipFile:
        raise ValueError("no es un archivo de Excel (.xlsx) o está dañado")
    nombres = set(z.namelist())
    leer = lambda n: z.read(n).decode("utf-8") if n in nombres else ""
    libro = leer("xl/workbook.xml")
    if not libro:
        raise ValueError("no es un libro de Excel (.xlsx)")
    rels = relaciones(leer("xl/_rels/workbook.xml.rels"))
    compartidos = [_textos(si) for si in re.findall(r"<si>.*?</si>", leer("xl/sharedStrings.xml"), re.S)]
    raiz = {"id": "doc", "tipo": "documento", "props": {"nombre": nombre}, "hijos": []}
    for hoja in re.findall(r"<sheet\b[^>]*>", libro):
        destino = (rels.get(atributo(hoja, "r:id")) or {}).get("destino")
        if not destino:
            continue
        filas = leer_hoja(leer(resolver("xl/workbook.xml", destino)), compartidos)
        if filas:
            raiz["hijos"].append({"id": f"tb{len(raiz['hijos']) + 1}", "tipo": "tabla", "props": {"titulo": atributo(hoja, "name"), "filas": filas}, "hijos": []})
    if not raiz["hijos"]:
        raise ValueError("el libro no tiene datos")
    return raiz
