@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "NoDefaultCurrentDirectoryInExePath=1"
if not "%~1"=="" goto foreground
where.exe pyw.exe >nul 2>&1
if not errorlevel 1 (
    start "" pyw.exe -3 -I -B -X utf8 serve.py --quick
    exit /b 0
)
where.exe pythonw.exe >nul 2>&1
if not errorlevel 1 (
    start "" pythonw.exe -I -B -X utf8 serve.py --quick
    exit /b 0
)
:foreground
where.exe py.exe >nul 2>&1
if not errorlevel 1 (
    py.exe -3 -I -B -X utf8 serve.py --quick %*
) else (
    python.exe -I -B -X utf8 serve.py --quick %*
)
if errorlevel 1 (
    echo Python 3.9+ is required for the local server. For offline use, open index.html.
    pause
    exit /b 1
)
