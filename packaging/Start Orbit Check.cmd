@echo off
setlocal DisableDelayedExpansion
title Orbit Check
set "NODE_OPTIONS="
set "NODE_PATH="
set "NODE_REPL_EXTERNAL_MODULE="
if not exist "%~dp0runtime\node.exe" goto missing
if not exist "%~dp0app\bin\desktop.mjs" goto missing
echo.
echo    Orbit Check  /  Local workspace
echo    Keep this window open while using the app.
echo    If the browser does not open, visit the local address printed below.
echo.
set "launch=--open"
if defined ORBIT_CHECK_NO_OPEN set "launch="
"%~dp0runtime\node.exe" "%~dp0app\bin\desktop.mjs" %launch% --idle 180 %*
set "result=%errorlevel%"
if "%result%"=="0" exit /b 0
echo.
echo Unable to launch. Extract the whole folder and check your Windows architecture.
echo Open README.txt for setup and recovery tips.
if not defined ORBIT_CHECK_NO_OPEN pause
exit /b %result%
:missing
echo Extract all files from the ZIP first, then run Start Orbit Check.cmd again.
if not defined ORBIT_CHECK_NO_OPEN pause
exit /b 2
