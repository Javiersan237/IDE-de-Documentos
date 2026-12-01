import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { importar, desdeXml } from "./docx-leer.js";
import { unzip } from "./unzip.js";
import { zip } from "./zip.js";
import * as docx from "./docx.js";
import * as md from "./markdown.js";
import { ejemplo } from "../nucleo/ejemplo.js";

test("Word de ida y vuelta: exportar y volver a abrir da el mismo documento", async () => {
  const de_vuelta = await importar(docx.exportar(ejemplo()), "ventas");
  assert.equal(md.exportar(de_vuelta), md.exportar(ejemplo()));
});

test("unzip lee entradas comprimidas con deflate (como las guarda Word)", async () => {
  const z = zip([{ nombre: "a.txt", datos: "sin comprimir" }]);
  assert.equal(new TextDecoder().decode((await unzip(z)).get("a.txt")), "sin comprimir");
  // la misma entrada, pero con método 8 (deflate): se reescribe el ZIP a mano
  const datos = deflateRawSync(Buffer.from("hola hola hola hola"));
  const nombre = Buffer.from("b.txt");
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8);
  local.writeUInt32LE(datos.length, 18); local.writeUInt32LE(19, 22); local.writeUInt16LE(nombre.length, 26);
  const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(8, 10);
  cd.writeUInt32LE(datos.length, 20); cd.writeUInt32LE(19, 24); cd.writeUInt16LE(nombre.length, 28); cd.writeUInt32LE(0, 42);
  const inicioCd = 30 + nombre.length + datos.length;
  const fin = Buffer.alloc(22); fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(1, 8); fin.writeUInt16LE(1, 10);
  fin.writeUInt32LE(46 + nombre.length, 12); fin.writeUInt32LE(inicioCd, 16);
  const archivo = new Uint8Array(Buffer.concat([local, nombre, datos, cd, nombre, fin]));
  assert.equal(new TextDecoder().decode((await unzip(archivo)).get("b.txt")), "hola hola hola hola");
});

test("Word escrito por otra persona: estilos en español, entidades, saltos y tabla anidada", () => {
  const xml = `<w:document><w:body>
    <w:p><w:pPr><w:pStyle w:val="Ttulo1"/></w:pPr><w:r><w:t>Informe &amp; resumen</w:t></w:r></w:p>
    <w:p><w:r><w:t xml:space="preserve">Primera </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>línea</w:t></w:r><w:r><w:br/><w:t>segunda</w:t></w:r></w:p>
    <w:p/>
    <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Concepto</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Monto</w:t></w:r></w:p></w:tc></w:tr>
      <w:tr><w:tc><w:tbl><w:tr><w:tc><w:p><w:r><w:t>anidada</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:p><w:r><w:t>Luz</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>350</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
    <w:p><w:r><w:t>Fin &#233;xito</w:t></w:r></w:p>
    <w:sectPr/></w:body></w:document>`;
  const a = desdeXml(xml);
  assert.deepEqual(a.hijos.map(n => n.tipo), ["titulo", "parrafo", "tabla", "parrafo"]);
  assert.equal(a.hijos[0].props.texto, "Informe & resumen");
  assert.equal(a.hijos[1].props.texto, "Primera línea\nsegunda");
  assert.equal(a.hijos[2].props.filas[1][1], 350);
  assert.equal(a.hijos[3].props.texto, "Fin éxito");
});

test("archivo que no es Word: error claro", async () => {
  await assert.rejects(importar(new Uint8Array([1, 2, 3])), /no es un archivo ZIP/);
  await assert.rejects(importar(zip([{ nombre: "otra.xml", datos: "<x/>" }])), /no es un documento de Word/);
});
