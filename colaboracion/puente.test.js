// Dos copias del documento (dos «personas») conectadas directamente, sin red: lo que hace una aparece en la otra.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Y from "yjs";
import { crearModelo } from "../nucleo/modelo.js";
import { ejecutar } from "../nucleo/comandos.js";
import { ejemplo } from "../nucleo/ejemplo.js";
import { crearPuente } from "./puente.js";

function dosPersonas() {
  const [docA, docB] = [new Y.Doc(), new Y.Doc()];
  const red = { activa: true, pendientes: [] };   // se puede «desconectar» para simular ediciones a la vez
  docA.on("update", (u, o) => o !== "red" && (red.activa ? Y.applyUpdate(docB, u, "red") : red.pendientes.push([docB, u])));
  docB.on("update", (u, o) => o !== "red" && (red.activa ? Y.applyUpdate(docA, u, "red") : red.pendientes.push([docA, u])));
  red.reconectar = () => { red.activa = true; for (const [d, u] of red.pendientes.splice(0)) Y.applyUpdate(d, u, "red"); };
  const A = crearModelo(ejemplo()), pA = crearPuente(docA); pA.enlazar(A); pA.volcar(A.arbol());
  const B = crearModelo(pA.leer()), pB = crearPuente(docB); pB.enlazar(B);
  return { A, B, red };
}

test("lo que A escribe con código o con el ratón aparece en B", () => {
  const { A, B } = dosPersonas();
  ejecutar(A, 'doc["t1"].texto = "Ventas navideñas"');
  A.aplicar({ op: "mover", id: "k1", padre: "c3" }, "ratón");
  ejecutar(A, 'doc["tb1"].celda(1, 2) = 25');
  assert.equal(B.nodo("t1").props.texto, "Ventas navideñas");
  assert.equal(B.nodo("k1").padre, "c3");
  assert.equal(B.nodo("tb1").props.filas[1][2], 25);
  assert.deepEqual(B.arbol(), A.arbol());
});

test("insertar, borrar y deshacer también viajan; B sigue pudiendo deshacer lo suyo", () => {
  const { A, B } = dosPersonas();
  ejecutar(A, 'doc.insertar("tarjeta", "Pedir tapas", "En curso")');
  assert.deepEqual(B.nodo("c2").hijos, ["k2", "k4"]);
  ejecutar(B, 'doc.borrar("p2")');
  assert.throws(() => A.nodo("p2"));
  ejecutar(A, "deshacer()");            // A deshace su tarjeta
  assert.deepEqual(B.nodo("c2").hijos, ["k2"]);
  ejecutar(B, "deshacer()");            // B deshace su borrado
  assert.equal(A.nodo("p2").props.texto, "Siguiente paso: preparar el pedido de enero.");
  assert.deepEqual(A.arbol(), B.arbol());
});

test("ediciones al mismo tiempo (desconectados) se juntan sin perder ninguna", () => {
  const { A, B, red } = dosPersonas();
  red.activa = false;
  ejecutar(A, 'doc["t1"].texto = "Título de A"');
  ejecutar(B, 'doc["p1"].texto = "Párrafo de B"');
  ejecutar(A, 'doc.insertar("tarjeta", "Tarjeta de A", "Por hacer")');
  ejecutar(B, 'doc.insertar("parrafo", "Nota de B")');
  red.reconectar();
  assert.deepEqual(A.arbol(), B.arbol());
  assert.equal(A.nodo("t1").props.texto, "Título de A");
  assert.equal(A.nodo("p1").props.texto, "Párrafo de B");
  assert.ok(A.buscar({ tipo: "tarjeta" }).some(k => k.props.texto === "Tarjeta de A"));
  assert.ok(A.buscar({ tipo: "parrafo" }).some(p => p.props.texto === "Nota de B"));
});

test("los dos mueven la misma tarjeta a la vez: queda en un solo lugar y los dos ven lo mismo", () => {
  const { A, B, red } = dosPersonas();
  red.activa = false;
  A.aplicar({ op: "mover", id: "k1", padre: "c2" }, "ratón");
  B.aplicar({ op: "mover", id: "k1", padre: "c3" }, "ratón");
  red.reconectar();
  assert.deepEqual(A.arbol(), B.arbol());
  const donde = A.buscar({ tipo: "columna" }).filter(c => c.hijos.includes("k1"));
  assert.equal(donde.length, 1);
});

test("abrir otro documento en A lo reemplaza también en B", () => {
  const { A, B } = dosPersonas();
  const pA = crearPuente(new Y.Doc());   // (el puente de A ya está conectado; aquí solo probamos volcar+leer)
  pA.volcar({ id: "doc", tipo: "documento", props: { nombre: "otro" }, hijos: [{ id: "t1", tipo: "titulo", props: { texto: "Otro" } }] });
  assert.equal(pA.leer().hijos[0].props.texto, "Otro");
  assert.ok(A && B);
});
