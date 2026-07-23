@echo off
rem WoW PVP Guide - local dev server launcher
rem Double-click to start. Adds Kimi bundled Node.js to PATH automatically.
setlocal
set "NODE_DIR=C:\Users\28293\AppData\Local\Programs\kimi-desktop\resources\resources\runtime"
set "PATH=%NODE_DIR%;%PATH%"
cd /d "%~dp0"

rem Port: pass as first argument, e.g. start-dev.bat 7100 (default 3000)
set "PORT=%~1"
if "%PORT%"=="" set "PORT=3000"

echo Starting dev server at http://localhost:%PORT%
echo Press Ctrl+C to stop.
call npm.cmd run dev -- --port %PORT%
endlocal
