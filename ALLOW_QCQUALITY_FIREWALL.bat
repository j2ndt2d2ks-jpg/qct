@echo off
REM Permite el puerto 3000 para QC QUALITY en el Firewall de Windows.
netsh advfirewall firewall add rule name="QC QUALITY 3000 TCP" dir=in action=allow protocol=TCP localport=3000
netsh advfirewall firewall add rule name="QC QUALITY 3000 UDP" dir=in action=allow protocol=UDP localport=3000
echo.
echo Regla creada. Si el comando falla, ejecuta este archivo como Administrador.
pause
