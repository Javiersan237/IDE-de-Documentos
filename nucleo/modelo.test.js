// Pruebas del núcleo: `node --test` desde la carpeta Raiz.
import { test } from "node:test";
import assert from "node:assert/strict";
import { crearModelo } from "./modelo.js";

const ejemplo = () => crearModelo({
  id: "doc", tipo: "documento", hijos: [
    { id: "t1", tipo: "titulo", props: { texto: "Ventas" } },
    { id: "tablero", tipo: "tablero", hijos: [
      { id: "porHacer", tipo: "columna", hijos: [{ id: "k1", tipo: "tarjeta", props: { texto: "Grabar termos" } }] },
      { id: "hecho", tipo: "columna" },
    ] },
  ],
});

test("set cambia una propiedad y deshacer la regresa", () => {
  const m = ejemplo();
  m.aplicar({ op: "set", id: "t1", prop: "texto", valor: "Ventas de diciembre" });
  assert.equal(m.nodo("t1").props.texto, "Ventas de diciembre");
  m.deshacer();
  assert.equal(m.nodo("t1").props.texto, "Ventas");
});

test("mover una tarjeta de columna (lo mismo con ratón o código) y deshacer", () => {
  const m = ejemplo();
  m.aplicar({ op: "mover", id: "k1", padre: "hecho" }, "ratón");
  assert.deepEqual(m.nodo("hecho").hijos, ["k1"]);
  assert.equal(m.historial.at(-1).origen, "ratón");
  m.deshacer();
  assert.deepEqual(m.nodo("porHacer").hijos, ["k1"]);
});

test("borrar y deshacer devuelve el nodo completo en su lugar", () => {
  const m = ejemplo();
  const antes = JSON.stringify(m.arbol());
  m.aplicar({ op: "borrar", id: "tablero" });
  assert.throws(() => m.nodo("k1"));
  m.deshacer();
  assert.equal(JSON.stringify(m.arbol()), antes);
});

test("insertar, IDs repetidos y avisar a las vistas", () => {
  const m = ejemplo();
  const vistos = [];
  m.alCambiar((op, origen) => vistos.push(`${op.op}:${origen}`));
  m.aplicar({ op: "insertar", padre: "doc", nodo: { id: "p1", tipo: "parrafo", props: { texto: "Hola" } }, pos: 1 });
  assert.deepEqual(m.nodo("doc").hijos, ["t1", "p1", "tablero"]);
  assert.throws(() => m.aplicar({ op: "insertar", padre: "doc", nodo: { id: "p1", tipo: "parrafo" } }), /repetido/);
  assert.deepEqual(vistos, ["insertar:código"]);
  assert.equal(m.buscar({ tipo: "tarjeta" }).length, 1);
});
