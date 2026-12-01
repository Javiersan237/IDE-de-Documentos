"""La interfaz de Raíz en Flet: un programa de escritorio nativo (Flutter), sin páginas web.

Todas las vistas LEEN el árbol del núcleo y solo lo cambian con operaciones (self.m.aplicar), igual que el panel de
código. Al aplicarse una operación se repinta todo. Lo último que editaste se guarda solo.
"""
import json
import os
import re
from pathlib import Path

import flet as ft

from raiz.adaptadores import docx, html, markdown as md, pptx, tablas_csv, texto, xlsx
from raiz.adaptadores.comun import numero, suma
from raiz.adaptadores.opaco import imagen_bytes
from raiz.nucleo.comandos import ejecutar, nuevo_id
from raiz.nucleo.ejemplo import ejemplo
from raiz.nucleo.modelo import ErrorRaiz, Modelo

AQUI = Path(__file__).resolve().parent
DATOS = Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".config") / "Raiz"
ULTIMO, RESPALDO = DATOS / "ultimo.raiz", DATOS / "respaldo.raiz"
C = {"fondo": "#10191e", "panel": "#1a2830", "borde": "#2c3d47", "tinta": "#eef2f4", "suave": "#9fb0ba", "rojo": "#ff5a4e",
     "pizarra": "#6fb0cf", "tarjeta": "#14232c", "morado": "#7a5bb5", "verde": "#4caf7a"}
MONO, SERIF = "Consolas", "Georgia"
VISTAS = [("doc", "Documento"), ("hoja", "Hoja"), ("kan", "Kanban"), ("dia", "Diapositivas")]
EJEMPLOS = ['doc["k1"].mover("Hecho")', 'doc["t1"].texto = "Ventas navideñas"', 'doc["tb1"].celda(1, 2) = 25',
            'doc.insertar("parrafo", "Nota nueva")', 'doc.insertar("tarjeta", "Pedir tapas", "Por hacer")', 'doc.borrar("p2")', "deshacer()"]
ABRIBLES = ["raiz", "json", "md", "csv", "docx", "xlsx", "pptx"]
COLOR_ORIGEN = {"ratón": C["panel"], "código": C["pizarra"], "deshacer": C["rojo"], "remoto": C["morado"]}


def txt(v, size=14, color=None, weight=None, font=None, **kw):
    return ft.Text(str(v), size=size, color=color or C["tinta"], weight=weight, font_family=font, **kw)


def boton(etiqueta, al_tocar, activo=False, chico=False, tip=None):
    return ft.Container(txt(etiqueta, 12 if chico else 13.5, C["fondo"] if activo else C["tinta"], ft.FontWeight.W_600, font=MONO if chico else None),
                        padding=ft.Padding(8, 5, 8, 5) if chico else ft.Padding(12, 8, 12, 8), border_radius=6, tooltip=tip,
                        border=ft.Border.all(1, C["tinta"] if activo else C["borde"]), bgcolor=C["tinta"] if activo else None, on_click=al_tocar)


def describir(op):
    o = op.get("op")
    if o == "cargar":
        return "cambios que llegaron de otra ventana"
    if o == "set":
        return f'set {op["id"]}.{op["prop"]}' + ("" if op["prop"] == "filas" else " = " + json.dumps(op["valor"], ensure_ascii=False)[:40])
    if o == "mover":
        return f'mover {op["id"]} → {op["padre"]}'
    if o == "insertar":
        return f'insertar {op["nodo"]["id"]} ({op["nodo"]["tipo"]}) en {op["padre"]}'
    return f'borrar {op["id"]}'


def en_bucle(metodo):
    """Corre el método en el bucle de Flet: el núcleo, pycrdt y la red viven en un solo hilo, así nunca chocan."""
    def envuelto(self, *args, **kw):
        async def correr():
            metodo(self, *args, **kw)
        self.page.run_task(correr)
    return envuelto


