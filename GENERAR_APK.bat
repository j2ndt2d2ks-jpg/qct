@echo off
REM Generador de APK para QC QUALITY Mobile
REM Requiere: Node.js, npm, Expo account y Expo Application Services (EAS) CLI

setlocal enabledelayedexpansion
cls
echo.
echo ╔══════════════════════════════════════════════╗
echo ║   📱 GENERADOR MEJORADO DE APK - QC QUALITY   ║
echo ╚══════════════════════════════════════════════╝
echo.

echo 👉  Directorio actual: %cd%
cd /d "%~dp0QCQualityMobile"
if errorlevel 1 (
    echo ❌ No se encontró la carpeta QCQualityMobile.
    pause
    exit /b 1
)

echo.
echo ✅ Usando proyecto: %cd%

echo.
echo 🔧 Instalando dependencias si es necesario...
call npm install --no-audit --no-fund
if errorlevel 1 (
    echo ❌ Error instalando dependencias.
    pause
    exit /b 1
)

echo.
echo ✅ Dependencias instaladas.

echo.
echo 🔍 Verificando disponibilidad de EAS CLI...
call npx eas --version >nul 2>&1
if errorlevel 1 (
    echo ⚠️  EAS CLI no está disponible.
    echo Instalando EAS CLI localmente...
    call npm install eas-cli --no-audit --no-fund
    if errorlevel 1 (
        echo ❌ Error instalando EAS CLI.
        pause
        exit /b 1
    )
)

echo.
echo ✅ EAS CLI listo.

REM Evitar el requerimiento de Git para EAS cuando no hay VCS disponible
set EAS_NO_VCS=1

echo.
echo ✅ Verificando sesión Expo...
call npx eas whoami >nul 2>&1
if errorlevel 1 (
    echo ⚠️  No estás autenticado en Expo.
    echo Abriendo https://expo.dev/login ...
    start https://expo.dev/login
    echo.
    call npx eas login
    if errorlevel 1 (
        echo ❌ Login cancelado o fallido.
        pause
        exit /b 1
    )
)

echo.
echo 🚀 Preparado para generar el APK.
echo.
echo Opciones de compilación:
echo 1. Nube (recomendado)
echo 2. Local

title QCQualityMobile - Generador de APK
set /p BUILD_TYPE="Elige opción (1 o 2): "

if "%BUILD_TYPE%"=="1" (
    echo.
    echo 🌐 Build en la nube usando EAS...
    call npx eas build --platform android --profile preview
) else if "%BUILD_TYPE%"=="2" (
    echo.
    echo 💻 Build local usando EAS...
    call npx eas build --platform android --profile preview --local
) else (
    echo ❌ Opción inválida.
    pause
    exit /b 1
)

if errorlevel 1 (
    echo.
    echo ❌ Error durante la compilación.
    pause
    exit /b 1
)

echo.
echo ✅ Compilación finalizada.
echo Busca el enlace de descarga en la salida de EAS o en https://expo.dev/accounts/tu-usuario/builds

echo.
echo Si usaste build local, el archivo APK puede estar en el directorio de salida de EAS.
echo.
pause
