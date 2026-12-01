import { test } from "node:test";
import assert from "node:assert/strict";
import { importar, leerDiapositiva } from "./pptx-leer.js";
import * as pptx from "./pptx.js";
import { ejemplo } from "../nucleo/ejemplo.js";

test("PowerPoint de Raíz: títulos y textos regresan en orden", async () => {
  const a = await importar(pptx.exportar(ejemplo()), "ventas");
  assert.deepEqual(a.hijos.slice(0, 2).map(n => [n.tipo, n.props.texto]),
    [["titulo", "Reporte de ventas de diciembre"], ["parrafo", "Las ventas de termos grabados subieron con la temporada navideña."]]);
  assert.ok(a.hijos.some(n => n.tipo === "titulo" && n.props.texto === "Ventas por semana"));
});

test("diapositiva hecha en PowerPoint: marcador de título, viñetas, entidades y tabla", () => {
  const xml = `<p:sld><p:cSld><p:spTree>
    <p:sp><p:nvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>Primera idea</a:t></a:r></a:p><a:p><a:r><a:t>Costos &amp; tiempos</a:t></a:r></a:p><a:p/></p:txBody></p:sp>
    <p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>Plan </a:t></a:r><a:r><a:t>2026</a:t></a:r></a:p></p:txBody></p:sp>
    <p:graphicFrame><a:graphic><a:graphicData><a:tbl><a:tr><a:tc><a:txBody><a:p><a:r><a:t>Mes</a:t></a:r></a:p></a:txBody></a:tc><a:tc><a:txBody><a:p><a:r><a:t>Ventas</a:t></a:r></a:p></a:txBody></a:tc></a:tr>
      <a:tr><a:tc><a:txBody><a:p><a:r><a:t>Enero</a:t></a:r></a:p></a:txBody></a:tc><a:tc><a:txBody><a:p><a:r><a:t>120</a:t></a:r></a:p></a:txBody></a:tc></a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>
  </p:spTree></p:cSld></p:sld>`;
  const d = leerDiapositiva(xml);
  assert.equal(d.titulo, "Plan 2026");
  assert.deepEqual(d.resto, [{ tipo: "texto", lineas: ["Primera idea", "Costos & tiempos"] }, { tipo: "tabla", filas: [["Mes", "Ventas"], ["Enero", 120]] }]);
});

test("error claro si no es PowerPoint", async () => {
  await assert.rejects(importar(new Uint8Array([9])), /no es un archivo ZIP/);
});
