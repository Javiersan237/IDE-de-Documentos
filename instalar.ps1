# Instala Raíz en ESTA computadora: crea su entorno de Python con las versiones exactas de requirements.txt
# (solo ruedas ya compiladas: no corre código al instalar) y pone «Raíz» en el menú Inicio (no en el Escritorio).
# Uso: clic derecho -> «Ejecutar con PowerShell»   (o: powershell -ExecutionPolicy Bypass -File instalar.ps1)
$ErrorActionPreference = "Stop"
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$py = Get-Command py -ErrorAction SilentlyContinue
$python = if ($py) { "py" } else { (Get-Command python -ErrorAction SilentlyContinue).Source }
if (-not $python) { throw "Falta Python 3.10 o más nuevo: instálalo desde https://www.python.org/downloads/ (marca «Add python.exe to PATH»)." }
Write-Host "1/3 Creando el entorno .venv…"
& $python -m venv (Join-Path $aqui ".venv")
Write-Host "2/3 Instalando Flet y sus dependencias (versiones exactas)…"
& (Join-Path $aqui ".venv\Scripts\python.exe") -m pip install --only-binary=:all: -r (Join-Path $aqui "requirements.txt")
Write-Host "3/3 Creando «Raíz» en el menú Inicio…"
$s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Programs')) 'Raíz.lnk'))
$s.TargetPath = Join-Path $aqui ".venv\Scripts\pythonw.exe"
$s.Arguments = '"' + (Join-Path $aqui "main.py") + '"'
$s.WorkingDirectory = $aqui
$s.IconLocation = (Join-Path $aqui "raiz\app\icono.ico") + ",0"
$s.Description = "Raíz · IDE de documentos"
$s.Save()
Write-Host "Listo. Abre «Raíz» desde el menú Inicio (ahí mismo: clic derecho -> Anclar a la barra de tareas)."
Write-Host "La primera vez tarda un poco: Flet baja su ventana nativa una sola vez."
