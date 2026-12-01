# Auditoría de pycrdt (1 dic 2026)

**Veredicto: se puede instalar y quedó instalado**, fijado a la versión exacta, aprobado por Javier.

| Paquete | Versión | Publicada | Archivo | SHA-256 | Licencia |
|---|---|---|---|---|---|
| pycrdt | 0.14.13 | 2 nov 2026 | `pycrdt-0.14.13-cp311-abi3-win_amd64.whl` | `96aa74a467d605b7…` (coincide con PyPI) | MIT |
| (fuente) | 0.14.13 | 2 nov 2026 | `pycrdt-0.14.13.tar.gz` | `cbed47427bf9d6f9…` (coincide con PyPI) | MIT |

Única dependencia: `anyio >=4.14,<5`, que ya estaba instalada (4.16.0, la usa Flet). No entra nada nuevo aparte de pycrdt.

## ✅ Lo bueno
- **Procedencia comprobada:** PyPI tiene **constancia de origen** (attestation) de la rueda y de la fuente: las compiló el flujo
  `publish.yml` del repositorio oficial `y-crdt/pycrdt` en GitHub, en el entorno `release`. No las subió alguien desde su computadora.
- **Proyecto:** del equipo de y-crdt (el mismo de Yjs en Rust). 135 versiones desde sep 2023; autor David Brochart (Jupyter).
- **Nada corre al instalar:** es una rueda ya compilada (sin `setup.py`); se instaló con `--only-binary=:all:` desde el archivo verificado.
- **Python de la rueda = código fuente:** los 18 archivos `.py`/`.pyi` son idénticos a los del `.tar.gz` (solo cambian los finales de línea).
- **Sin red, archivos, procesos ni entorno:** ni el código Rust (`src/*.rs`) ni el Python usan `std::net`, `std::fs`, `std::process`,
  `env::var`, `socket`, `subprocess`, `urllib`, `eval` ni similares. El escáner no marcó ninguna señal.
- **Dependencias de Rust (SBOM, 43 piezas):** las conocidas del ecosistema (`yrs` 0.28.0, `pyo3` 0.30.1, `serde`, `serde_json`,
  `parking_lot`, `dashmap`, `smallvec`…). La única desconocida, `zmij` 1.0.23, es de **dtolnay** (autor de serde): convierte números a
  texto, la usa `serde_json` y tiene 783 millones de descargas.
- **Binario:** `_pycrdt.pyd` (2.2 MB, Rust) pasó ClamAV sin hallazgos; su origen está respaldado por la constancia de compilación.

## ⚠️ Lo que debes saber
- **Pide Python 3.11 o más nuevo** (antes Raíz pedía 3.10).
- `_pycrdt.pyd` es código compilado: no se lee línea por línea; se confía en la constancia de origen + el código fuente + ClamAV.
- Yrs guarda los números como decimales (12 regresa como 12.0); Raíz los devuelve a enteros al leer (`puente._normal`).
- El transporte entre ventanas es de Raíz (sockets de Python en `127.0.0.1`), no de pycrdt: **no sale a la red**. Para dos computadoras
  habría que abrirlo a la red local o Tailscale con contraseña (pendiente).

## Qué se leyó
- Escáner sobre el 100 % de los archivos (25 de la rueda, 77 de la fuente); marcó 2 (`_pycrdt.pyd` y `pyproject.toml`), revisados.
- Búsqueda dirigida en todo el Rust y todo el Python; `pyproject.toml` y la lista SBOM leídos completos.
