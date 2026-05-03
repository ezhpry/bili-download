@echo off
set "DIR=%~dp0downloads"
if not exist "%DIR%" exit /b 1
del /q "%DIR%\*"
echo Done.
