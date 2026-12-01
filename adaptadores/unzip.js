// Lector de ZIP sin librerías: lee el directorio central y descomprime con DecompressionStream («deflate-raw»),
// que traen los navegadores modernos y Node 18+. Devuelve Map(nombre -> Uint8Array).
async function inflar(datos) {
  const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

export async function unzip(bytes, quiero = () => true) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fin = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  }
  if (fin < 0) throw new Error("no es un archivo ZIP (¿está dañado?)");
  const total = v.getUint16(fin + 10, true);
  let p = v.getUint32(fin + 16, true);
  const dec = new TextDecoder(), salida = new Map();
  for (let k = 0; k < total; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error("directorio del ZIP dañado");
    const metodo = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true);
    const largoNombre = v.getUint16(p + 28, true), extra = v.getUint16(p + 30, true), comentario = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const nombre = dec.decode(bytes.subarray(p + 46, p + 46 + largoNombre));
    p += 46 + largoNombre + extra + comentario;
    if (!quiero(nombre)) continue;
    const ini = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const datos = bytes.subarray(ini, ini + tam);
    if (metodo === 0) salida.set(nombre, datos);
    else if (metodo === 8) salida.set(nombre, await inflar(datos));
    else throw new Error(`método de compresión ${metodo} no soportado en ${nombre}`);
  }
  return salida;
}
