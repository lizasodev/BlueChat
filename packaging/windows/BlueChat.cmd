@echo off
rem Lanzador de BlueChat instalado. Los datos del usuario van en %APPDATA%\BlueChat
rem para que las actualizaciones no los toquen. Con --background no abre el navegador.
setlocal
title BlueChat
set "APPDIR=%~dp0"
set "USERDIR=%APPDATA%\BlueChat"
if not exist "%USERDIR%" mkdir "%USERDIR%"
if not exist "%USERDIR%\.env" copy /y "%APPDIR%app\.env.example" "%USERDIR%\.env" >nul
set "BLUECHAT_DATA_DIR=%USERDIR%\data"
set "BLUECHAT_ENV_FILE=%USERDIR%\.env"
if /i not "%~1"=="--background" set "BLUECHAT_OPEN_BROWSER=1"

"%APPDIR%runtime\node.exe" "%APPDIR%app\server\index.js"
if errorlevel 1 (
  echo.
  echo BlueChat se ha detenido con un error. Revisa el mensaje de arriba.
  pause
)
