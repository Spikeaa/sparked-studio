@echo off
title Sparked Studio
cd /d "%~dp0"
if not exist node_modules (
  echo First run: installing, this takes a few minutes...
  call npm install --no-audit --no-fund
)
echo Starting Sparked Studio. Keep this window open while you use it.
node server\server.mjs
pause
