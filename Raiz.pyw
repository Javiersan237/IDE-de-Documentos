"""Doble clic aquí para abrir Raíz sin ventana de consola (usa el Python de .venv, donde está Flet)."""
import runpy
import subprocess
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
VENV = AQUI / ".venv" / "Scripts" / "pythonw.exe"
if VENV.exists() and Path(sys.executable).resolve() != VENV.resolve():
    subprocess.Popen([str(VENV), str(AQUI / "main.py")], cwd=AQUI)
    sys.exit()
runpy.run_path(str(AQUI / "main.py"), run_name="__main__")
