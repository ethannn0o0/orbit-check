@echo off
setlocal
pushd "%~dp0"
if errorlevel 1 exit /b 2
node "bin\portable.mjs" "..\.orbit-lab" "qwen3.5:4b"
set "checkExit=%errorlevel%"
if not "%ORBIT_CHECK_NO_PAUSE%"=="1" pause
popd
exit /b %checkExit%
