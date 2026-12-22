@echo off
title Lanternport
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Lanternport needs Node.js. Install it from https://nodejs.org and then open this file again.
  echo.
  start "" https://nodejs.org
  pause
  exit /b 1
)
node scripts\host.mjs --update %*
echo.
pause
