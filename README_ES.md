# 🎯 QC QUALITY v4.3 - Sistema de Control de Calidad

Sistema integral de inspección y control de calidad de frutas, con aplicaciones web y móvil.

---

## 🚀 INICIO RÁPIDO

### Opción 1: Usar INICIAR.bat (Recomendado)
Simplemente haz doble clic en `INICIAR.bat`:
```
c:\Users\pedro\Desktop\QC FANS\QC QUALITY\INICIAR.bat
```

Se abrirá automáticamente en `http://localhost:3002`

### Opción 2: Línea de comandos manual
```bash
cd c:\Users\pedro\Desktop\QC FANS\QC QUALITY
npm start
```

### Credenciales por defecto
```
Usuario: admin
Contraseña: 1234
```

---

## 📋 CARACTERÍSTICAS

### Web App (qc-enhanced-v4.html)
- ✅ **Multi-fruit support:** Uva, Palta, Manzana, Pera, Cereza, Cítricos
- ✅ **Inspecciones de calidad** con defectos específicos
- ✅ **Cálculo automático** de notas (1=excelente, 4=rechazado)
- ✅ **Reportes personalizados** en PDF/Print
- ✅ **Exportación de datos:** JSON, CSV, TXT
- ✅ **Panel administrativo** para configuración
- ✅ **Tolerancias configurables** por tipo de fruta
- ✅ **Persistencia offline** con localStorage

### Mobile App (React Native)
- 📱 Versión de bolsillo de la web app
- 🔄 Sincronización con servidor
- 📊 Reportes y gráficos
- 🔐 Autenticación JWT

---

## 🔗 ACCESO A LA APLICACIÓN

### Desde esta computadora:
```
🌐 http://localhost:3002
🌐 http://127.0.0.1:3002
```

### Desde otro equipo en la red Wi-Fi:
```
🌐 http://192.168.1.100:3002
```

**Nota:** Requiere que el Firewall de Windows esté configurado correctamente (ver más abajo).

---

## 🔧 CONFIGURACIÓN

### Puertos disponibles
El servidor intenta usar estos puertos en orden:
1. **3002** (Preferido)
2. **3000** (Si 3002 está ocupado)
3. **3001** (Si 3000 está ocupado)
4. **3003** (Última opción)

### Base de datos
- **Tipo:** SQLite3
- **Ubicación:** `data/qc.db`
- **Se inicializa automáticamente** con tablas necesarias

### Autenticación
- **Sistema:** JWT (JSON Web Tokens)
- **Encriptación:** Bcrypt
- **Token expira:** Al reiniciar el servidor (usar .env para JWT_SECRET persistente)

---

## 🔐 SEGURIDAD - Firewall de Windows

Para acceder desde otro equipo en la red, necesitas permitir el puerto 3002:

### Para Administradores (Automático):
```batch
netsh advfirewall firewall add rule name="QC QUALITY HTTP 3002" ^
  dir=in action=allow protocol=TCP localport=3002 profile=private
```

### O manualmente desde Windows Firewall:
1. Abre "Windows Defender Firewall" > "Configuración Avanzada"
2. Click derecho en "Reglas de entrada" > "Nueva regla"
3. Selecciona "Puerto" > "Siguiente"
4. Elige "TCP" y puerto "3002"
5. Permitir la conexión
6. Selecciona "Privada" (red local)
7. Nombre: "QC QUALITY"

---

## 📱 GENERAR APK (Android)

### Método 1: EAS CLI (Recomendado - Cloud Build)

1. Crea cuenta en https://expo.dev

2. Ejecuta el script:
```batch
c:\Users\pedro\Desktop\QC FANS\QC QUALITY\GENERAR_APK.bat
```

O manual:
```bash
cd QCQualityMobile
npm install -g eas-cli
eas login
eas build --platform android
```

El APK se descargará automáticamente.

### Método 2: Android Studio (Local Build)

Requiere:
- Android Studio instalado
- Java JDK 11+
- SDK de Android (API 30+)

