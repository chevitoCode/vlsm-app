@echo off
setlocal

title Calculadora VLSM IPv4
cd /d "%~dp0"

echo.
echo  ============================================================
echo   Calculadora VLSM IPv4 - aplicacion web local
echo  ============================================================
echo.

if not exist ".venv\Scripts\python.exe" (
    set "PYTHON_CMD="
    where python >nul 2>&1
    if not errorlevel 1 set "PYTHON_CMD=python"

    if "%PYTHON_CMD%"=="" (
        where py >nul 2>&1
        if not errorlevel 1 set "PYTHON_CMD=py"
    )

    if "%PYTHON_CMD%"=="" (
        echo  [ERROR] Python no fue encontrado.
        echo  Instala Python 3.10+ y activa la opcion "Add python.exe to PATH".
        echo  Descarga: https://www.python.org/downloads/
        echo.
        pause
        exit /b 1
    )

    echo  Creando entorno virtual...
    %PYTHON_CMD% -m venv .venv
    if errorlevel 1 (
        echo  [ERROR] No se pudo crear el entorno virtual.
        pause
        exit /b 1
    )
)

echo  Instalando dependencias...
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 (
    echo  [ERROR] No se pudieron instalar las dependencias.
    pause
    exit /b 1
)

echo.
echo  Iniciando servidor en http://127.0.0.1:5000
echo  El navegador se abrira automaticamente.
echo  Presiona Ctrl+C para detener la aplicacion.
echo.

".venv\Scripts\python.exe" app.py
pause
