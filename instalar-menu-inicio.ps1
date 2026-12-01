# Crea el acceso «Raíz» en el menú Inicio de ESTA computadora (no en el Escritorio).
# Uso: clic derecho -> «Ejecutar con PowerShell», o en PowerShell:  powershell -ExecutionPolicy Bypass -File instalar-menu-inicio.ps1
# Para quitarlo: borra «Raíz» de la carpeta que abre Win+R -> shell:programs
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Falta Node.js: instálalo desde https://nodejs.org (versión LTS) y vuelve a correr esto." }
$destino = Join-Path ([Environment]::GetFolderPath('Programs')) 'Raíz.lnk'
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($destino)
$s.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
$s.Arguments = '"' + (Join-Path $aqui 'Raiz.vbs') + '"'
$s.WorkingDirectory = $aqui
$s.IconLocation = (Join-Path $aqui 'vistas\icono.ico') + ',0'
$s.Description = 'Raíz · IDE de documentos'
$s.Save()
Write-Host "Listo: busca «Raíz» en el menú Inicio. Si quieres, ahí mismo: clic derecho -> Anclar a la barra de tareas."
