# 🔧 GUÍA DE ADMINISTRACIÓN - QC QUALITY v4.3

## 👨‍💼 ROL: ADMINISTRADOR

El administrador **configura todo el sistema** para que el inspector solo pueda trabajar con datos válidos.

---

## ⚙️ PANEL DE ADMINISTRACIÓN (3 pestañas)

### 1️⃣ **TOLERANCIAS** 
**Ubicación:** Panel Admin → Pestaña "⚙️ Tolerancias"

Define los límites de defectos permitidos para cada tipo de inspección:

| Tipo | Para Calidad | Para Condición | Uso |
|------|-------------|----------------|-----|
| **Premium** | 3% OBS, 5% RECH | 2% OBS, 4% RECH | Frutas de exportación máxima calidad |
| **Estándar** | 5% OBS, 8% RECH | 4% OBS, 7% RECH | Inspecciones normales (DEFAULT) |
| **Laxa** | 8% OBS, 12% RECH | 6% OBS, 10% RECH | Inspecciones flexibles/recepción |

**¿Cómo funciona?**
- El inspector selecciona una tolerancia al crear inspección
- El sistema **calcula automáticamente** las notas (1, 2, 3, 4) según los defectos %
- **Nota 1 = Excelente** (defectos ≤ OBS/2)
- **Nota 2 = Bueno** (defectos ≤ OBS)
- **Nota 3 = Observación** (defectos ≤ RECH)
- **Nota 4 = Rechazo** (defectos > RECH o hay pudrición)

---

### 2️⃣ **ZONAS** 
**Ubicación:** Panel Admin → Pestaña "📍 Zonas"

Configura las zonas productivas de tu operación:

```
✅ Agregar zona: escribe nombre y haz clic en "+ Agregar"
   Ejemplo: "Zona Norte", "Zona Centro", "Zona Sur"

❌ Eliminar zona: haz clic en el botón 🗑️
   Nota: Elimina también los productores de esa zona
```

**¿Qué ve el inspector?**
- En el Wizard inicial, selecciona la zona donde trabajará
- Solo ve productores de esa zona

---

### 3️⃣ **PRODUCTORES** 
**Ubicación:** Panel Admin → Pestaña "🏭 Productores"

Vincula productores a zonas (ellos son tus clientes/proveedores):

```
Pasos:
1. Selecciona ZONA
2. Escribe nombre del productor
   Ejemplo: "Productor A - Zona Norte"
3. Haz clic en "+ Agregar"

Editar: haz clic en ✏️ (cambiar nombre)
Eliminar: haz clic en 🗑️
```

**¿Qué ve el inspector?**
- Solo ve productores de su zona seleccionada
- Cada inspección queda vinculada a un productor específico

---

### 4️⃣ **USUARIOS** 
**Ubicación:** Panel Admin → Pestaña "👤 Usuarios"

Gestiona inspectores y accesos:

```
Crear Usuario:
- Usuario: tu_inspector_1
- Contraseña: ••••••
- Clic en "+ Agregar"

Cambiar tu contraseña:
- Contraseña actual: ••••••
- Nueva contraseña: ••••••
- Clic en "Cambiar contraseña"

Eliminar usuario: clic en 🗑️
(No puedes eliminar tu propio usuario)
```

---

## 👨‍🔬 ROL: INSPECTOR

El inspector **SOLO** puede:
- ✅ Crear inspecciones con datos que el admin configuró
- ✅ Registrar muestras y defectos
- ✅ Ver notas calculadas automáticamente
- ✅ Generar informes

No puede:
- ❌ Crear zonas
- ❌ Crear productores
- ❌ Cambiar tolerancias
- ❌ Crear otros inspectores

---

## 🔄 FLUJO COMPLETO

### Para el ADMIN:
1. **Accede:** http://localhost:3001
2. **Login:** admin / 1234
3. **Haz clic:** ⚙️ Config (arriba derecha)
4. **Configura:**
   - ⚙️ Tolerancias → Ajusta límites de defectos
   - 📍 Zonas → Agrega tus zonas operativas
   - 🏭 Productores → Agrega productores por zona
   - 👤 Usuarios → Crea inspectores

### Para el INSPECTOR:
1. **Accede:** http://localhost:3001
2. **Login:** Con usuario creado por admin
3. **Usa el Wizard:**
   - Selecciona ZONA (solo las disponibles)
   - Selecciona PRODUCTOR (solo de esa zona)
   - Selecciona MÓDULO (tipo de fruta)
4. **Nueva Inspección:**
   - Rellena datos del lote (exportador, variedad, calibre, tolerancia, etc.)
   - Los selectores **solo muestran opciones válidas**
5. **Agrega Muestras:**
   - Mediciones (peso, diámetro, etc.)
   - Registra defectos (calidad, condición, bayas)
   - El sistema calcula automáticamente notas y resultado
6. **Genera Informe:**
   - Pestaña "📄 Informe" → Ver completo
   - Botón "🖨️ Imprimir" → Imprime profesional

---

## 💡 CASOS DE USO

### Caso 1: Nuevo inspector entra a trabajar
```
ADMIN:
1. ⚙️ Config → 👤 Usuarios
2. Agregar Inspector:
   - Usuario: carlos_inspector
   - Contraseña: segura123
3. Clic en "+ Agregar"

INSPECTOR (Carlos):
1. http://localhost:3001
2. Usuario: carlos_inspector
3. Contraseña: segura123
4. Puede crear inspecciones inmediatamente
```

### Caso 2: Agrega nuevo productor
```
ADMIN:
1. ⚙️ Config → 🏭 Productores
2. Selecciona zona: "Zona Norte"
3. Nombre: "Productor Nuevo - Norte"
4. Clic "+ Agregar"

INSPECTOR:
1. Siguiente día → ⚙️ Config → Ver productores
2. Puede seleccionar "Productor Nuevo - Norte"
3. Puede hacer inspecciones a ese productor
```

### Caso 3: Cambiar estándares de calidad
```
ADMIN:
1. ⚙️ Config → ⚙️ Tolerancias
2. Busca "Estándar" (la más usada)
3. Cambiar límites:
   - Calidad OBS de 5% → 6%
   - Calidad RECH de 8% → 10%
4. El cambio aplica inmediatamente

INSPECTOR:
1. Siguiente inspección con tolerancia "Estándar"
2. Los cálculos usan los nuevos límites
3. Las notas se asignan automáticamente
```

---

## 🎯 RESUMEN

**ADMIN configura:**
- ✅ Tolerancias (Premium/Estándar/Laxa)
- ✅ Zonas operativas
- ✅ Productores por zona
- ✅ Inspectores (usuarios)

**INSPECTOR trabaja con:**
- ✅ Lo que admin configuró
- ✅ Datos válidos del sistema
- ✅ Cálculos automáticos
- ✅ Informes profesionales

---

## 🆘 SOLUCIÓN DE PROBLEMAS

### "El inspector no ve productores"
→ Admin debe agregar productores a la zona del inspector

### "Las notas no se calculan"
→ Revisar que la tolerancia esté seleccionada en la inspección

### "¿Cómo cambio la contraseña del admin?"
→ ⚙️ Config → 👤 Usuarios → Cambiar contraseña

### "Necesito eliminar todo y empezar de cero"
→ En navegador, abre Developer Tools → Application → localStorage → Elimina "qcquality-v9"

---

**Versión:** QC QUALITY v4.3  
**Última actualización:** 30 de abril 2026  
**Soporte:** Sistema local - sin conexión a internet necesaria