```bash
cd QCQualityMobile
npx expo prebuild --clean
cd android
./gradlew assembleRelease
```

El APK estará en: `android/app/build/outputs/apk/release/`

### Método 3: Instalar Java y compilar localmente

```bash
# Descargar Java JDK desde https://www.oracle.com/java/technologies/downloads/
# Luego:
cd QCQualityMobile
npm run build:android
```

---

## 🛠️ TROUBLESHOOTING

### "No se puede conectar a http://localhost:3002"

**Solución:**
1. Verifica que el servidor esté corriendo (deberías ver el output en la terminal)
2. Intenta con `http://127.0.0.1:3002`
3. Limpia cache del navegador (Ctrl+Shift+Del)
4. Prueba en incógnito
5. Verifica que no hay otro servicio usando puerto 3002:
```powershell
netstat -ano | findstr ":3002"
```

### "No se puede conectar desde otro equipo"

**Soluciones:**
1. Verifica que ambos equipos están en la misma red Wi-Fi
2. Confirma la IP correcta:
```powershell
ipconfig | findstr "IPv4"
```
3. Habilita el Firewall de Windows para el puerto 3002 (ver "Seguridad" arriba)
4. Intenta ping desde el otro equipo:
```powershell
ping 192.168.1.100
```

### "El servidor se detiene sin razón"

**Causas comunes:**
1. El archivo `qc-enhanced-v4.html` no existe o está dañado
2. Falta la carpeta `data/`
3. Error en la base de datos

**Soluciones:**
1. Verifica que `qc-enhanced-v4.html` existe en la raíz (164KB aprox)
2. Crea manualmente `data/` si no existe:
```bash
mkdir data
```
3. Revisa los logs en la terminal

### "No puedo generar el APK"

**Si dice "Java no encontrado":**
- Descarga Java JDK desde https://www.oracle.com/java/
- Instala y configura la variable de entorno JAVA_HOME

**Si EAS falla:**
- Verifica que `eas login` fue exitoso
- Asegúrate de tener conexión a internet
- Revisa que tu cuenta de Expo está validada

---

## 📊 ESTRUCTURA DEL PROYECTO

```
QC QUALITY/
├── server.js              # Backend Express.js
├── qc-enhanced-v4.html    # Web app (SPA)
├── INICIAR.bat            # Launcher (Windows)
├── GENERAR_APK.bat        # APK builder
├── package.json           # Dependencias Node
├── .env                   # Variables de entorno (auto-generado)
│
├── data/
│   └── qc.db             # Base de datos SQLite3
│
├── QCQualityMobile/       # App React Native
│   ├── app/              # Pantallas (expo-router)
│   ├── services/         # API client
│   ├── android/          # Build Android
│   └── package.json
│
└── uploads/              # Carpeta para archivos
```

---

## 🔑 VARIABLES DE ENTORNO

Archivo `.env` (auto-generado):
```env
JWT_SECRET=abcdef0123456789...  # Cambia esto en producción
NODE_ENV=development
```

---

## 📡 ENDPOINTS API

### Autenticación
```
POST /api/login
Content-Type: application/json
{
  "usuario": "admin",
  "contraseña": "1234"
}
```

### Obtener frutas disponibles
```
GET /api/frutas
```

### Guardar inspección
```
POST /api/registros
Authorization: Bearer <token>
Content-Type: application/json
{
  "fruta": "uva",
  "lote": "123",
  "defectos": {...}
}
```

### Más endpoints...
Ver documentación en `ADMIN_GUIDE.md`

---

## 🐛 REPORTING

Si encuentras bugs:
1. Abre F12 (DevTools) en el navegador
2. Copia los errores de la consola
3. Anota qué acción los causó
4. Comparte la información

---

## 📞 SOPORTE

**Para problemas comunes:**
1. Revisa esta documentación
2. Consulta `ADMIN_GUIDE.md`
3. Verifica logs del servidor (ventana del terminal)

---

**Versión:** 4.3  
**Última actualización:** 2026-05-02  
**Estado:** ✅ Funcionando en puerto 3002
