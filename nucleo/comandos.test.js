import { test } from "node:test";
import assert from "node:assert/strict";
import { crearModelo } from "./modelo.js";
import { ejecutar, traducir } from "./comandos.js";
import { ejemplo } from "./ejemplo.js";

test("texto, con comillas escapadas", () => {
  const m = crearModelo(ejemplo());
  ejecutar(m, 'doc["t1"].texto = "Ventas \\"navideñas\\""');
  assert.equal(m.nodo("t1").props.texto, 'Ventas "navideñas"');
  assert.equal(m.historial.at(-1).origen, "código");
});

test("celda numérica y de texto, y deshacer()", () => {
  const m = crearModelo(ejemplo());
  ejecutar(m, 'doc["tb1"].celda(1, 2) = 25');
  ejecutar(m, 'doc["tb1"].celda(3, 0) = "Taza grande"');
  assert.equal(m.nodo("tb1").props.filas[1][2], 25);
  assert.equal(m.nodo("tb1").props.filas[3][0], "Taza grande");
  ejecutar(m, "deshacer()");
  ejecutar(m, "deshacer()");
  assert.equal(m.nodo("tb1").props.filas[1][2], 18);
});

test("mover tarjeta por nombre de columna", () => {
  const m = crearModelo(ejemplo());
  ejecutar(m, 'doc["k1"].mover("Hecho")');
  assert.equal(m.nodo("k1").padre, "c3");
  assert.throws(() => ejecutar(m, 'doc["k1"].mover("Archivado")'), /No hay columna/);
});

test("insertar párrafo antes del tablero, tarjeta en su columna, y borrar", () => {
  const m = crearModelo(ejemplo());
  ejecutar(m, 'doc.insertar("parrafo", "Nota final")');
  assert.deepEqual(m.nodo("doc").hijos, ["t1", "p1", "tb1", "p2", "p3", "tablero"]);
  ejecutar(m, 'doc.insertar("tarjeta", "Pedir tapas", "En curso")');
  assert.deepEqual(m.nodo("c2").hijos, ["k2", "k4"]);
  ejecutar(m, 'doc.borrar("p3")');
  assert.throws(() => m.nodo("p3"));
});

test("errores claros y sin cambiar nada", () => {
  const m = crearModelo(ejemplo());
  const antes = JSON.stringify(m.arbol());
  assert.throws(() => traducir(m, 'doc["tb1"].texto = "x"'), /no tiene texto/);
  assert.throws(() => traducir(m, 'doc["tb1"].celda(9, 9) = 1'), /no tiene la celda/);
  assert.throws(() => traducir(m, 'doc["zz"].texto = "x"'), /No existe/);
  assert.throws(() => traducir(m, "rm -rf /"), /No entendí/);
  assert.throws(() => ejecutar(m, 'doc.borrar("doc")'), /raíz/);
  assert.equal(JSON.stringify(m.arbol()), antes);
});
