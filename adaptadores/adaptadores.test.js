import { test } from "node:test";
import assert from "node:assert/strict";
import { ejemplo } from "../nucleo/ejemplo.js";
import * as md from "./markdown.js";
import * as html from "./html.js";
import * as csv from "./csv.js";
import * as texto from "./texto.js";

test("Markdown: exporta título, tabla con números a la derecha y tareas", () => {
  const s = md.exportar(ejemplo());
  assert.match(s, /^# Reporte de ventas de diciembre\n/);
  assert.match(s, /\| Producto \| Semana 1 \| Semana 2 \|\n\|---\|---:\|---:\|/);
  assert.match(s, /### Hecho\n- \[x\] Cotizar material/);
  assert.match(s, /### Por hacer\n- \[ \] Grabar 10 termos/);
});

test("Markdown: ida y vuelta sin perder nada", () => {
  const s = md.exportar(ejemplo());
  const de_vuelta = md.importar(s, "ventas");
  assert.equal(md.exportar(de_vuelta), s);
  const tabla = de_vuelta.hijos.find(n => n.tipo === "tabla");
  assert.deepEqual(tabla.props.filas, ejemplo().hijos[2].props.filas);
});

test("Markdown: barra vertical dentro de una celda", () => {
  const a = { id: "doc", tipo: "documento", props: {}, hijos: [{ id: "tb1", tipo: "tabla", props: { filas: [["a|b", "c"], ["x", 1]] } }] };
  assert.deepEqual(md.importar(md.exportar(a)).hijos[0].props.filas, [["a|b", "c"], ["x", 1]]);
});

test("HTML: conserva los ID y escapa el texto", () => {
  const a = ejemplo();
  a.hijos[1].props.texto = '<script>alert("x")</script>';
  const s = html.exportar(a);
  assert.match(s, /<h1 id="t1">Reporte de ventas/);
  assert.match(s, /<li id="k1">Grabar 10 termos<\/li>/);
  assert.ok(!s.includes("<script>alert"));
});

test("CSV: comillas, comas y saltos de línea de ida y vuelta", () => {
  const filas = [["Producto", "Nota"], ['Termo "Pro"', "rojo, azul"], ["Taza", "línea 1\nlínea 2"], ["Vaso", 3]];
  assert.deepEqual(csv.importarTabla(csv.exportarTabla(filas)), filas);
  assert.equal(csv.exportar(ejemplo())[0].id, "tb1");
});

test("Código: el documento como texto con sus #id", () => {
  const s = texto.exportar(ejemplo());
  assert.match(s, /^documento "ventas" \{/);
  assert.match(s, /titulo #t1 "Reporte de ventas de diciembre"/);
  assert.match(s, /\["Termo 500 ml", 12, 18\],/);
  assert.match(s, /columna #c3 "Hecho" \{\n {6}tarjeta #k3 "Cotizar material"/);
});
