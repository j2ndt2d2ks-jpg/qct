@echo off
chcp 65001 >nul
title QC QUALITY v4.3 - Iniciando...
color 0A

echo.
echo  ╔══════════════════════════════════════════════╗
echo  ║          QC QUALITY v4.3 - INICIO           ║
echo  ╚══════════════════════════════════════════════╝
echo.

cd /d "%~dp0"
echo  📁 Carpeta: %~dp0
echo.

:: Verificar Node.js
node -v >nul 2>&1
if errorlevel 1 (
    echo  ❌ ERROR: Node.js no está instalado.
    echo  👉 Descárgalo de: https://nodejs.org
    pause & exit /b 1
)
for /f "tokens=*" %%i in ('node -v') do set NODE_VER=%%i
echo  ✅ Node.js detectado: %NODE_VER%

:: Instalar dependencias si no existen
if not exist "node_modules\" (
    echo.
    echo  📦 Instalando dependencias...
    npm install
    if errorlevel 1 (
        echo  ❌ Error al instalar. Ejecuta como Administrador.
        pause & exit /b 1
    )
    echo  ✅ Dependencias instaladas.
)

:: Crear .env si no existe
if not exist ".env" (
    echo.
    echo  🔑 Creando archivo .env con clave JWT segura...
    node -e "const c=require('crypto');const k=c.randomBytes(32).toString('hex');const fs=require('fs');fs.writeFileSync('.env','JWT_SECRET='+k+'\n');console.log('✅ .env creado con clave aleatoria segura.');"
)

:: Crear carpeta data si no existe
if not exist "data\" (
    mkdir data
    echo  📁 Carpeta data\ creada para la base de datos.
)

:: Generar certificado SSL si no existe
if not exist "certs\cert.pem" (
    echo.
    echo  🔒 Generando certificado HTTPS...
    node generate-cert.js
    if errorlevel 1 (
        echo  ⚠️  No se pudo generar certificado. El servidor usará HTTP.
    ) else (
        echo  ✅ Certificado generado. El navegador pedirá confirmación la primera vez.
    )
)

:: Liberar puertos
echo.
echo  🔍 Verificando puertos...
for %%p in (3000 3001 3002 3443 3444) do (
    for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":%%p "') do (
        echo  ⚠️  Puerto %%p ocupado (PID: %%a) - liberando...
        taskkill /PID %%a /F >nul 2>&1
        timeout /t 1 >nul
    )
)
echo  ✅ Puertos listos.
echo.

:: Agregar regla de Windows Firewall para HTTP 3002 si no existe
for /f "tokens=*" %%r in ('netsh advfirewall firewall show rule name="QC QUALITY HTTP 3002" 2^>nul ^| findstr /C:"Regla no encontrada"') do set RULE_NOT_FOUND=%%r
if defined RULE_NOT_FOUND (
    echo  🔐 Agregando regla de firewall para el puerto 3002...
    netsh advfirewall firewall add rule name="QC QUALITY HTTP 3002" dir=in action=allow protocol=TCP localport=3002 profile=private,public >nul 2>&1
    if errorlevel 1 (
        echo  ⚠️  No se pudo agregar la regla de firewall. Ejecuta como Administrador.
    ) else (
        echo  ✅ Regla de firewall agregada para el puerto 3002.
    )
) else (
    echo  ✅ Regla de firewall para el puerto 3002 ya existe.
)

echo.
:: Abrir navegador en HTTP puerto 3002
start "" /b cmd /c "timeout /t 2 >nul && start http://localhost:3002"

:: Iniciar servidor
echo  🚀 Iniciando servidor QC QUALITY...
echo  ════════════════════════════════════════════════
echo  Desde esta PC:
echo    👉 http://localhost:3002
echo    👉 http://127.0.0.1:3002
echo  
echo  Desde otro equipo en la red:
echo    👉 http://192.168.1.100:3002
echo  ════════════════════════════════════════════════
echo.
node server.js

echo.
echo  ⚠️  El servidor se detuvo.
pause
