' Abre Raíz como aplicación, sin ventana de consola. Lo usa el acceso del menú Inicio (instalar-menu-inicio.ps1).
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
sh.Run "node servidor\app.js", 0, False