class App:
    def __init__(self, page: ft.Page):
        self.page, self.sel, self.ops, self.nombre = page, None, [], "ventas"
        self.puente, self.red, self.vivo_listo = None, None, False
        self.vista = os.environ.get("RAIZ_VISTA") if os.environ.get("RAIZ_VISTA") in dict(VISTAS) else "doc"
        page.title = "Raíz · IDE de documentos"
        page.bgcolor, page.padding, page.theme_mode = C["fondo"], 0, ft.ThemeMode.DARK
        page.window.width, page.window.height = 1440, 900
        page.window.min_width, page.window.min_height = 1000, 640
        page.window.icon = str(AQUI / "icono.ico")
        self.picker = ft.FilePicker()
        page.services.append(self.picker)

        self.c_vistas = ft.Row(spacing=6)
        self.c_archivo = txt("", 13, C["suave"])
        self.c_vivo = txt("Conectando…", 12.5, C["suave"])
        self.c_lienzo = ft.Column(scroll=ft.ScrollMode.AUTO, expand=True, spacing=12, horizontal_alignment=ft.CrossAxisAlignment.STRETCH)
        self.c_arbol = ft.Column(scroll=ft.ScrollMode.AUTO, spacing=0, expand=True)
        self.c_fuente = ft.Text("", font_family=MONO, size=12.5, color=C["tinta"], selectable=True)
        self.c_linea = ft.TextField(hint_text=EJEMPLOS[0], text_style=ft.TextStyle(font_family=MONO, size=13), dense=True, expand=True,
                                    border_color=C["borde"], focused_border_color=C["pizarra"], on_submit=lambda e: self.correr())
        self.c_error = txt("", 12.5, C["rojo"])
        self.c_ops = ft.Column(scroll=ft.ScrollMode.AUTO, spacing=2, expand=True)

        exportar = ft.PopupMenuButton(
            content=ft.Container(txt("Exportar ▾", 13.5, weight=ft.FontWeight.W_600), padding=ft.Padding(12, 8, 12, 8), border_radius=6, border=ft.Border.all(1, C["borde"])),
            items=[ft.PopupMenuItem(content=t, on_click=lambda e, f=f: page.run_task(self.exportar, f)) for f, t in
                   [("docx", "Word (.docx)"), ("xlsx", "Excel (.xlsx)"), ("pptx", "PowerPoint (.pptx)"), ("md", "Markdown (.md)"), ("html", "Página web (.html)"), ("csv", "Tablas (.csv)")]])
        barra = ft.Container(ft.Row([txt("Raíz", 21, weight=ft.FontWeight.W_700, font=SERIF), self.c_archivo, self.c_vivo, ft.Container(width=10), self.c_vistas, ft.Container(expand=True),
                                     boton("Deshacer", lambda e: self.deshacer()), boton("Abrir", lambda e: page.run_task(self.abrir)),
                                     boton("Guardar", lambda e: page.run_task(self.guardar)), exportar, boton("Nuevo", lambda e: self.nuevo())],
                                    spacing=10, vertical_alignment=ft.CrossAxisAlignment.CENTER),
                             padding=ft.Padding(14, 10, 14, 10), border=ft.Border(bottom=ft.BorderSide(1, C["borde"])))
        titulo = lambda t: txt(t, 12.5, C["suave"], ft.FontWeight.W_600)
        izq = ft.Container(ft.Column([titulo("Árbol de nodos"), self.c_arbol], spacing=8), width=210, padding=12, border=ft.Border(right=ft.BorderSide(1, C["borde"])))
        centro = ft.Column([ft.Container(self.c_lienzo, padding=ft.Padding(26, 18, 26, 18), expand=True),
                            ft.Container(ft.Column([titulo("Operaciones (la misma, venga del ratón o del código)"), self.c_ops], spacing=6), height=150,
                                         padding=ft.Padding(14, 10, 14, 10), border=ft.Border(top=ft.BorderSide(1, C["borde"])))], expand=True, spacing=0,
                           horizontal_alignment=ft.CrossAxisAlignment.STRETCH)
        der = ft.Container(ft.Column([
            titulo("El documento como código"),
            ft.Container(ft.Column([self.c_fuente], scroll=ft.ScrollMode.AUTO, expand=True), bgcolor=C["panel"], padding=10, border_radius=6, expand=True),
            ft.Row([self.c_linea, boton("Ejecutar", lambda e: self.correr())], spacing=6),
            ft.Row([boton(x, lambda e, x=x: self.poner_linea(x), chico=True) for x in EJEMPLOS], wrap=True, spacing=4, run_spacing=4),
            self.c_error], spacing=8), width=390, padding=12, border=ft.Border(left=ft.BorderSide(1, C["borde"])))
        page.add(ft.Column([barra, ft.Row([izq, centro, der], expand=True, spacing=0, vertical_alignment=ft.CrossAxisAlignment.STRETCH)], expand=True, spacing=0))

        previo = self.leer_ultimo()
        try:
            self.abrir_arbol(previo["arbol"] if previo else ejemplo(), previo.get("nombre") if previo else None)
        except Exception:
            self.abrir_arbol(ejemplo())
        page.run_task(self.encender_vivo)

    # ------------------------------------------------------------ en vivo: varias ventanas del mismo documento
    async def encender_vivo(self):
        """Puente con pycrdt + red local entre ventanas. Todo corre en el bucle de Flet (un solo hilo: sin choques)."""
        try:
            from raiz.colaboracion.puente import Puente
            from raiz.colaboracion.red import Red
        except ImportError:   # pycrdt no instalado: todo lo demás funciona igual
            self.c_vivo.value = "Sin tiempo real (falta pycrdt: corre instalar.ps1)"
            return self.page.update()
        self.puente = Puente()
        self.puente.enlazar(self.m)

        def listo(recibido):
            if not recibido and self.puente.vacio():
                self.puente.volcar(self.m.arbol())   # somos la primera ventana: nuestro documento es el de todas
            self.vivo_listo = True

        def pares(n):
            self.c_vivo.value = f"● En vivo · {n + 1} ventanas" if n else "● En vivo · solo esta ventana"
            self.c_vivo.color = C["pizarra"] if n else C["suave"]
            self.page.update()
        self.red = Red(self.puente, listo=listo, pares=pares)
        await self.red.iniciar()

    # ------------------------------------------------------------ documento
    def abrir_arbol(self, arbol, nombre=None):
        self.m = Modelo(arbol)
        self.nombre = nombre or (arbol.get("props") or {}).get("nombre") or "documento"
        self.ops, self.sel = [], None
        self.m.al_cambiar(self.al_cambiar)
        if self.puente:   # abrir o «Nuevo»: las demás ventanas también cambian
            self.puente.enlazar(self.m)
            if self.vivo_listo:
                self.puente.volcar(self.m.arbol())
        self.guardar_ultimo()
        self.pintar()

    def al_cambiar(self, op, origen):
        if op["op"] == "cargar":
            self.nombre = (self.m.arbol().get("props") or {}).get("nombre") or self.nombre
        self.ops.insert(0, (op, origen))
        del self.ops[40:]
        self.guardar_ultimo()
        self.pintar()

    def guardar_ultimo(self, ruta=ULTIMO):
        try:
            DATOS.mkdir(parents=True, exist_ok=True)
            ruta.write_text(json.dumps({"nombre": self.nombre, "arbol": self.m.arbol()}, ensure_ascii=False), encoding="utf-8")
        except OSError:
            pass   # sin dónde guardar: todo lo demás sigue funcionando

    @staticmethod
    def leer_ultimo():
        try:
            return json.loads(ULTIMO.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None

    def aplicar(self, op):
        try:
            self.m.aplicar(op, "ratón")
            self.c_error.value = ""
        except ErrorRaiz as e:
            self.aviso(str(e))

    @en_bucle
    def fijar(self, id_, prop, valor):
        if (self.m.nodo(id_)["props"].get(prop) or "") != valor:
            self.aplicar({"op": "set", "id": id_, "prop": prop, "valor": valor})

    @en_bucle
    def fijar_celda(self, id_, f, c, valor):
        filas = [list(r) for r in self.m.nodo(id_)["props"]["filas"]]
        nuevo = numero(valor) if f > 0 else valor
        if filas[f][c] != nuevo:
            filas[f][c] = nuevo
            self.aplicar({"op": "set", "id": id_, "prop": "filas", "valor": filas})

    @en_bucle
    def agregar(self, tipo):
        r = self.m.arbol()
        pos = next((i for i, h in enumerate(r["hijos"]) if h["tipo"] == "tablero"), None)
        self.aplicar({"op": "insertar", "padre": r["id"], "pos": pos,
                      "nodo": {"id": nuevo_id(self.m, "t" if tipo == "titulo" else "p"), "tipo": tipo, "props": {"texto": "Título nuevo" if tipo == "titulo" else "Párrafo nuevo"}}})

    @en_bucle
    def nueva_tarjeta(self, columna):
        self.aplicar({"op": "insertar", "padre": columna, "nodo": {"id": nuevo_id(self.m, "k"), "tipo": "tarjeta", "props": {"texto": "Tarjeta nueva"}}})

    @en_bucle
    def mover(self, tarjeta, columna):
        if tarjeta and self.m.nodo(tarjeta)["padre"] != columna:
            self.aplicar({"op": "mover", "id": tarjeta, "padre": columna})

    def aviso(self, texto_, ok=False):
        self.c_error.value, self.c_error.color = texto_, C["verde"] if ok else C["rojo"]
        self.page.update()

    # ------------------------------------------------------------ piezas de las vistas
    def editable(self, n, prop, size, weight=None, font=None, multilinea=False):
        return ft.TextField(value=str(n["props"].get(prop, "")), multiline=multilinea, border=ft.InputBorder.NONE, dense=True,
                            text_style=ft.TextStyle(size=size, weight=weight, font_family=font, color=C["tinta"]), content_padding=ft.Padding(4, 2, 4, 2),
                            on_blur=lambda e, i=n["id"]: self.fijar(i, prop, e.control.value),
                            on_submit=None if multilinea else (lambda e, i=n["id"]: self.fijar(i, prop, e.control.value)))

    def marco(self, n_id, contenido, **kw):
        return ft.Container(contenido, border=ft.Border.all(2, C["rojo"]) if self.sel == n_id else None, border_radius=4, **kw)

    def rejilla(self, t, letras=False, total=False):
        filas = t["props"]["filas"]
        celda = lambda f, c, v: ft.Container(ft.TextField(
            value=str(v), dense=True, border=ft.InputBorder.NONE, content_padding=ft.Padding(6, 4, 6, 4),
            text_align=ft.TextAlign.RIGHT if f > 0 and isinstance(v, (int, float)) else ft.TextAlign.LEFT,
            text_style=ft.TextStyle(size=14, weight=ft.FontWeight.W_700 if f == 0 else None, color=C["tinta"]),
            on_blur=lambda e: self.fijar_celda(t["id"], f, c, e.control.value), on_submit=lambda e: self.fijar_celda(t["id"], f, c, e.control.value)),
            width=140, border=ft.Border.all(1, C["borde"]), bgcolor=C["panel"] if f == 0 else None)
        fijo = lambda s, ancho=140, fondo=None: ft.Container(txt(s, 13, C["suave"], ft.FontWeight.W_600), width=ancho, padding=ft.Padding(6, 6, 6, 6),
                                                              border=ft.Border.all(1, C["borde"]), bgcolor=fondo, alignment=ft.Alignment(0, 0))
        columnas = max(len(f) for f in filas)
        renglones = []
        if letras:
            renglones.append(ft.Row([fijo("", 40, C["panel"])] + [fijo(chr(65 + j), 140, C["panel"]) for j in range(columnas + (1 if total else 0))], spacing=0))
        for f, fila in enumerate(filas):
            r = ([fijo(f + 1, 40, C["panel"])] if letras else []) + [celda(f, c, v) for c, v in enumerate(fila)]
            if total:
                r.append(fijo("Total" if f == 0 else suma(fila)))
            renglones.append(ft.Row(r, spacing=0))
        return self.marco(t["id"], ft.Column(renglones, spacing=0), on_click=lambda e: self.elegir(t["id"]))

    # ------------------------------------------------------------ vistas
    def v_doc(self, r):
        out = []
        for h in r["hijos"]:
            p = h["props"]
            if h["tipo"] == "titulo":
                niv = min(3, max(1, int(p.get("nivel") or 1)))
                out.append(self.marco(h["id"], self.editable(h, "texto", {1: 30, 2: 22, 3: 17}[niv], ft.FontWeight.W_700, SERIF if niv < 3 else None)))
            elif h["tipo"] == "parrafo":
                out.append(self.marco(h["id"], self.editable(h, "texto", 15, multilinea=True)))
            elif h["tipo"] == "tabla":
                out.append(ft.Row([self.rejilla(h)], scroll=ft.ScrollMode.AUTO))
            elif h["tipo"] == "tablero":
                filas = [txt(p.get("titulo", "Tablero"), 13, C["suave"], ft.FontWeight.W_600)]
                for c in h["hijos"]:
                    hecho = re.fullmatch(r"hecho", c["props"]["titulo"], re.I)
                    filas.append(txt(c["props"]["titulo"], 14, weight=ft.FontWeight.W_700))
                    filas += [txt(("☑ " if hecho else "☐ ") + k["props"]["texto"], 14) for k in c["hijos"]]
                out.append(self.marco(h["id"], ft.Column(filas, spacing=4), on_click=lambda e, i=h["id"]: self.elegir(i)))
            elif h["tipo"] == "opaco":
                img = imagen_bytes(h)
                partes = ([ft.Image(src=img[1], height=260, fit=ft.BoxFit.CONTAIN)] if img else []) + \
                         [txt(f'{p.get("clase", "elemento")} de Word conservado tal cual · #{h["id"]}', 12.5, C["suave"])]
                out.append(self.marco(h["id"], ft.Container(ft.Column(partes, spacing=6), padding=10, bgcolor=C["panel"], border_radius=6)))
        out.append(ft.Row([boton("+ Título", lambda e: self.agregar("titulo")), boton("+ Párrafo", lambda e: self.agregar("parrafo"))], spacing=8))
        return out

    def v_hoja(self, r):
        tablas = [h for h in r["hijos"] if h["tipo"] == "tabla"]
        if not tablas:
            return [txt("Este documento no tiene tablas. Abre un .csv, un .xlsx o un .md con una tabla.", 15, C["suave"])]
        out = []
        for t in tablas:
            cols = max(len(f) for f in t["props"]["filas"])
            nums = [j for j in range(cols) if any(isinstance(f[j], (int, float)) for f in t["props"]["filas"][1:] if j < len(f))]
            formula = f"{chr(65 + cols)}2 = SUMA({chr(65 + nums[0])}2:{chr(65 + nums[-1])}2)" if nums else "sin columnas numéricas"
            out += [txt(t["props"].get("titulo") or t["id"], 17, weight=ft.FontWeight.W_700),
                    ft.Container(txt(f"{formula} · edita cualquier celda (Enter o clic fuera guarda)", 12.5, font=MONO), bgcolor=C["panel"], padding=8, border_radius=4),
                    ft.Row([self.rejilla(t, letras=True, total=True)], scroll=ft.ScrollMode.AUTO)]
        return out

    def v_kan(self, r):
        tb = next((h for h in r["hijos"] if h["tipo"] == "tablero"), None)
        if not tb:
            return [txt("Este documento no tiene tablero.", 15, C["suave"])]
        columnas = []
        for i, c in enumerate(tb["hijos"]):
            vecinos = tb["hijos"]
            tarjetas = []
            for k in c["hijos"]:
                tarjeta = ft.Container(ft.Column([
                    self.editable(k, "texto", 14, multilinea=True),
                    ft.Row([txt(f"#{k['id']}", 11.5, C["suave"], font=MONO), ft.Container(expand=True),
                            *([boton("◀", lambda e, k=k["id"], d=vecinos[i - 1]["id"]: self.mover(k, d), chico=True, tip="A la columna anterior")] if i > 0 else []),
                            *([boton("▶", lambda e, k=k["id"], d=vecinos[i + 1]["id"]: self.mover(k, d), chico=True, tip="A la siguiente columna")] if i < len(vecinos) - 1 else [])])],
                    spacing=4), bgcolor=C["tarjeta"], padding=10, border_radius=6,
                    border=ft.Border.all(2, C["rojo"]) if self.sel == k["id"] else ft.Border.all(1, C["borde"]))
                tarjetas.append(ft.Draggable(group="tarjeta", data=k["id"], content=tarjeta,
                                             content_feedback=ft.Container(txt(k["props"]["texto"], 14), bgcolor=C["tarjeta"], padding=10, border_radius=6, width=220, opacity=0.9)))
            contenido = ft.Container(ft.Column([self.editable(c, "titulo", 15, ft.FontWeight.W_700), *tarjetas,
                                                boton("+ Tarjeta", lambda e, cid=c["id"]: self.nueva_tarjeta(cid))],
                                               spacing=8), bgcolor=C["panel"], padding=10, border_radius=8, width=230)
            columnas.append(ft.DragTarget(group="tarjeta", content=contenido, on_accept=lambda e, cid=c["id"]: self.mover(e.src.data, cid)))
        return [txt("Arrastra las tarjetas entre columnas (o usa ◀ ▶). El texto se edita ahí mismo.", 12.5, C["suave"]),
                ft.Row(columnas, spacing=12, vertical_alignment=ft.CrossAxisAlignment.START, scroll=ft.ScrollMode.AUTO)]

    def v_dia(self, r):
        hojas = []
        for i, d in enumerate(pptx.diapositivas(r)):
            maximo = max([1] + [b["valor"] for b in d["barras"]])
            cuerpo = [txt(d["titulo"], 19, weight=ft.FontWeight.W_700, font=SERIF)] + [txt(t, 13.5, C["suave"]) for t in d["textos"]]
            cuerpo += [ft.Row([ft.Container(txt(b["etiqueta"], 12.5), width=110), ft.Container(width=max(2, 150 * b["valor"] / maximo), height=12, bgcolor=C["pizarra"]),
                               txt(b["valor"], 12.5, weight=ft.FontWeight.W_700)], spacing=8) for b in d["barras"]]
            hojas.append(self.marco(d["id"], ft.Container(ft.Stack([ft.Column(cuerpo, spacing=6, alignment=ft.MainAxisAlignment.CENTER),
                                                                     ft.Container(txt(i + 1, 11.5, C["suave"]), right=4, bottom=2)]),
                                                          width=360, height=203, padding=16, bgcolor=C["tarjeta"], border=ft.Border.all(1, C["borde"])),
                                    on_click=lambda e, s=d["id"]: self.elegir(s)))
        return [txt("Lo que ves aquí es lo que sale al exportar a PowerPoint.", 12.5, C["suave"]), ft.Row(hojas, wrap=True, spacing=16, run_spacing=16)]

    # ------------------------------------------------------------ paneles
    def rama(self, n, nivel=0):
        fila = ft.Container(ft.Row([txt(f"#{n['id']}", 12.5, C["rojo"], font=MONO), txt(n["tipo"], 13)], spacing=6),
                            padding=ft.Padding(4 + nivel * 12, 5, 4, 5), border_radius=4, bgcolor=C["panel"] if self.sel == n["id"] else None,
                            on_click=lambda e, i=n["id"]: self.elegir(i))
        return [fila] + [x for h in n["hijos"] for x in self.rama(h, nivel + 1)]

    def pintar(self):
        r = self.m.arbol()
        self.c_vistas.controls = [boton(t, lambda e, v=v: self.cambiar_vista(v), activo=v == self.vista) for v, t in VISTAS]
        self.c_lienzo.controls = {"doc": self.v_doc, "hoja": self.v_hoja, "kan": self.v_kan, "dia": self.v_dia}[self.vista](r)
        self.c_arbol.controls = self.rama(r)
        self.c_fuente.value = texto.exportar(r)
        self.c_ops.controls = [ft.Row([ft.Container(txt(o, 11, weight=ft.FontWeight.W_600), bgcolor=COLOR_ORIGEN.get(o, C["panel"]), padding=ft.Padding(6, 1, 6, 1), width=78,
                                                    alignment=ft.Alignment(0, 0)), txt(describir(op), 12, font=MONO)], spacing=8) for op, o in self.ops] \
            or [txt("Aún no hay cambios: edita con el ratón o escribe una línea de código.", 12.5, C["suave"])]
        self.c_archivo.value = f"{self.nombre}.raiz"
        self.page.update()

    def cambiar_vista(self, v):
        self.vista = v
        self.pintar()

    def elegir(self, id_):
        self.sel = id_
        self.pintar()

    def poner_linea(self, x):
        self.c_linea.value = x
        self.page.update()

    @en_bucle
    def correr(self):
        try:
            ejecutar(self.m, self.c_linea.value or "")
            self.c_error.value = ""
            self.page.update()
        except ErrorRaiz as e:
            self.aviso(str(e))

    @en_bucle
    def deshacer(self):
        if not self.m.deshacer():
            self.aviso("No hay nada que deshacer.")

    @en_bucle
    def nuevo(self):
        self.guardar_ultimo(RESPALDO)
        self.abrir_arbol({"id": "doc", "tipo": "documento", "props": {"nombre": "nuevo"}, "hijos": [
            {"id": "t1", "tipo": "titulo", "props": {"texto": "Documento nuevo"}},
            {"id": "p1", "tipo": "parrafo", "props": {"texto": "Escribe aquí."}},
            {"id": "tablero", "tipo": "tablero", "props": {"titulo": "Pendientes"}, "hijos": [
                {"id": f"c{i + 1}", "tipo": "columna", "props": {"titulo": t}, "hijos": []} for i, t in enumerate(["Por hacer", "En curso", "Hecho"])]}]}, "nuevo")
        self.aviso(f"Documento nuevo. El anterior quedó en {RESPALDO}", ok=True)

    # ------------------------------------------------------------ archivos
    async def abrir(self):
        archivos = await self.picker.pick_files(dialog_title="Abrir en Raíz", file_type=ft.FilePickerFileType.CUSTOM, allowed_extensions=ABRIBLES)
        if not archivos or not getattr(archivos[0], "path", None):
            return
        ruta = Path(archivos[0].path)
        ext, base = ruta.suffix.lower().lstrip("."), ruta.stem
        try:
            datos = ruta.read_bytes()
            if ext == "docx":
                arbol = docx.importar(datos, base)
            elif ext == "xlsx":
                arbol = xlsx.importar(datos, base)
            elif ext == "pptx":
                arbol = pptx.importar(datos, base)
            elif ext == "md":
                arbol = md.importar(datos.decode("utf-8-sig"), base)
            elif ext == "csv":
                arbol = {"id": "doc", "tipo": "documento", "props": {"nombre": base}, "hijos": [
                    {"id": "tb1", "tipo": "tabla", "props": {"titulo": base, "filas": tablas_csv.importar_tabla(datos.decode("utf-8-sig"))}, "hijos": []}]}
            else:
                arbol = json.loads(datos.decode("utf-8"))
                if not isinstance(arbol, dict) or not {"id", "tipo", "hijos"} <= set(arbol):
                    raise ValueError("no es un documento de Raíz")
            self.abrir_arbol(arbol, base)
            self.aviso(f"Abierto: {ruta.name}", ok=True)
        except (OSError, ValueError, ErrorRaiz, UnicodeDecodeError) as e:
            self.aviso(f"No pude abrir {ruta.name}: {e}")

    async def pedir_destino(self, ext):
        ruta = await self.picker.save_file(dialog_title="Guardar como", file_name=f"{self.nombre}.{ext}",
                                           file_type=ft.FilePickerFileType.CUSTOM, allowed_extensions=[ext])
        if not ruta:
            return None
        ruta = Path(ruta)
        return ruta if ruta.suffix.lower() == f".{ext}" else ruta.with_name(ruta.name + f".{ext}")

    async def guardar(self):
        ruta = await self.pedir_destino("raiz")
        if ruta:
            try:
                ruta.write_text(json.dumps(self.m.arbol(), ensure_ascii=False, indent=2), encoding="utf-8")
                self.nombre = ruta.stem
                self.guardar_ultimo()
                self.pintar()
                self.aviso(f"Guardado: {ruta}", ok=True)
            except OSError as e:
                self.aviso(f"No pude guardar: {e}")

    async def exportar(self, fmt):
        r = self.m.arbol()
        if fmt == "csv" and not any(h["tipo"] == "tabla" for h in r["hijos"]):
            return self.aviso("Este documento no tiene tablas para CSV.")
        ruta = await self.pedir_destino(fmt)
        if not ruta:
            return
        try:
            if fmt == "csv":
                tablas = tablas_csv.exportar(r)
                for i, (id_, contenido) in enumerate(tablas):
                    destino = ruta if len(tablas) == 1 else ruta.with_name(f"{ruta.stem}-{id_}.csv")
                    destino.write_text("﻿" + contenido, encoding="utf-8", newline="")   # BOM: Excel lee bien los acentos
            else:
                datos = {"docx": docx.exportar, "xlsx": xlsx.exportar, "pptx": pptx.exportar}.get(fmt)
                if datos:
                    ruta.write_bytes(datos(r))
                else:
                    ruta.write_text({"md": md.exportar, "html": html.exportar}[fmt](r), encoding="utf-8")
            self.aviso(f"Exportado: {ruta}", ok=True)
        except OSError as e:
            self.aviso(f"No pude exportar: {e}")


def main(page: ft.Page):
    App(page)
