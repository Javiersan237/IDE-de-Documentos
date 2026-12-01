// Adaptador HTML: página completa. Cada nodo conserva su ID como id="", listo para CSS o JavaScript.
import { nivel } from "./comun.js";
import { imagen } from "./opaco.js";

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function cuerpo(arbol) {
  return arbol.hijos.map(n => {
    if (n.tipo === "titulo") return `<h${nivel(n)} id="${esc(n.id)}">${esc(n.props.texto)}</h${nivel(n)}>`;
    if (n.tipo === "parrafo") return `<p id="${esc(n.id)}">${esc(n.props.texto)}</p>`;
    if (n.tipo === "tabla") {
      const [cab, ...filas] = n.props.filas;
      return `<table id="${esc(n.id)}"><thead><tr>${cab.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${
        filas.map(f => `<tr>${f.map(v => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    }
    if (n.tipo === "tablero") {
      return `<section id="${esc(n.id)}" class="tablero"><h2>${esc(n.props.titulo || "Tablero")}</h2>${n.hijos.map(c =>
        `<div id="${esc(c.id)}" class="columna"><h3>${esc(c.props.titulo)}</h3><ul>${
          c.hijos.map(k => `<li id="${esc(k.id)}">${esc(k.props.texto)}</li>`).join("")}</ul></div>`).join("")}</section>`;
    }
    if (n.tipo === "opaco") {   // imagen conservada: se ve; lo demás solo existe en su formato original
      const src = imagen(n);
      return src ? `<figure id="${esc(n.id)}"><img src="${src}" alt="" style="max-width:100%"></figure>` : `<!-- ${esc(n.props.clase || "elemento")} conservado de ${esc(n.props.formato)} -->`;
    }
    return "";
  }).join("\n");
}

export function exportar(arbol) {
  const titulo = arbol.hijos.find(n => n.tipo === "titulo")?.props.texto || arbol.props?.nombre || "Documento";
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(titulo)}</title>
<style>body{font:16px/1.55 system-ui,sans-serif;max-width:46em;margin:2em auto;padding:0 1em}table{border-collapse:collapse}th,td{border-bottom:1px solid #ccc;padding:.3em .6em;text-align:left}.tablero{display:flex;gap:1em;flex-wrap:wrap}.columna{flex:1;min-width:10em;background:#f3f5f7;padding:.5em}</style>
</head><body>
${cuerpo(arbol)}
</body></html>
`;
}
