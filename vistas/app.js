// Interfaz de Raíz. Todas las vistas LEEN el árbol del núcleo y solo lo cambian con operaciones
// (m.aplicar), igual que el panel de código. Al aplicarse una operación, todo se vuelve a pintar.
import { crearModelo } from "../nucleo/modelo.js";
import { ejecutar, nuevoId } from "../nucleo/comandos.js";
import { ejemplo } from "../nucleo/ejemplo.js";
import * as md from "../adaptadores/markdown.js";
import * as html from "../adaptadores/html.js";
import * as csv from "../adaptadores/csv.js";
import * as texto from "../adaptadores/texto.js";
import * as docx from "../adaptadores/docx.js";
import * as xlsx from "../adaptadores/xlsx.js";
import * as pptx from "../adaptadores/pptx.js";
import * as docxLeer from "../adaptadores/docx-leer.js";
import * as xlsxLeer from "../adaptadores/xlsx-leer.js";
import * as pptxLeer from "../adaptadores/pptx-leer.js";
import { imagen } from "../adaptadores/opaco.js";

const { esc } = html;
const $ = id => document.getElementById(id);
const GUARDADO = "raiz.documento";
const num = v => typeof v === "number";
const suma = f => f.reduce((a, v) => a + (num(v) ? v : 0), 0);
let m, vista = "doc", sel = null, nombre = "ventas";
const ops = [];

// ---------------------------------------------------------------- abrir y guardar
function abrirArbol(arbol, n) {
  m = crearModelo(arbol);
  nombre = n || arbol.props?.nombre || "documento";
  ops.length = 0; sel = null;
  m.alCambiar((op, origen) => {
    if (op.op === "cargar") nombre = m.arbol().props?.nombre || nombre;
    ops.unshift({ op, origen }); ops.length = Math.min(ops.length, 40); guardarLocal(); pintar();
  });
  if (vivo) { vivo.enlazar(m); if (vivo.listo) vivo.volcar(m.arbol()); }   // abrir/nuevo: las demás ventanas también cambian
  guardarLocal(); pintar();
}

// ---------------------------------------------------------------- en vivo (Yjs): varias ventanas del mismo documento
let vivo = null;
async function encenderVivo() {
  try {
    const [{ crearPuente }, { conectarPestanas }] = await Promise.all([import("../colaboracion/puente.js"), import("../colaboracion/pestanas.js")]);
    const p = crearPuente();
    vivo = { ...p, listo: false };
    vivo.enlazar(m);
    conectarPestanas(p.doc, {
      listo: recibido => { if (!recibido && p.vacio()) p.volcar(m.arbol()); vivo.listo = true; },   // solo la primera ventana pone el documento
      pares: n => { $("vivo").textContent = n ? `● En vivo · ${n + 1} ventanas` : "● En vivo · solo esta ventana"; $("vivo").classList.toggle("con", n > 0); },
    });
  } catch (e) {   // sin node_modules (no se corrió npm install) o navegador sin BroadcastChannel: todo lo demás sigue igual
    $("vivo").textContent = "Sin tiempo real (corre npm install)";
    console.warn("Raíz: tiempo real apagado:", e);
  }
}
function guardarLocal() { try { localStorage.setItem(GUARDADO, JSON.stringify({ nombre, arbol: m.arbol() })); } catch { /* sin almacenamiento: sigue funcionando */ } }
function cargarLocal() { try { return JSON.parse(localStorage.getItem(GUARDADO)); } catch { return null; } }
function descargar(archivo, contenido, tipo) {
  const url = URL.createObjectURL(contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo }));
  const a = Object.assign(document.createElement("a"), { href: url, download: archivo });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------------------------------------------------------------- vistas
const editable = (tag, n, prop) => `<${tag} contenteditable="true" data-id="${esc(n.id)}" data-prop="${prop}">${esc(n.props[prop] ?? "")}</${tag}>`;

