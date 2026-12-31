@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 from https://nodejs.org/ and reopen this launcher.
  pause
  exit /b 1
)
set "PORT=4173"
node --no-warnings launcher.mjs
if errorlevel 1 pause
