@echo off
setlocal DisableDelayedExpansion
set "NODE_OPTIONS="
set "NODE_PATH="
if "%~1"=="" goto desktop
"%~dp0runtime\node.exe" "%~dp0app\bin\orbit-check.mjs" %*
exit /b %errorlevel%
:desktop
"%~dp0Start Orbit Check.cmd"
