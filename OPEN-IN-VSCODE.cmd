@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"
if not exist "package.json" (
  echo Extract the entire ZIP before opening the project.
  pause
  exit /b 1
)
where code.cmd >nul 2>&1
if errorlevel 1 (
  echo In VS Code, choose File - Open Folder and select:
  echo "%CD%"
  pause
  exit /b 1
)
call code.cmd .
