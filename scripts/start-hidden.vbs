' Sparked Studio: starts quietly when the computer starts (no window), so the desktop icon opens instantly.
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
sh.CurrentDirectory = root
sh.Run "node """ & root & "\scripts\launcher.mjs""", 0, False
