@echo off
echo ===========================================
echo   QC QUALITY MOBILE - INSTALACION APK
echo ===========================================
echo.

cd "QCQualityMobile"

echo [1/4] Instalando dependencias...
call npm install
if %errorlevel% neq 0 (
    echo ❌ Error instalando dependencias
    pause
    exit /b 1
)

echo.
echo [2/4] Instalando Expo CLI global...
call npm install -g @expo/cli
if %errorlevel% neq 0 (
    echo ❌ Error instalando Expo CLI
    pause
    exit /b 1
)

echo.
echo [3/4] Verificando Expo...
call expo --version
if %errorlevel% neq 0 (
    echo ❌ Error con Expo CLI
    pause
    exit /b 1
)

echo.
echo [4/4] Verificando dependencias...
call npx expo install --fix
if %errorlevel% neq 0 (
    echo ❌ Error verificando dependencias
    pause
    exit /b 1
)

echo.
echo ✅ Instalación completada!
echo.
echo Para buildear el APK:
echo   cd QCQualityMobile
echo   npx expo run:android
echo.
echo O para desarrollo:
echo   npm start
echo.
pause