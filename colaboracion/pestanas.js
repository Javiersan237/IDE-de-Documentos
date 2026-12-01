// Transporte entre pestañas o ventanas del MISMO navegador con BroadcastChannel (lo trae el navegador; no usa red).
// Para dos computadoras hará falta un proveedor de red (y-websocket o y-webrtc), que se audita aparte.
import * as Y from "yjs";

/**
 * Conecta un Y.Doc con las demás pestañas. Al empezar pide el documento a las que ya estén abiertas:
 * listo(true) si alguna lo mandó, listo(false) si esta es la primera (entonces ella pone el documento).
 * pares(n): cuántas otras pestañas están conectadas.
 */
export function conectarPestanas(doc, { canal = "raiz-ide", listo = () => {}, pares = () => {} } = {}) {
  const bc = new BroadcastChannel(canal), yo = Math.random().toString(36).slice(2), vistos = new Map();
  let esperando = true;
  const avisarPares = () => pares(vistos.size);
  const terminar = recibido => { if (esperando) { esperando = false; listo(recibido); } };

  doc.on("update", (u, origen) => { if (origen !== bc) bc.postMessage({ tipo: "cambio", de: yo, u }); });
  bc.onmessage = ({ data }) => {
    if (!data || data.de === yo) return;
    if (data.tipo === "adios") { vistos.delete(data.de); return avisarPares(); }
    const nuevo = !vistos.has(data.de);
    vistos.set(data.de, Date.now());
    if (nuevo) avisarPares();
    // Solo contesta quien ya tiene el documento: si dos abren a la vez, ninguna manda uno vacío; las dos lo ponen y
    // Yjs las junta sin duplicar (cada nodo es una entrada del mapa y gana una sola versión).
    if (data.tipo === "hola" && !esperando) bc.postMessage({ tipo: "estado", de: yo, para: data.de, u: Y.encodeStateAsUpdate(doc) });
    else if (data.tipo === "estado" && data.para === yo) { if (esperando) { Y.applyUpdate(doc, data.u, bc); terminar(true); } }
    else if (data.tipo === "cambio") Y.applyUpdate(doc, data.u, bc);   // siempre: Yjs junta los cambios en cualquier orden
  };

  bc.postMessage({ tipo: "hola", de: yo });
  setTimeout(() => terminar(false), 500);   // nadie contestó: somos la primera pestaña
  const latido = setInterval(() => {
    bc.postMessage({ tipo: "latido", de: yo });
    const ahora = Date.now();
    let cambio = false;
    for (const [k, t] of vistos) if (ahora - t > 7000) { vistos.delete(k); cambio = true; }
    if (cambio) avisarPares();
  }, 3000);
  addEventListener("pagehide", () => bc.postMessage({ tipo: "adios", de: yo }));
  return () => { clearInterval(latido); bc.postMessage({ tipo: "adios", de: yo }); bc.close(); };
}
