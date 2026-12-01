import { test } from "node:test";
import assert from "node:assert/strict";
import { diapositivas, exportar } from "./pptx.js";
import { ejemplo } from "../nucleo/ejemplo.js";

test("pptx: título con sus párrafos, tabla y tablero como gráficas", () => {
  const ds = diapositivas(ejemplo());
  assert.deepEqual(ds.map(d => d.titulo), ["Reporte de ventas de diciembre", "Ventas por semana", "", "Pendientes"]);
  assert.deepEqual(ds[1].barras, [{ etiqueta: "Termo 500 ml", valor: 30 }, { etiqueta: "Termo 1 L", valor: 18 }, { etiqueta: "Taza", valor: 14 }]);
  assert.deepEqual(ds[3].barras.map(b => b.valor), [1, 1, 1]);
});

test("pptx: paquete completo y texto escapado", () => {
  const a = ejemplo();
  a.hijos[0].props.texto = "Ventas <2026> & más";
  const z = exportar(a), s = new TextDecoder().decode(z);
  assert.match(s, /Ventas &lt;2026&gt; &amp; más/);
  // 9 partes fijas (tipos, rels, presentación y sus rels, máster y sus rels, diseño y sus rels, tema) + 2 por diapositiva
  assert.equal(new DataView(z.buffer).getUint16(z.length - 22 + 10, true), 9 + 2 * 4);
});

test("pptx: documento vacío también abre (una diapositiva con el nombre)", () => {
  const z = exportar({ id: "doc", tipo: "documento", props: { nombre: "vacío" }, hijos: [] });
  assert.equal(new DataView(z.buffer).getUint16(z.length - 22 + 10, true), 11);
});
