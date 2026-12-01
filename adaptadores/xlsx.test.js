import { test } from "node:test";
import assert from "node:assert/strict";
import { hojas, exportar } from "./xlsx.js";
import { ejemplo } from "../nucleo/ejemplo.js";

test("xlsx: una hoja por tabla y otra para el tablero", () => {
  const hs = hojas(ejemplo());
  assert.deepEqual(hs.map(h => h.nombre), ["Ventas por semana", "Pendientes"]);
  assert.deepEqual(hs[1].filas[0], ["Por hacer", "En curso", "Hecho"]);
});

test("xlsx: nombres de hoja válidos y sin repetirse", () => {
  const a = { id: "doc", tipo: "documento", props: {}, hijos: [
    { id: "tb1", tipo: "tabla", props: { titulo: "Ventas: [enero]/febrero", filas: [["a"], [1]] } },
    { id: "tb2", tipo: "tabla", props: { titulo: "ventas  [enero] febrero", filas: [["a"], [1]] } } ] };
  const [h1, h2] = hojas(a).map(h => h.nombre);
  assert.ok(![..."[]:*?/\\"].some(c => (h1 + h2).includes(c)) && h1.length <= 31 && h2.length <= 31);
  assert.notEqual(h1.toLowerCase(), h2.toLowerCase());
});

test("xlsx: fórmula de total y el paquete completo", () => {
  const z = exportar(ejemplo()), s = new TextDecoder().decode(z);
  assert.match(s, /<f>SUM\(B2:C2\)<\/f>/);
  assert.match(s, /fullCalcOnLoad="1"/);
  assert.equal(new DataView(z.buffer).getUint16(z.length - 22 + 10, true), 7);   // 5 partes fijas + 2 hojas
});
