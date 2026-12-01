// Ayudas compartidas por los adaptadores que IMPORTAN.

// Al abrir un .md o un .docx, «subtítulo + líneas» parece un tablero. Si al final no trae ni una tarjeta,
// no era tablero sino una sección normal: se vuelve un título de nivel 2, y sus «columnas» lo que digan los
// adaptadores (párrafo en Word, título de nivel 3 en Markdown).
export function tablerosSinTarjetas(raiz, columnaComo) {
  raiz.hijos = raiz.hijos.flatMap(n => {
    if (n.tipo !== "tablero" || n.hijos.some(c => c.hijos.length)) return [n];
    return [{ id: n.id.replace(/^tablero/, "st"), tipo: "titulo", props: { texto: n.props.titulo, nivel: 2 } }, ...n.hijos.map(columnaComo)];
  });
  return raiz;
}

export const nivel = n => Math.min(3, Math.max(1, n.props?.nivel || 1));
