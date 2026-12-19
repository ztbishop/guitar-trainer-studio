@echo off
setlocal
cd /d "%~dp0.."
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22 or newer from https://nodejs.org/ and try again.
  pause
  exit /b 1
)
if /I "%~1"=="--console" goto run
start "Guitar Trainer Studio" /min "%ComSpec%" /d /c ""%~f0" --console"
exit /b %errorlevel%

:run
rem The shared server opens localhost and prints its loopback IP and port.
node local-web-server.cjs --open
if errorlevel 1 pause
