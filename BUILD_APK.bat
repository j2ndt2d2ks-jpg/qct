@echo off
echo ===========================================
echo   QC QUALITY MOBILE - BUILD APK
echo ===========================================
echo.

cd "QCQualityMobile"

echo [1/3] Verificando dependencias...
call npx expo install --fix
if %errorlevel% neq 0 (
    echo ❌ Error verificando dependencias
    pause
    exit /b 1
)

echo.
echo [2/3] Limpiando cache...
call npx expo start --clear
timeout /t 5 /nobreak > nul

echo.
echo [3/3] Iniciando servidor de desarrollo...
echo.
echo ✅ Listo! El APK se puede buildear desde:
echo    • Expo Go (escanea QR)
echo    • Android Studio
echo    • Comando: npx expo run:android
echo.
echo 📱 Para APK de producción:
echo    npx expo run:android --variant=release
echo.
echo 🔗 URL del servidor backend: http://localhost:3002
echo    Asegúrate de que esté corriendo.
echo.

call npx expo start

pause