function tabla(t, clase = "") {
  const [cab, ...filas] = t.props.filas;
  return `<table class="${clase}" data-id="${esc(t.id)}"><thead><tr>${cab.map((c, j) => `<th contenteditable="true" data-celda="0,${j}">${esc(c)}</th>`).join("")}</tr></thead><tbody>${
    filas.map((f, i) => `<tr>${f.map((v, j) => `<td class="${num(v) ? "n" : ""}" contenteditable="true" data-celda="${i + 1},${j}">${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}

function vDoc(r) {
  return `<article class="doc">${r.hijos.map(h => {
    if (h.tipo === "titulo") return editable("h" + Math.min(3, h.props.nivel || 1), h, "texto");
    if (h.tipo === "parrafo") return editable("p", h, "texto");
    if (h.tipo === "tabla") return tabla(h);
    if (h.tipo === "tablero") return `<section data-id="${esc(h.id)}"><h2>${esc(h.props.titulo || "Tablero")}</h2>${h.hijos.map(c =>
      `<b>${esc(c.props.titulo)}</b><ul class="tareas">${c.hijos.map(k => `<li data-id="${esc(k.id)}" class="${/^hecho$/i.test(c.props.titulo) ? "hecha" : ""}">${esc(k.props.texto)}</li>`).join("")}</ul>`).join("")}</section>`;
    if (h.tipo === "opaco") {
      const src = imagen(h);
      return `<figure class="opaco" data-id="${esc(h.id)}">${src ? `<img src="${src}" alt="">` : ""}<figcaption>${esc(h.props.clase || "elemento")} de Word conservado tal cual · #${esc(h.id)}</figcaption></figure>`;
    }
    return "";
  }).join("")}<div class="agregar"><button data-agregar="titulo">+ Título</button><button data-agregar="parrafo">+ Párrafo</button></div></article>`;
}

function vHoja(r) {
  const tablas = r.hijos.filter(h => h.tipo === "tabla");
  if (!tablas.length) return "<p>Este documento no tiene tablas. Abre un .csv o un .md con una tabla.</p>";
  const L = i => String.fromCharCode(65 + i);
  return tablas.map(t => {
    const fl = t.props.filas, cols = fl[0].length;
    const nums = [...Array(cols).keys()].filter(j => fl.slice(1).some(f => num(f[j])));
    const formula = nums.length ? `${L(cols)}2 = SUMA(${L(nums[0])}2:${L(nums.at(-1))}2)` : "sin columnas numéricas";
    return `<h3>${esc(t.props.titulo || t.id)}</h3><div class="fx">${formula} · edita cualquier celda</div>
      <table class="hoja" data-id="${esc(t.id)}"><thead><tr><th></th>${[...Array(cols + 1).keys()].map(j => `<th>${L(j)}</th>`).join("")}</tr></thead><tbody>${
      fl.map((f, i) => `<tr><th>${i + 1}</th>${f.map((v, j) => `<td class="${num(v) ? "n" : ""}" contenteditable="true" data-celda="${i},${j}">${esc(v)}</td>`).join("")}<td class="n">${i ? suma(f) : "Total"}</td></tr>`).join("")}</tbody></table>`;
  }).join("");
}

function vKan(r) {
  const tb = r.hijos.find(h => h.tipo === "tablero");
  if (!tb) return "<p>Este documento no tiene tablero.</p>";
  return `<div class="kan">${tb.hijos.map(c => `<div class="col" data-col="${esc(c.id)}">${editable("h3", c, "titulo")}${
    c.hijos.map(k => `<div class="tarjeta" draggable="true" data-id="${esc(k.id)}">${editable("span", k, "texto")}<small>#${esc(k.id)} · arrástrala</small></div>`).join("")
  }<button data-nueva="${esc(c.id)}">+ Tarjeta</button></div>`).join("")}</div>`;
}

function vDia(r) {   // las mismas diapositivas que salen en el .pptx
  const dentro = d => {
    const max = Math.max(1, ...d.barras.map(b => b.valor));
    return d.textos.map(t => `<p>${esc(t)}</p>`).join("") +
      d.barras.map(b => `<div class="barra-g"><span>${esc(b.etiqueta)}</span><i style="width:${(b.valor / max) * 100}%"></i><b>${b.valor}</b></div>`).join("");
  };
  return `<div class="slides">${pptx.diapositivas(r).map((d, i) => `<div class="slide" data-id="${esc(d.id)}"><h3>${esc(d.titulo)}</h3>${dentro(d)}<span class="num">${i + 1}</span></div>`).join("")}</div>`;
}

const VISTAS = { doc: vDoc, hoja: vHoja, kan: vKan, dia: vDia };

// ---------------------------------------------------------------- paneles
const rama = n => `<li><button data-sel="${esc(n.id)}" class="${sel === n.id ? "sel" : ""}"><span class="id">#${esc(n.id)}</span>${esc(n.tipo)}</button>${
  n.hijos?.length ? `<ul>${n.hijos.map(rama).join("")}</ul>` : ""}</li>`;

function describir(op) {
  if (op.op === "cargar") return "cambios que llegaron de otra ventana";
  if (op.op === "set") return `set ${op.id}.${op.prop}${op.prop === "filas" ? "" : " = " + JSON.stringify(op.valor).slice(0, 40)}`;
  if (op.op === "mover") return `mover ${op.id} → ${op.padre}`;
  if (op.op === "insertar") return `insertar ${op.nodo.id} (${op.nodo.tipo}) en ${op.padre}`;
  return `borrar ${op.id}`;
}

function pintar() {
  const r = m.arbol();
  $("lienzo").innerHTML = VISTAS[vista](r);
  $("arbol").innerHTML = rama(r);
  $("fuente").innerHTML = esc(texto.exportar(r)).replace(/#([\w-]+)/g, '<span class="id" data-sel="$1">#$1</span>');
  $("ops").innerHTML = ops.length ? ops.map(o => `<li><span class="org ${o.origen}">${o.origen}</span>${esc(describir(o.op))}</li>`).join("") : "<li>Aún no hay cambios: edita con el ratón o escribe una línea de código.</li>";
  $("archivo").textContent = nombre + ".raiz";
  $("deshacer").disabled = !m.historial.length;
  marcar();
}
function marcar() { document.querySelectorAll("#lienzo [data-id]").forEach(e => e.classList.toggle("sel-n", e.dataset.id === sel)); }
function seleccionar(id) { sel = id; pintar(); document.querySelector(`#lienzo [data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest" }); }

// ---------------------------------------------------------------- eventos del ratón
document.querySelector(".vistas").addEventListener("click", e => {
  const b = e.target.closest("[data-v]"); if (!b) return;
  location.hash = b.dataset.v;
});
function irA() {   // la vista va en la dirección (#hoja, #kan…): se puede guardar como marcador
  vista = VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : "doc";
  document.querySelectorAll(".vistas button").forEach(x => x.setAttribute("aria-selected", x.dataset.v === vista));
  if (m) pintar();
}
addEventListener("hashchange", irA);
irA();

let antes = "";
const lz = $("lienzo");
lz.addEventListener("focusin", e => { antes = e.target.textContent; });
lz.addEventListener("keydown", e => {
  if (!e.target.isContentEditable) return;
  if (e.key === "Enter") { e.preventDefault(); e.target.blur(); }
  if (e.key === "Escape") { e.target.textContent = antes; e.target.blur(); }
});
lz.addEventListener("focusout", e => {
  const el = e.target, valor = el.textContent.trim();
  if (!el.isContentEditable || valor === antes.trim()) return;
  if (el.dataset.prop) return m.aplicar({ op: "set", id: el.dataset.id, prop: el.dataset.prop, valor }, "ratón");
  if (el.dataset.celda) {
    const id = el.closest("table").dataset.id, [f, c] = el.dataset.celda.split(",").map(Number);
    const filas = m.nodo(id).props.filas.map(r => [...r]);
    filas[f][c] = f > 0 && valor !== "" && !isNaN(valor) ? Number(valor) : valor;
    m.aplicar({ op: "set", id, prop: "filas", valor: filas }, "ratón");
  }
});
lz.addEventListener("click", e => {
  const ag = e.target.closest("[data-agregar]");
  if (ag) {
    const tipo = ag.dataset.agregar, raiz = m.arbol();
    const pos = raiz.hijos.findIndex(h => h.tipo === "tablero");
    return m.aplicar({ op: "insertar", padre: raiz.id, pos: pos < 0 ? undefined : pos,
      nodo: { id: nuevoId(m, tipo === "titulo" ? "t" : "p"), tipo, props: { texto: tipo === "titulo" ? "Título nuevo" : "Párrafo nuevo" } } }, "ratón");
  }
  const nv = e.target.closest("[data-nueva]");
  if (nv) return m.aplicar({ op: "insertar", padre: nv.dataset.nueva, nodo: { id: nuevoId(m, "k"), tipo: "tarjeta", props: { texto: "Tarjeta nueva" } } }, "ratón");
  const n = e.target.closest("[data-id]");
  if (n && !e.target.isContentEditable) { sel = n.dataset.id; marcar(); $("arbol").innerHTML = rama(m.arbol()); }
});
// arrastrar tarjetas entre columnas
lz.addEventListener("dragstart", e => { const t = e.target.closest(".tarjeta"); if (t) e.dataTransfer.setData("text/plain", t.dataset.id); });
lz.addEventListener("dragover", e => { const c = e.target.closest(".col"); if (c) { e.preventDefault(); c.classList.add("sobre"); } });
lz.addEventListener("dragleave", e => e.target.closest(".col")?.classList.remove("sobre"));
lz.addEventListener("drop", e => {
  const c = e.target.closest(".col"), id = e.dataTransfer.getData("text/plain");
  if (!c || !id) return;
  e.preventDefault();
  m.aplicar({ op: "mover", id, padre: c.dataset.col }, "ratón");
});

$("arbol").addEventListener("click", e => { const b = e.target.closest("[data-sel]"); if (b) seleccionar(b.dataset.sel); });
$("fuente").addEventListener("click", e => { const b = e.target.closest("[data-sel]"); if (b) seleccionar(b.dataset.sel); });

// ---------------------------------------------------------------- código
const EJEMPLOS = ['doc["k1"].mover("Hecho")', 'doc["t1"].texto = "Ventas navideñas"', 'doc["tb1"].celda(1, 2) = 25',
  'doc.insertar("parrafo", "Nota nueva")', 'doc.insertar("tarjeta", "Pedir tapas", "Por hacer")', 'doc.borrar("p2")', "deshacer()"];
$("ejemplos").innerHTML = EJEMPLOS.map(x => `<button type="button">${esc(x)}</button>`).join("");
$("ejemplos").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { $("linea").value = b.textContent; $("linea").focus(); } });
$("cmd").addEventListener("submit", e => {
  e.preventDefault();
  try { ejecutar(m, $("linea").value); $("error").textContent = ""; }
  catch (err) { $("error").textContent = err.message; }
});

// ---------------------------------------------------------------- barra
$("deshacer").addEventListener("click", () => m.deshacer());
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.target.isContentEditable && e.target.tagName !== "INPUT") { e.preventDefault(); m.deshacer(); }
});
$("guardar").addEventListener("click", () => descargar(nombre + ".raiz", JSON.stringify(m.arbol(), null, 2), "application/json"));
$("exportar").addEventListener("change", e => {
  const f = e.target.value, r = m.arbol();
  e.target.value = "";
  if (f === "md") descargar(nombre + ".md", md.exportar(r), "text/markdown");
  if (f === "html") descargar(nombre + ".html", html.exportar(r), "text/html");
  if (f === "pptx") descargar(nombre + ".pptx", new Blob([pptx.exportar(r)], { type: pptx.TIPO }));
  if (f === "xlsx") descargar(nombre + ".xlsx", new Blob([xlsx.exportar(r)], { type: xlsx.TIPO }));
  if (f === "docx") descargar(nombre + ".docx", new Blob([docx.exportar(r)], { type: docx.TIPO }));
  if (f === "raiz") descargar(nombre + ".raiz", JSON.stringify(r, null, 2), "application/json");
  if (f === "csv") {
    const tablas = csv.exportar(r);
    if (!tablas.length) $("error").textContent = "Este documento no tiene tablas para CSV.";
    tablas.forEach(t => descargar(`${nombre}-${t.id}.csv`, "﻿" + t.csv, "text/csv"));   // BOM: Excel lee bien los acentos
  }
});
$("abrir").addEventListener("change", async e => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  const base = f.name.replace(/\.[^.]+$/, "");
  try {
    const binario = /\.(docx|xlsx|pptx)$/i.test(f.name), t = binario ? null : await f.text();
    if (/\.docx$/i.test(f.name)) abrirArbol(await docxLeer.importar(new Uint8Array(await f.arrayBuffer()), base), base);
    else if (/\.xlsx$/i.test(f.name)) abrirArbol(await xlsxLeer.importar(new Uint8Array(await f.arrayBuffer()), base), base);
    else if (/\.pptx$/i.test(f.name)) abrirArbol(await pptxLeer.importar(new Uint8Array(await f.arrayBuffer()), base), base);
    else if (/\.md$/i.test(f.name)) abrirArbol(md.importar(t, base), base);
    else if (/\.csv$/i.test(f.name)) abrirArbol({ id: "doc", tipo: "documento", props: { nombre: base }, hijos: [{ id: "tb1", tipo: "tabla", props: { titulo: base, filas: csv.importarTabla(t.replace(/^﻿/, "")) } }] }, base);
    else {
      const a = JSON.parse(t);
      if (!a || !a.id || !a.tipo || !Array.isArray(a.hijos)) throw new Error("no es un documento de Raíz");
      abrirArbol(a, base);
    }
    $("error").textContent = "";
  } catch (err) { $("error").textContent = `No pude abrir ${f.name}: ${err.message}`; }
});
$("nuevo").addEventListener("click", () => {
  if (!confirm("¿Empezar un documento nuevo? El actual se pierde si no lo guardaste.")) return;
  abrirArbol({ id: "doc", tipo: "documento", props: { nombre: "nuevo" }, hijos: [
    { id: "t1", tipo: "titulo", props: { texto: "Documento nuevo" } },
    { id: "p1", tipo: "parrafo", props: { texto: "Escribe aquí." } },
    { id: "tablero", tipo: "tablero", props: { titulo: "Pendientes" }, hijos: ["Por hacer", "En curso", "Hecho"].map((t, i) => ({ id: "c" + (i + 1), tipo: "columna", props: { titulo: t }, hijos: [] })) },
  ] }, "nuevo");
});

// ---------------------------------------------------------------- arranque: lo último que editaste, o el ejemplo
const previo = cargarLocal();
try { abrirArbol(previo?.arbol || ejemplo(), previo?.nombre); }
catch { abrirArbol(ejemplo()); }
encenderVivo();
