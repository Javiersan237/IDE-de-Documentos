import { test } from "node:test";
import assert from "node:assert/strict";
import { zip } from "./zip.js";
import { unzip } from "./unzip.js";
import { importar } from "./docx-leer.js";
import * as docx from "./docx.js";
import * as html from "./html.js";
import { aB64, deB64, clase } from "./opaco.js";

const PNG = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 250]);   // basta con que los bytes regresen iguales
const DIBUJO = '<w:p><w:r><w:drawing><wp:inline><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:blipFill><a:blip r:embed="rId9"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';

const wordConImagen = () => zip([
  { nombre: "[Content_Types].xml", datos: '<Types><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="x"/></Types>' },
  { nombre: "word/document.xml", datos: `<w:document xmlns:w="W" xmlns:r="R" xmlns:wp="WP" xmlns:w14="W14"><w:body><w:p><w:r><w:t>Antes</w:t></w:r></w:p>${DIBUJO}<w:sdt><w:sdtContent><w:p><w:r><w:t>Índice</w:t></w:r></w:p></w:sdtContent></w:sdt><w:p><w:r><w:t>Después</w:t></w:r></w:p><w:sectPr/></w:body></w:document>` },
  { nombre: "word/_rels/document.xml.rels", datos: '<Relationships><Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/></Relationships>' },
  { nombre: "word/media/image1.png", datos: PNG },
]);

test("base64 de ida y vuelta (también archivos grandes)", () => {
  const grande = Uint8Array.from({ length: 100000 }, (_, i) => i % 256);
  assert.deepEqual(deB64(aB64(grande)), grande);
});

test("Word con imagen e índice: se conservan en su lugar, con su archivo y sus prefijos", async () => {
  const a = await importar(wordConImagen(), "x");
  assert.deepEqual(a.hijos.map(n => n.tipo + (n.props.clase ? ":" + n.props.clase : "")), ["parrafo", "opaco:imagen", "opaco:control de contenido", "parrafo"]);
  const img = a.hijos[1];
  assert.deepEqual(Object.keys(img.props.ns).sort(), ["xmlns:r", "xmlns:wp"]);   // solo los prefijos que usa
  assert.equal(img.props.partes.rId9.contenido, "image/png");
  assert.deepEqual(deB64(img.props.partes.rId9.b64), PNG);
});

test("al exportar a Word regresan el XML, el archivo de la imagen, su relación y los prefijos", async () => {
  const a = await importar(wordConImagen(), "x");
  const p = await unzip(docx.exportar(a));
  const doc = new TextDecoder().decode(p.get("word/document.xml"));
  assert.ok(doc.includes(DIBUJO));
  assert.match(doc, /<w:document [^>]*xmlns:wp="WP"/);
  assert.deepEqual(p.get("word/media/image1.png"), PNG);
  assert.match(new TextDecoder().decode(p.get("word/_rels/document.xml.rels")), /Id="rId9"[^>]*Target="media\/image1.png"/);
  assert.match(new TextDecoder().decode(p.get("[Content_Types].xml")), /PartName="\/word\/media\/image1.png" ContentType="image\/png"/);
});

test("la imagen se ve en HTML y el resto se nombra", async () => {
  const a = await importar(wordConImagen(), "x");
  assert.match(html.cuerpo(a), /<img src="data:image\/png;base64,/);
  assert.equal(clase("<m:oMathPara/>"), "ecuación");
});
