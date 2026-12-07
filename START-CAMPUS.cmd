@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"

if not exist "package.json" goto missing_project
if not exist "server\src\index.ts" goto missing_project
where node.exe >nul 2>&1
if errorlevel 1 goto missing_node
where npm.cmd >nul 2>&1
if errorlevel 1 goto missing_node
node.exe -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 goto old_node

echo Campus Hub - installing or checking project packages...
call npm.cmd install --no-fund
if errorlevel 1 goto install_failed

start "Campus Hub API" /D "%CD%" "%ComSpec%" /D /K "npm.cmd run server"
start "Campus Hub Expo" /D "%CD%" "%ComSpec%" /D /K "npx.cmd expo start --go --lan --web"
exit /b 0

:missing_project
echo Extract the ENTIRE Campus Hub ZIP first, then open START-CAMPUS.cmd from that folder.
goto failed

:missing_node
echo Node.js and npm were not found. Install Node.js 24 LTS, then reopen this file.
goto failed

:old_node
echo This project needs Node.js 24 or newer. Your installed version is:
node.exe --version
goto failed

:install_failed
echo Package installation failed. Read the npm error above and retry after fixing it.

:failed
pause
exit /b 1
