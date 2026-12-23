@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "NoDefaultCurrentDirectoryInExePath=1"
where.exe py.exe >nul 2>&1
if not errorlevel 1 (
    py.exe -3 -I -B -X utf8 serve.py %*
) else (
    python.exe -I -B -X utf8 serve.py %*
)
if errorlevel 1 (
    echo Python 3.9+ is required for the local server. For offline use, open index.html.
    pause
    exit /b 1
)
