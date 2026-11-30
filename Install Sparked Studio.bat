@echo off
rem Installs Sparked Studio on this computer: checks what it needs, adds the desktop icon, and starts it with the computer.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install.ps1" -Autostart
pause
