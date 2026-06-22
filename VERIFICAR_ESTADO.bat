@echo off
REM Verificador de estado del servidor QC QUALITY
REM Comprueba: puertos, base de datos, conectividad

setlocal enabledelayedexpansion

cls
echo.
echo ╔══════════════════════════════════════════════╗
echo ║   🔍 VERIFICADOR DE ESTADO - QC QUALITY     ║
echo ╚══════════════════════════════════════════════╝
echo.

set FAILED=0

REM Verificar puerto 3002
echo 📡 Verificando puerto 3002...
netstat -ano | findstr ":3002" >nul 2>&1
if errorlevel 1 (
    echo ❌ Puerto 3002 NO DISPONIBLE
    set FAILED=1
) else (
    echo ✅ Puerto 3002 DISPONIBLE
)

REM Verificar puerto 3000
echo.
echo 📡 Verificando puerto 3000 (alternativa)...
netstat -ano | findstr ":3000" >nul 2>&1
if errorlevel 1 (
    echo ⚠️  Puerto 3000 no disponible
) else (
    echo ✅ Puerto 3000 disponible
)

REM Verificar conexión HTTP
echo.
echo 🌐 Verificando conexión HTTP localhost:3002...
powershell -Command "try { $response = Invoke-WebRequest -Uri 'http://localhost:3002' -UseBasicParsing -TimeoutSec 5; if ($response.StatusCode -eq 200) { Write-Host '✅ Servidor responde correctamente' } else { Write-Host '❌ Respuesta inesperada: ' $response.StatusCode } } catch { Write-Host '❌ No se puede conectar:' $_.Exception.Message }" 2>nul

REM Verificar base de datos
echo.
echo 💾 Verificando base de datos...
if exist "data\qc.db" (
    echo ✅ Archivo data/qc.db existe
    for %%A in (data\qc.db) do (
        set size=%%~zA
        if !size! gtr 0 (
            echo ✅ Base de datos tiene tamaño válido (!size! bytes)
        ) else (
            echo ⚠️  Base de datos está vacía
            set FAILED=1
        )
    )
) else (
    echo ❌ Archivo data/qc.db NO ENCONTRADO
    set FAILED=1
)

REM Verificar archivo HTML
echo.
echo 📄 Verificando archivo web...
if exist "qc-enhanced-v4.html" (
    for %%A in (qc-enhanced-v4.html) do (
        set size=%%~zA
        echo ✅ qc-enhanced-v4.html encontrado (!size! bytes)
    )
) else (
    echo ❌ qc-enhanced-v4.html NO ENCONTRADO
    set FAILED=1
)

REM Verificar Node.js
echo.
echo 🔧 Verificando Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js NO INSTALADO
    set FAILED=1
) else (
    for /f "delims=" %%i in ('node --version') do set NODE_VER=%%i
    echo ✅ Node.js !NODE_VER! instalado
)

REM Verificar npm
echo.
echo 📦 Verificando npm...
npm --version >nul 2>&1
if errorlevel 1 (
    echo ❌ npm NO INSTALADO
    set FAILED=1
) else (
    for /f "delims=" %%i in ('npm --version') do set NPM_VER=%%i
    echo ✅ npm !NPM_VER! instalado
)

REM Procesos Node
echo.
echo 👤 Procesos Node.js activos:
tasklist | findstr /I "node" >nul 2>&1
if errorlevel 1 (
    echo ⚠️  No hay procesos node activos
) else (
    tasklist | findstr /I "node"
)

REM Resumen final
echo.
echo ════════════════════════════════════════════════
if %FAILED% equ 0 (
    echo ✅ TODO ESTÁ CORRECTO
) else (
    echo ❌ ALGUNOS PROBLEMAS DETECTADOS
    echo.
    echo Recomendaciones:
    echo 1. Inicia el servidor: npm start
    echo 2. Verifica el Firewall de Windows
    echo 3. Intenta acceder: http://localhost:3002
)
echo ════════════════════════════════════════════════
echo.
pause
