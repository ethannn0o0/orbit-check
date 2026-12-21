@echo off
setlocal
pushd "%~dp0"
if errorlevel 1 exit /b 2
set "args=--open --idle 180"
if defined ORBIT_CHECK_NO_OPEN set "args=--idle 180"
if exist "..\.orbit-lab\runtime\ollama.exe" (
  node "bin\desktop.mjs" --lab "..\.orbit-lab" --lang zh %args%
) else (
  node "bin\desktop.mjs" %args%
)
set "checkExit=%errorlevel%"
if not "%checkExit%"=="0" pause
popd
exit /b %checkExit%
