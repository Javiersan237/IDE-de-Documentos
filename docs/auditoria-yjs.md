# Auditoría de Yjs (1 dic 2026)

**Veredicto: se puede instalar**, fijado a estas versiones exactas, con `--ignore-scripts` y sin actualizaciones automáticas.
Falta la aprobación de Javier para instalarlo.

| Paquete | Versión fijada | Publicada | SHA-256 del paquete | Archivos | Licencia |
|---|---|---|---|---|---|
| yjs | 13.6.33 | 23 sep 2026 | `cfd28813389c4204a6d1ae3db7847c8b47195523c9ef8e31a8a4b69a2b499f34` | 135 | MIT |
| lib0 (dependencia de yjs) | 0.2.119 | 28 sep 2026 | `af518712f438583aa2863c21f6cf4ec655a520e7c9d7a0c95376244aeb870128` | 809 | MIT |
| isomorphic.js (dependencia de lib0) | 0.2.5 | 2022 | `dc9b112ace1f98451bf4395931def195c1ea94663c28e7486ab285659abb0262` | 7 | MIT |

## ✅ Lo bueno
- **Procedencia:** los tres los publica la misma persona, Kevin Jahns (dmonad), autor de Yjs. Yjs existe desde enero de 2015 y lleva 191 versiones estables. Lo usan Jupyter, Tiptap, AFFiNE, BlockNote, Evernote y otros.
- **Nada corre al instalar:** ninguno de los tres tiene `install`, `postinstall` ni `preinstall`. Sus otros scripts (`preversion`, `postpublish`) solo corren cuando el autor publica.
- **Código igual al repositorio:** las 41 fuentes que trae el paquete de Yjs (en su sourcemap) son idénticas a las de la etiqueta `v13.6.33` en GitHub.
- **Sin red, sin `eval`, sin comandos:** el código de Yjs que se ejecuta (`dist/yjs.mjs`) no hace peticiones, no usa `eval`/`new Function` y no lee cookies ni almacenamiento. Las dos coincidencias de `import(` son comentarios de tipos.
- **lib0, lo que usa Yjs:** son 19 módulos (array, binary, buffer, decoding, encoding, environment, error, function, iterator, logging, map, math, object, observable, promise, random, set, string y time), más sus dependencias internas. Solo dos tocan el entorno, y solo para leer ajustes:
  - `environment.js` lee los argumentos, la dirección y `process.env` para saber si está en modo producción y si usar colores.
  - `storage.js` usa `localStorage` para guardar esos ajustes.
  - Ninguno envía nada a ningún lado.
- **Árbol de dependencias:** son solo estos 3 paquetes, todos de `registry.npmjs.org`. `npm audit` reporta 0 vulnerabilidades.

## ⚠️ Lo que debes saber
- **Partes de lib0 que Yjs no usa:**
  - `bin/0serve.js` ejecuta un comando para abrir el navegador, pero solo si alguien corre `npx 0serve -o`.
  - `websocket.js` se conecta a la URL que le pase el programa.
  - Ninguno de los dos corre al instalar ni al usar Yjs.
- **Basura de desarrollo publicada:** lib0 0.2.119 incluye una carpeta `.playwright-mcp/` con el registro de consola de las pruebas del autor (todo en `localhost`). Es inofensiva: no tiene claves ni direcciones externas. Solo muestra descuido al empaquetar.
- **`testing.js`** trae un GIF en base64 (un «nyan cat») que imprime en las pruebas. No es código oculto.
- **Yjs solo sincroniza datos en memoria.** Para que dos personas editen juntas por la red hace falta un proveedor aparte (p. ej. `y-websocket` con su servidor, o `y-webrtc`), y ese se audita por separado. Entre pestañas del mismo navegador basta `BroadcastChannel`, que trae el navegador.

## Qué se leyó
- El escáner revisó el 100 % de los archivos (951). Marcó 15: 1 de yjs y 14 de lib0.
- Leídos completos: `bin/0serve.js`, `websocket.js`, `buffer.js`, `storage.js`, `environment.js`, todo `isomorphic.js` y el `.yml` de Playwright.
- De `testing.js`, `string.js`, los README, las copias compiladas en `dist/` (`*.cjs`) y sus `.map`, y el `.log` de Playwright, se revisaron las líneas marcadas y se buscaron URL, claves y llamadas de red; no se leyeron línea por línea.
- No hay binarios: 0 `.exe`, `.dll`, `.node` o `.wasm`.

Herramienta: `Herramientas\Auditoria\auditar.py` (paquetes bajados con `npm pack --ignore-scripts`, sin ejecutarlos).
