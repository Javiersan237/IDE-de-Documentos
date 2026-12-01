// Documentos «normales» con subtítulos: no deben confundirse con tableros.
import { test } from "node:test";
import assert from "node:assert/strict";
import { desdeXml } from "./docx-leer.js";
import * as md from "./markdown.js";
import * as docx from "./docx.js";

const P = (t, estilo, negrita) => `<w:p>${estilo ? `<w:pPr><w:pStyle w:val="${estilo}"/></w:pPr>` : ""}<w:r>${negrita ? "<w:rPr><w:b/></w:rPr>" : ""}<w:t>${t}</w:t></w:r></w:p>`;

test("Word: secciones con Título 2 y un párrafo en negritas siguen siendo texto", () => {
  const a = desdeXml(`<w:document><w:body>${P("Informe", "Heading1")}${P("Antecedentes", "Heading2")}${P("Nota importante", "", true)}${P("Texto normal")}${P("Detalle", "Heading3")}</w:body></w:document>`);
  assert.deepEqual(a.hijos.map(n => [n.tipo, n.props.texto, n.props.nivel]),
    [["titulo", "Informe", undefined], ["titulo", "Antecedentes", 2], ["parrafo", "Nota importante", undefined], ["parrafo", "Texto normal", undefined], ["titulo", "Detalle", 3]]);
});

test("Markdown: ## y ### sin tareas son subtítulos, y vuelven igual", () => {
  const s = "# Informe\n\n## Antecedentes\n\n### Origen\n\nTexto normal\n";
  const a = md.importar(s);
  assert.deepEqual(a.hijos.map(n => [n.tipo, n.props.nivel]), [["titulo", undefined], ["titulo", 2], ["titulo", 3], ["parrafo", undefined]]);
  assert.equal(md.exportar(a), s);
});

test("Word exporta el nivel del título como Título 2 / Título 3", () => {
  const xml = docx.documentXml({ id: "doc", tipo: "documento", props: {}, hijos: [{ id: "t1", tipo: "titulo", props: { texto: "Sub", nivel: 2 } }] });
  assert.match(xml, /<w:pStyle w:val="Heading2"\/>/);
});
