@echo off
setlocal
node "%~dp0qualify-alphatab.cjs" %*
exit /b %errorlevel%
