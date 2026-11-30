' Sparked Studio: what the desktop icon runs.
' Starts the studio quietly in the background if it isn't running yet, then opens it in its own window
' (Microsoft Edge "app" mode: no address bar or tabs, so it looks like a normal program).

Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
url = "http://127.0.0.1:3210/"

Function IsUp()
  On Error Resume Next
  Set h = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  h.setTimeouts 1500, 1500, 1500, 1500
  h.open "GET", url & "app.js", False
  h.send
  IsUp = (Err.Number = 0)
  If IsUp Then IsUp = (h.status = 200)
End Function

If Not IsUp() Then
  sh.CurrentDirectory = root
  sh.Run "node """ & root & "\scripts\launcher.mjs""", 0, False
  ok = False
  For i = 1 To 60
    WScript.Sleep 500
    If IsUp() Then
      ok = True
      Exit For
    End If
  Next
  If Not ok Then
    MsgBox "Sparked Studio didn't start." & vbCrLf & vbCrLf & _
      "Try restarting the computer. If it still doesn't open, send your developer the file:" & vbCrLf & _
      root & "\data\logs\studio.log", vbExclamation, "Sparked Studio"
    WScript.Quit 1
  End If
End If

On Error Resume Next
sh.Run "msedge --app=" & url & " --window-size=1440,960", 1, False
If Err.Number <> 0 Then
  Err.Clear
  sh.Run url, 1, False
End If
