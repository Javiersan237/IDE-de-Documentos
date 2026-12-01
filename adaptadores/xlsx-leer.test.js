import { test } from "node:test";
import assert from "node:assert/strict";
import { importar, leerHoja } from "./xlsx-leer.js";
import * as xlsx from "./xlsx.js";
import { ejemplo } from "../nucleo/ejemplo.js";

test("Excel de ida y vuelta: la tabla regresa igual (sin la columna Total, que es derivada)", async () => {
  const a = await importar(xlsx.exportar(ejemplo()), "ventas");
  assert.equal(a.hijos[0].props.titulo, "Ventas por semana");
  assert.deepEqual(a.hijos[0].props.filas, ejemplo().hijos[2].props.filas);
  assert.deepEqual(a.hijos[1].props.filas[0], ["Por hacer", "En curso", "Hecho"]);   // el tablero llega como tabla
});

test("Excel escrito por Excel: textos compartidos, celdas vacías, fórmulas con valor y booleanos", () => {
  const xml = `<worksheet><sheetData>
    <row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>
    <row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>3.5</v></c><c r="C2"><f>B2*2</f><v>7</v></c></row>
    <row r="4"><c r="A4" t="inlineStr"><is><t>Luz &amp; agua</t></is></c><c r="C4" t="b"><v>1</v></c></row>
  </sheetData></worksheet>`;
  assert.deepEqual(leerHoja(xml, ["Concepto", "Doble", "Renta"]), [
    ["Concepto", "", "Doble"],
    ["Renta", 3.5, 7],
    ["Luz & agua", "", "VERDADERO"],
  ]);
});

test("columna AA y error claro si no es Excel", async () => {
  assert.deepEqual(leerHoja('<row r="1"><c r="AA1"><v>5</v></c></row>')[0].length, 27);
  await assert.rejects(importar(new Uint8Array([0, 1])), /no es un archivo ZIP/);
});

test("columna Total con valores que guardó Excel también se omite (si no, se sumaría doble)", () => {
  const xml = `<worksheet><sheetData>
    <row r="1"><c r="A1" t="inlineStr"><is><t>Producto</t></is></c><c r="B1"><v>1</v></c><c r="C1" t="inlineStr"><is><t>Total</t></is></c></row>
    <row r="2"><c r="A2" t="inlineStr"><is><t>Termo</t></is></c><c r="B2"><v>12</v></c><c r="C2"><f>SUM(B2:B2)</f><v>12</v></c></row>
    <row r="3"><c r="A3" t="inlineStr"><is><t>Vaso</t></is></c><c r="B3"><v>4</v></c></row>
  </sheetData></worksheet>`;
  assert.deepEqual(leerHoja(xml), [["Producto", 1], ["Termo", 12], ["Vaso", 4]]);
});
