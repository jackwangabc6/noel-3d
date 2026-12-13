@echo off
setlocal
cd /d "%~dp0"
title NOEL - Winter Night
where node >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 22 or later, then run this launcher again.
  pause
  exit /b 1
)
if /i "%~1"=="--no-open" (
  node serve.mjs
) else (
  node serve.mjs --open
)
if errorlevel 1 pause
