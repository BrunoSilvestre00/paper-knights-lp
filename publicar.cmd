@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\publish.ps1"
set "PUBLISH_EXIT=%ERRORLEVEL%"
pause
exit /b %PUBLISH_EXIT%
