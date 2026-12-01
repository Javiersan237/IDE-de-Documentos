import { test } from "node:test";
import assert from "node:assert/strict";
import { crc32, zip } from "./zip.js";
import { exportar, documentXml } from "./docx.js";
import { ejemplo } from "../nucleo/ejemplo.js";

test("CRC-32 estándar", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

test("zip: firmas, número de archivos y nombres con acentos", () => {
  const z = zip([{ nombre: "a.txt", datos: "hola" }, { nombre: "carpeta/ñandú.xml", datos: "<x/>" }]);
  const v = new DataView(z.buffer);
  assert.equal(v.getUint32(0, true), 0x04034b50);
  const fin = z.length - 22;
  assert.equal(v.getUint32(fin, true), 0x06054b50);
  assert.equal(v.getUint16(fin + 10, true), 2);
});

test("docx: título como Título 1, texto escapado, tabla y casillas", () => {
  const a = ejemplo();
  a.hijos[1].props.texto = 'Precio <especial> & "nuevo"';
  const xml = documentXml(a);
  assert.match(xml, /<w:pStyle w:val="Heading1"\/><\/w:pPr><w:r><w:t xml:space="preserve">Reporte de ventas/);
  assert.match(xml, /Precio &lt;especial&gt; &amp; &quot;nuevo&quot;/);
  assert.match(xml, /<w:jc w:val="right"\/><\/w:pPr><w:r><w:t xml:space="preserve">12</);
  assert.match(xml, /☑ Cotizar material/);
  const z = exportar(a);
  assert.equal(new DataView(z.buffer).getUint16(z.length - 22 + 10, true), 5);   // 5 partes del paquete
});
