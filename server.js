const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const jwt = require('jwt-simple');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const os = require('os');
const socketIo = require('socket.io');

// ── Cargar variables de entorno desde .env si existe ──────────────────────
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8')
    .split('\n')
    .filter(l => l && !l.startsWith('#') && l.includes('='))
    .forEach(l => {
      const [key, ...vals] = l.split('=');
      process.env[key.trim()] = vals.join('=').trim();
    });
}

const SALT_ROUNDS = 10;

const app = express();

// ── SECRET KEY: desde variable de entorno obligatoriamente en producción ───
const SECRET_KEY = process.env.JWT_SECRET || (() => {
  const fallback = require('crypto').randomBytes(32).toString('hex');
  console.warn('⚠️  JWT_SECRET no definido en .env — usando clave aleatoria temporal.');
  console.warn('    Los tokens expiran al reiniciar. Define JWT_SECRET en el archivo .env');
  return fallback;
})();

// ── CORS: acepta localhost y cualquier IP de red local ───────────────────
const isLocalOrigin = (origin) => {
  if (!origin) return true;
  return /^(http:\/\/localhost|http:\/\/127\.0\.0\.1|http:\/\/192\.168\.\d+\.\d+|http:\/\/10\.0\.2\.2)(:\d+)?$/.test(origin);
};
app.use(cors({
  origin: function(origin, callback) {
    if (!origin || isLocalOrigin(origin)) return callback(null, true);
    callback(new Error('Origen no permitido: ' + origin));
  },
  credentials: true
}));

// ── RATE LIMITING: máximo 10 intentos de login por IP en 15 minutos ───────
const loginAttempts = new Map();
function rateLimit(req, res, next) {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000; // 15 minutos
  const maxAttempts = 10;
  const record = loginAttempts.get(ip) || { count: 0, resetAt: now + windowMs };
  if (now > record.resetAt) { record.count = 0; record.resetAt = now + windowMs; }
  if (record.count >= maxAttempts) {
    const waitSec = Math.ceil((record.resetAt - now) / 1000);
    return res.status(429).json({ error: `Demasiados intentos. Espera ${waitSec}s.` });
  }
  record.count++;
  loginAttempts.set(ip, record);
  next();
}
// Limpia el mapa cada hora para no acumular IPs viejas en memoria
setInterval(() => {
  const now = Date.now();
  for (const [ip, r] of loginAttempts) { if (now > r.resetAt) loginAttempts.delete(ip); }
}, 60 * 60 * 1000);

app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => {
  
const htmlFiles = [
    path.join(__dirname, 'qc-enhanced-v4.html'),
    path.join(__dirname, 'qc-work.html'),
    path.join(__dirname, 'qc-enhanced.html')
  ];
  for (const htmlFile of htmlFiles) {
    if (fs.existsSync(htmlFile)) return res.sendFile(htmlFile);
  }
  const idx = path.join(__dirname, 'public', 'index.html');
  if (fs.existsSync(idx)) return res.sendFile(idx);
  res.send('<h2>QC Quality Server corriendo ✅ — Coloca qc-enhanced-v4.html o qc-enhanced.html en esta carpeta.</h2>');
});

// ── BASE DE DATOS ─────────────────────────────────────────────────────────────
// ── BASE DE DATOS: en carpeta /data, fuera del root público ───────────────
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { mode: 0o700 });
const DB_PATH = path.join(DATA_DIR, 'qc.db');

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) { console.error('❌ Error BD:', err.message); }
  else { console.log('✅ Base de datos conectada'); initDB(); }
});

function initDB() {
  db.serialize(() => {

    // ── Tablas existentes ──────────────────────────────────────────────────────
    db.run(`CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY,
      username TEXT UNIQUE,
      password TEXT,
      rol TEXT DEFAULT 'inspector',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS registros (
      id INTEGER PRIMARY KEY,
      offline_id TEXT UNIQUE,
      datos TEXT,
      usuario TEXT,
      zona TEXT,
      productor TEXT,
      modulo TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS lotes (
      id INTEGER PRIMARY KEY,
      numero TEXT UNIQUE,
      productor TEXT,
      variedad TEXT,
      estado TEXT DEFAULT 'transcurso',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS muestras (
      id INTEGER PRIMARY KEY,
      lote_id INTEGER,
      pallet_numero TEXT,
      fecha_emb TEXT,
      cajas_pallet INTEGER,
      peso_neto DECIMAL,
      peso_baya DECIMAL,
      diametro_medio DECIMAL,
      diametro_minimo DECIMAL,
      diametro_maximo DECIMAL,
      numero_racimos INTEGER,
      nota_calidad DECIMAL,
      nota_condicion DECIMAL,
      nota_general DECIMAL,
      estado TEXT,
      datos_completos TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (lote_id) REFERENCES lotes(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS auditoria (
      id INTEGER PRIMARY KEY,
      usuario TEXT,
      accion TEXT,
      detalle TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // ── NUEVAS TABLAS ──────────────────────────────────────────────────────────

    // Productores: el configurador los crea, el inspector los ve en su formulario
    db.run(`CREATE TABLE IF NOT EXISTS productores (
      id INTEGER PRIMARY KEY,
      codigo TEXT UNIQUE,
      nombre TEXT NOT NULL,
      zona TEXT,
      activo INTEGER DEFAULT 1,
      created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Embalajes: tipos de embalaje disponibles para seleccionar al registrar muestra
    db.run(`CREATE TABLE IF NOT EXISTS embalajes (
      id INTEGER PRIMARY KEY,
      codigo TEXT UNIQUE,
      nombre TEXT NOT NULL,
      descripcion TEXT,
      activo INTEGER DEFAULT 1,
      created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Configuración de tolerancias y parámetros — guardados como clave/valor JSON
    // Así el configurador cambia un valor → se persiste → inspector ve lo actualizado
    db.run(`CREATE TABLE IF NOT EXISTS configuracion (
      id INTEGER PRIMARY KEY,
      clave TEXT UNIQUE NOT NULL,
      valor TEXT NOT NULL,
      descripcion TEXT,
      updated_by TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Muestras enviadas por inspectors
    db.run(`CREATE TABLE IF NOT EXISTS muestras_enviadas (
      id INTEGER PRIMARY KEY,
      inspector TEXT NOT NULL,
      cantidad INTEGER,
      datos TEXT,
      estado TEXT DEFAULT 'pendiente',
      enviado_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      revisado_por TEXT,
      revisado_at DATETIME
    )`);

    // Notificaciones para el admin
    db.run(`CREATE TABLE IF NOT EXISTS notificaciones (
      id INTEGER PRIMARY KEY,
      usuario TEXT NOT NULL,
      tipo TEXT,
      mensaje TEXT,
      inspector TEXT,
      cantidad_muestras INTEGER,
      leida INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // ── Datos por defecto ──────────────────────────────────────────────────────
    // Insertar usuarios por defecto con contraseñas hasheadas (solo si no existen)
    db.get(`SELECT id FROM usuarios WHERE username = 'admin'`, (err, row) => {
      if (!row) {
        const hashAdmin = bcrypt.hashSync('1234', SALT_ROUNDS);
        db.run(`INSERT INTO usuarios (username, password, rol) VALUES ('admin', ?, 'admin')`, [hashAdmin]);
      }
    });
    db.get(`SELECT id FROM usuarios WHERE username = 'inspector1'`, (err, row) => {
      if (!row) {
        const hashInsp = bcrypt.hashSync('1234', SALT_ROUNDS);
        db.run(`INSERT INTO usuarios (username, password, rol) VALUES ('inspector1', ?, 'inspector')`, [hashInsp]);
      }
    });

    // Productores de ejemplo
    db.run(`INSERT OR IGNORE INTO productores (codigo, nombre, zona, created_by) VALUES ('PROD-001','Productor Demo 1','Zona Norte','admin')`);
    db.run(`INSERT OR IGNORE INTO productores (codigo, nombre, zona, created_by) VALUES ('PROD-002','Productor Demo 2','Zona Sur','admin')`);

    // Embalajes de ejemplo
    db.run(`INSERT OR IGNORE INTO embalajes (codigo, nombre, descripcion, created_by) VALUES ('EMB-001','Caja 8.2kg','Caja estándar exportación 8.2 kg','admin')`);
    db.run(`INSERT OR IGNORE INTO embalajes (codigo, nombre, descripcion, created_by) VALUES ('EMB-002','Caja 4.5kg','Caja media 4.5 kg','admin')`);

    // Tolerancias por defecto
    const toleranciasDefault = [
      ['tolerancia_peso_min',     '8.0',   'Peso mínimo por caja (kg)'],
      ['tolerancia_peso_max',     '8.4',   'Peso máximo por caja (kg)'],
      ['tolerancia_baya_min',     '12.0',  'Diámetro mínimo baya (mm)'],
      ['tolerancia_baya_max',     '24.0',  'Diámetro máximo baya (mm)'],
      ['tolerancia_defecto_max',  '5.0',   'Porcentaje máximo de defectos permitido (%)'],
      ['nota_calidad_min',        '7.0',   'Nota mínima de calidad'],
      ['nota_condicion_min',      '7.0',   'Nota mínima de condición'],
      ['nota_general_min',        '7.0',   'Nota general mínima para aprobar'],
      ['racimos_min',             '2',     'Número mínimo de racimos por caja'],
      ['racimos_max',             '10',    'Número máximo de racimos por caja'],
    ];
    toleranciasDefault.forEach(([clave, valor, descripcion]) => {
      db.run(`INSERT OR IGNORE INTO configuracion (clave, valor, descripcion, updated_by)
              VALUES (?, ?, ?, 'system')`, [clave, valor, descripcion]);
    });

    console.log('✅ Tablas inicializadas (productores, embalajes, configuracion, muestras_enviadas, notificaciones)');
  });
}

// ── MIDDLEWARE AUTH ───────────────────────────────────────────────────────────
function verificarToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token requerido' });
  try {
    req.usuario = jwt.decode(token, SECRET_KEY);
    next();
  } catch {
    res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

function soloAdmin(req, res, next) {
  if (req.usuario.rol !== 'admin') return res.status(403).json({ error: 'Solo administrador' });
  next();
}

// ══════════════════════════════════════════════════════════════════════════════
//  ENDPOINTS EXISTENTES
// ══════════════════════════════════════════════════════════════════════════════

app.get('/ping', (req, res) => {
  res.json({ ok: true, version: '4.3', ts: Date.now() });
});

app.get('/phone-test', (req, res) => {
  const remoteIp = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim();
  console.log('📱 Phone connection test from:', remoteIp || 'unknown');
  res.send(`
    <html>
      <head><title>QC QUALITY Phone Test</title></head>
      <body style="font-family: Arial, sans-serif; padding: 24px; background:#f4f4f4; color:#111;">
        <h1 style="color:#1f2937;">QC QUALITY - Test de Conexión</h1>
        <p>Conexión recibida desde:<br><strong>${remoteIp || 'desconocida'}</strong></p>
        <p>Servidor accesible en puerto: <strong>${server ? server.address().port : 3000}</strong></p>
        <p>Si ves esta página en tu teléfono, la red y el servidor funcionan.</p>
      </body>
    </html>
  `);
});

app.post('/login', rateLimit, (req, res) => {
  const { username, password } = req.body;
  console.log('📝 POST /login:', { username, password, bodyKeys: Object.keys(req.body) });
  if (!username || !password) return res.status(400).json({ error: 'Faltan credenciales' });
  db.get(`SELECT * FROM usuarios WHERE username = ?`, [username], (err, user) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!user) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    const valid = bcrypt.compareSync(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    const token = jwt.encode(
      { id: user.id, username: user.username, rol: user.rol, exp: Math.floor(Date.now()/1000) + 86400 },
      SECRET_KEY
    );
    res.json({ token, usuario: user.username, rol: user.rol });
  });
});

// REGISTROS
app.get('/registros', verificarToken, (req, res) => {
  const limit = req.query.limit || 200;
  db.all(`SELECT * FROM registros ORDER BY created_at DESC LIMIT ?`, [limit], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows.map(r => ({ ...r, datos: JSON.parse(r.datos || '{}') })));
  });
});

app.post('/registros', verificarToken, (req, res) => {
  const { datos, zona, productor, modulo } = req.body;
  const datosStr = typeof datos === 'string' ? datos : JSON.stringify(datos);
  db.run(
    `INSERT INTO registros (datos, usuario, zona, productor, modulo) VALUES (?,?,?,?,?)`,
    [datosStr, req.usuario.username, zona || '', productor || '', modulo || ''],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      auditoria(req.usuario.username, 'CREAR_REGISTRO', `id=${this.lastID} zona=${zona} modulo=${modulo}`);
      res.json({ id: this.lastID, mensaje: 'Registro guardado en servidor ✅' });
    }
  );
});

// ── SYNC: sube registros offline pendientes ────────────────────────────────
// Body: { registros: [ { offline_id, datos, zona, productor, modulo, created_at }, ... ] }
// Responde: { subidos, duplicados, errores }
app.post('/sync', verificarToken, (req, res) => {
  const { registros } = req.body;
  if (!Array.isArray(registros) || registros.length === 0) {
    return res.status(400).json({ error: 'Se esperan registros[]' });
  }

  let subidos = 0, duplicados = 0, errores = 0;
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO registros (offline_id, datos, usuario, zona, productor, modulo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  registros.forEach(r => {
    if (!r.offline_id) { errores++; return; }
    const datosStr = typeof r.datos === 'string' ? r.datos : JSON.stringify(r.datos);
    try {
      stmt.run(
        [r.offline_id, datosStr, req.usuario.username, r.zona || '', r.productor || '', r.modulo || '', r.created_at || null],
        function(err) {
          if (err) { errores++; }
          else if (this.changes === 0) { duplicados++; }
          else { subidos++; }
        }
      );
    } catch { errores++; }
  });

  stmt.finalize(() => {
    auditoria(req.usuario.username, 'SYNC', `subidos=${subidos} duplicados=${duplicados} errores=${errores}`);
    res.json({ subidos, duplicados, errores, total: registros.length });
  });
});

app.delete('/registros/:id', verificarToken, (req, res) => {
  db.run(`DELETE FROM registros WHERE id = ?`, [req.params.id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'No encontrado' });
    auditoria(req.usuario.username, 'ELIMINAR_REGISTRO', `id=${req.params.id}`);
    res.json({ mensaje: 'Eliminado' });
  });
});

// LOTES
app.get('/lotes', verificarToken, (req, res) => {
  db.all(`SELECT * FROM lotes ORDER BY created_at DESC`, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/lotes', verificarToken, (req, res) => {
  const { numero, productor, variedad } = req.body;
  db.run(`INSERT INTO lotes (numero, productor, variedad) VALUES (?,?,?)`,
    [numero, productor, variedad], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: this.lastID, mensaje: 'Lote creado' });
  });
});

// MUESTRAS
app.get('/muestras', verificarToken, (req, res) => {
  const { lote_id } = req.query;
  const sql = lote_id
    ? `SELECT * FROM muestras WHERE lote_id = ? ORDER BY created_at DESC`
    : `SELECT * FROM muestras ORDER BY created_at DESC`;
  const params = lote_id ? [lote_id] : [];
  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/muestras', verificarToken, (req, res) => {
  const d = req.body;
  db.run(`INSERT INTO muestras (
    lote_id, pallet_numero, fecha_emb, cajas_pallet, peso_neto, peso_baya,
    diametro_medio, diametro_minimo, diametro_maximo, numero_racimos,
    nota_calidad, nota_condicion, nota_general, estado, datos_completos
  ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [d.lote_id, d.pallet_numero, d.fecha_emb, d.cajas_pallet, d.peso_neto, d.peso_baya,
     d.diametro_medio, d.diametro_minimo, d.diametro_maximo, d.numero_racimos,
     d.nota_calidad, d.nota_condicion, d.nota_general, d.estado,
     JSON.stringify(d)],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, mensaje: 'Muestra guardada' });
    }
  );
});

// USUARIOS
app.get('/usuarios', verificarToken, soloAdmin, (req, res) => {
  db.all(`SELECT id, username, rol, created_at FROM usuarios`, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/usuarios', verificarToken, soloAdmin, (req, res) => {
  const { username, password, rol } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
  const hashed = bcrypt.hashSync(password, SALT_ROUNDS);
  db.run(`INSERT INTO usuarios (username, password, rol) VALUES (?,?,?)`,
    [username, hashed, rol || 'inspector'], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    auditoria(req.usuario.username, 'CREAR_USUARIO', `username=${username} rol=${rol || 'inspector'}`);
    res.json({ id: this.lastID, mensaje: 'Usuario creado' });
  });
});

// Cambiar contraseña — cualquier usuario puede cambiar la suya; admin puede cambiar la de cualquiera
app.put('/usuarios/:id/password', verificarToken, (req, res) => {
  const { password_actual, nueva_password } = req.body;
  const targetId = parseInt(req.params.id);
  const esAdmin = req.usuario.rol === 'admin';
  const esPropioUsuario = req.usuario.id === targetId;

  if (!esAdmin && !esPropioUsuario) return res.status(403).json({ error: 'Sin permiso' });
  if (!nueva_password || nueva_password.length < 4) return res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres' });

  db.get(`SELECT * FROM usuarios WHERE id = ?`, [targetId], (err, user) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

    // Si no es admin, validar contraseña actual
    if (!esAdmin) {
      if (!password_actual) return res.status(400).json({ error: 'Debes ingresar tu contraseña actual' });
      const valid = bcrypt.compareSync(password_actual, user.password);
      if (!valid) return res.status(401).json({ error: 'Contraseña actual incorrecta' });
    }

    const hashed = bcrypt.hashSync(nueva_password, SALT_ROUNDS);
    db.run(`UPDATE usuarios SET password = ? WHERE id = ?`, [hashed, targetId], function(err2) {
      if (err2) return res.status(500).json({ error: err2.message });
      auditoria(req.usuario.username, 'CAMBIO_PASSWORD', `usuario_id=${targetId}`);
      res.json({ mensaje: 'Contraseña actualizada ✅' });
    });
  });
});

// Eliminar usuario (solo admin, no puede eliminarse a sí mismo)
app.delete('/usuarios/:id', verificarToken, soloAdmin, (req, res) => {
  const targetId = parseInt(req.params.id);
  if (req.usuario.id === targetId) return res.status(400).json({ error: 'No puedes eliminarte a ti mismo' });
  db.run(`DELETE FROM usuarios WHERE id = ?`, [targetId], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    auditoria(req.usuario.username, 'ELIMINAR_USUARIO', `usuario_id=${targetId}`);
    res.json({ mensaje: 'Usuario eliminado' });
  });
});

// DASHBOARD
app.get('/dashboard', verificarToken, (req, res) => {
  db.get(`SELECT COUNT(*) as total_registros FROM registros`, (err, r1) => {
    db.get(`SELECT COUNT(*) as total_lotes FROM lotes`, (err2, r2) => {
      db.get(`SELECT COUNT(*) as total_muestras FROM muestras`, (err3, r3) => {
        db.get(`SELECT COUNT(*) as total_usuarios FROM usuarios`, (err4, r4) => {
          res.json({
            total_registros: r1?.total_registros || 0,
            total_lotes: r2?.total_lotes || 0,
            total_muestras: r3?.total_muestras || 0,
            total_usuarios: r4?.total_usuarios || 0
          });
        });
      });
    });
  });
});

// AUDITORÍA
app.get('/auditoria', verificarToken, soloAdmin, (req, res) => {
  db.all(`SELECT * FROM auditoria ORDER BY created_at DESC LIMIT 200`, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

function auditoria(usuario, accion, detalle) {
  db.run(`INSERT INTO auditoria (usuario, accion, detalle) VALUES (?,?,?)`,
    [usuario, accion, detalle]);
}

// ══════════════════════════════════════════════════════════════════════════════
//  NUEVOS ENDPOINTS — PRODUCTORES
//  GET  /productores        → todos (inspector y admin lo ven)
//  POST /productores        → crear (solo admin)
//  PUT  /productores/:id    → editar (solo admin)
//  DELETE /productores/:id  → desactivar (solo admin)
// ══════════════════════════════════════════════════════════════════════════════

app.get('/productores', verificarToken, (req, res) => {
  // El inspector solo ve activos; el admin ve todos
  const sql = req.usuario.rol === 'admin'
    ? `SELECT * FROM productores ORDER BY nombre ASC`
    : `SELECT * FROM productores WHERE activo = 1 ORDER BY nombre ASC`;
  db.all(sql, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/productores', verificarToken, soloAdmin, (req, res) => {
  const { codigo, nombre, zona } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  db.run(
    `INSERT INTO productores (codigo, nombre, zona, created_by) VALUES (?,?,?,?)`,
    [codigo || null, nombre, zona || '', req.usuario.username],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      auditoria(req.usuario.username, 'CREAR_PRODUCTOR', `id=${this.lastID} nombre=${nombre}`);
      res.json({ id: this.lastID, mensaje: 'Productor creado ✅' });
    }
  );
});

app.put('/productores/:id', verificarToken, soloAdmin, (req, res) => {
  const { codigo, nombre, zona, activo } = req.body;
  db.run(
    `UPDATE productores SET codigo=?, nombre=?, zona=?, activo=? WHERE id=?`,
    [codigo, nombre, zona, activo !== undefined ? activo : 1, req.params.id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'No encontrado' });
      auditoria(req.usuario.username, 'EDITAR_PRODUCTOR', `id=${req.params.id} nombre=${nombre}`);
      res.json({ mensaje: 'Productor actualizado ✅' });
    }
  );
});

app.delete('/productores/:id', verificarToken, soloAdmin, (req, res) => {
  // Desactivar en vez de borrar para preservar histórico
  db.run(`UPDATE productores SET activo = 0 WHERE id = ?`, [req.params.id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'No encontrado' });
    auditoria(req.usuario.username, 'DESACTIVAR_PRODUCTOR', `id=${req.params.id}`);
    res.json({ mensaje: 'Productor desactivado' });
  });
});

// ══════════════════════════════════════════════════════════════════════════════
//  NUEVOS ENDPOINTS — EMBALAJES
//  GET  /embalajes        → todos
//  POST /embalajes        → crear (solo admin)
//  PUT  /embalajes/:id    → editar (solo admin)
//  DELETE /embalajes/:id  → desactivar (solo admin)
// ══════════════════════════════════════════════════════════════════════════════

app.get('/embalajes', verificarToken, (req, res) => {
  const sql = req.usuario.rol === 'admin'
    ? `SELECT * FROM embalajes ORDER BY nombre ASC`
    : `SELECT * FROM embalajes WHERE activo = 1 ORDER BY nombre ASC`;
  db.all(sql, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/embalajes', verificarToken, soloAdmin, (req, res) => {
  const { codigo, nombre, descripcion } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  db.run(
    `INSERT INTO embalajes (codigo, nombre, descripcion, created_by) VALUES (?,?,?,?)`,
    [codigo || null, nombre, descripcion || '', req.usuario.username],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      auditoria(req.usuario.username, 'CREAR_EMBALAJE', `id=${this.lastID} nombre=${nombre}`);
      res.json({ id: this.lastID, mensaje: 'Embalaje creado ✅' });
    }
  );
});

app.put('/embalajes/:id', verificarToken, soloAdmin, (req, res) => {
  const { codigo, nombre, descripcion, activo } = req.body;
  db.run(
    `UPDATE embalajes SET codigo=?, nombre=?, descripcion=?, activo=? WHERE id=?`,
    [codigo, nombre, descripcion, activo !== undefined ? activo : 1, req.params.id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'No encontrado' });
      auditoria(req.usuario.username, 'EDITAR_EMBALAJE', `id=${req.params.id} nombre=${nombre}`);
      res.json({ mensaje: 'Embalaje actualizado ✅' });
    }
  );
});

app.delete('/embalajes/:id', verificarToken, soloAdmin, (req, res) => {
  db.run(`UPDATE embalajes SET activo = 0 WHERE id = ?`, [req.params.id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'No encontrado' });
    auditoria(req.usuario.username, 'DESACTIVAR_EMBALAJE', `id=${req.params.id}`);
    res.json({ mensaje: 'Embalaje desactivado' });
  });
});

// ══════════════════════════════════════════════════════════════════════════════
//  NUEVOS ENDPOINTS — CONFIGURACIÓN / TOLERANCIAS
//  GET  /configuracion           → todas las claves (cualquier usuario autenticado)
//  GET  /configuracion/:clave    → una clave específica
//  POST /configuracion           → crear o actualizar MÚLTIPLES claves de una vez (solo admin)
//  PUT  /configuracion/:clave    → actualizar una clave (solo admin)
// ══════════════════════════════════════════════════════════════════════════════

// Devuelve todas las claves como objeto { clave: valor, ... } para fácil uso en frontend
app.get('/configuracion', verificarToken, (req, res) => {
  db.all(`SELECT clave, valor, descripcion, updated_by, updated_at FROM configuracion`, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    // Retorna tanto array como objeto map para flexibilidad
    const map = {};
    rows.forEach(r => { map[r.clave] = r.valor; });
    res.json({ lista: rows, mapa: map });
  });
});

app.get('/configuracion/:clave', verificarToken, (req, res) => {
  db.get(`SELECT * FROM configuracion WHERE clave = ?`, [req.params.clave], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Clave no encontrada' });
    res.json(row);
  });
});

// Guardar/actualizar múltiples tolerancias en una sola llamada
// Body: { tolerancias: { "clave1": "valor1", "clave2": "valor2", ... } }
app.post('/configuracion', verificarToken, soloAdmin, (req, res) => {
  const { tolerancias } = req.body;
  if (!tolerancias || typeof tolerancias !== 'object') {
    return res.status(400).json({ error: 'Se espera { tolerancias: { clave: valor } }' });
  }
  const entries = Object.entries(tolerancias);
  if (entries.length === 0) return res.status(400).json({ error: 'Sin datos' });

  const stmt = db.prepare(
    `INSERT INTO configuracion (clave, valor, updated_by, updated_at)
     VALUES (?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(clave) DO UPDATE SET valor=excluded.valor,
       updated_by=excluded.updated_by, updated_at=CURRENT_TIMESTAMP`
  );
  entries.forEach(([clave, valor]) => {
    stmt.run([clave, String(valor), req.usuario.username]);
  });
  stmt.finalize((err) => {
    if (err) return res.status(500).json({ error: err.message });
    auditoria(req.usuario.username, 'ACTUALIZAR_CONFIGURACION', `claves=${Object.keys(tolerancias).join(',')}`);
    res.json({ mensaje: `${entries.length} parámetro(s) guardados ✅`, claves: Object.keys(tolerancias) });
  });
});

// Actualizar una sola clave
// Body: { valor: "nuevo_valor", descripcion: "opcional" }
app.put('/configuracion/:clave', verificarToken, soloAdmin, (req, res) => {
  const { valor, descripcion } = req.body;
  if (valor === undefined) return res.status(400).json({ error: 'Falta el campo valor' });
  db.run(
    `INSERT INTO configuracion (clave, valor, descripcion, updated_by, updated_at)
     VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(clave) DO UPDATE SET valor=excluded.valor,
       descripcion=COALESCE(excluded.descripcion, descripcion),
       updated_by=excluded.updated_by, updated_at=CURRENT_TIMESTAMP`,
    [req.params.clave, String(valor), descripcion || null, req.usuario.username],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      auditoria(req.usuario.username, 'ACTUALIZAR_CONFIG', `clave=${req.params.clave} valor=${valor}`);
      res.json({ mensaje: 'Parámetro actualizado ✅', clave: req.params.clave, valor });
    }
  );
});

// ══════════════════════════════════════════════════════════════════════════════
//  NUEVOS ENDPOINTS: ENVÍO DE MUESTRAS Y NOTIFICACIONES
// ══════════════════════════════════════════════════════════════════════════════

// POST /muestras/enviar - Inspector envía muestras al servidor
app.post('/muestras/enviar', verificarToken, (req, res) => {
  const { muestras } = req.body;
  const inspector = req.usuario.username;
  if (!Array.isArray(muestras) || muestras.length === 0) {
    return res.status(400).json({ error: 'Muestras requeridas' });
  }
  const datosStr = JSON.stringify(muestras);
  db.run(
    `INSERT INTO muestras_enviadas (inspector, cantidad, datos) VALUES (?, ?, ?)`,
    [inspector, muestras.length, datosStr],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      // Crear notificación para admin
      const notifMsg = `${muestras.length} muestras enviadas por ${inspector}`;
      db.run(
        `INSERT INTO notificaciones (usuario, tipo, mensaje, inspector, cantidad_muestras) VALUES (?, ?, ?, ?, ?)`,
        ['admin', 'muestras_nuevas', notifMsg, inspector, muestras.length],
        function(notifErr) {
          if (!notifErr && global.io) {
            global.io.to('admin').emit('muestras_nuevas', {
              inspector,
              cantidad: muestras.length,
              mensaje: notifMsg,
              timestamp: new Date()
            });
          }
          auditoria(inspector, 'ENVIAR_MUESTRAS', `cantidad=${muestras.length}`);
          res.json({ ok: true, id: this.lastID, cantidad: muestras.length });
        }
      );
    }
  );
});

// GET /muestras/por-revisar - Admin ve muestras nuevas sin revisar
app.get('/muestras/por-revisar', verificarToken, soloAdmin, (req, res) => {
  db.all(
    `SELECT * FROM muestras_enviadas WHERE estado = 'pendiente' ORDER BY enviado_at DESC LIMIT 50`,
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows.map(r => ({ ...r, datos: JSON.parse(r.datos || '[]') })));
    }
  );
});

// GET /notificaciones - Admin ve notificaciones
app.get('/notificaciones', verificarToken, soloAdmin, (req, res) => {
  db.all(
    `SELECT * FROM notificaciones WHERE usuario = 'admin' ORDER BY created_at DESC LIMIT 20`,
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// PUT /notificaciones/:id - Marcar como leída
app.put('/notificaciones/:id', verificarToken, soloAdmin, (req, res) => {
  db.run(
    `UPDATE notificaciones SET leida = 1 WHERE id = ?`,
    [req.params.id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ok: true });
    }
  );
});

// PUT /muestras/revisar/:id - Admin marca como revisado
app.put('/muestras/revisar/:id', verificarToken, soloAdmin, (req, res) => {
  db.run(
    `UPDATE muestras_enviadas SET estado = 'revisado', revisado_por = ?, revisado_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [req.usuario.username, req.params.id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      auditoria(req.usuario.username, 'REVISAR_MUESTRAS', `id=${req.params.id}`);
      res.json({ ok: true });
    }
  );
});

// ── ENDPOINT: Detectar puerto actual ──
app.get('/detect-port', (req, res) => {
  res.json({ port: server ? server.address().port : 3000 });
});

// ══════════════════════════════════════════════════════════════════════════════
//  INICIO CON AUTO-PUERTO + HTTPS
// ══════════════════════════════════════════════════════════════════════════════
const https = require('https');
const http  = require('http');

// Rutas de certificado (generados con: node generate-cert.js)
const CERT_DIR  = path.join(__dirname, 'certs');
const CERT_PATH = path.join(CERT_DIR, 'cert.pem');
const KEY_PATH  = path.join(CERT_DIR, 'key.pem');

const PORTS_HTTPS = [3443, 3444, 3445];
const PORTS_HTTP  = [3002, 3000, 3001, 3003];
let server;

// (Función eliminada - ahora se usa tryListenWithSocket para incluir WebSocket)

// ══════════════════════════════════════════════════════════════════════════════
//  INICIAR EN HTTP EN EL PUERTO 3002 + WEBSOCKET
// ══════════════════════════════════════════════════════════════════════════════

// Socket.IO - Conexiones en tiempo real
function setupWebSocket(srv) {
  global.io = socketIo(srv, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || isLocalOrigin(origin)) return callback(null, true);
        callback(new Error('Origen no permitido: ' + origin));
      },
      credentials: true
    }
  });

  global.io.on('connection', (socket) => {
    console.log(`🔌 Cliente conectado: ${socket.id}`);

    // Inspector se registra en su sala
    socket.on('register_inspector', (username) => {
      socket.join(username);
      console.log(`📍 Inspector ${username} en sala`);
    });

    // Admin se registra en la sala 'admin'
    socket.on('register_admin', () => {
      socket.join('admin');
      console.log(`📍 Admin en sala`);
    });

    socket.on('disconnect', () => {
      console.log(`❌ Cliente desconectado: ${socket.id}`);
    });
  });
}

// Crear servidor con Socket.IO
function tryListenWithSocket(ports, useHttps) {
  const port = ports[0];
  if (!port) {
    if (useHttps) {
      console.warn('⚠️  No se pudo iniciar HTTPS. Usando HTTP en su lugar.');
      tryListenWithSocket(PORTS_HTTP, false);
    } else {
      console.error('❌ No se pudo iniciar en ningún puerto.');
      process.exit(1);
    }
    return;
  }

  let srv;
  if (useHttps) {
    try {
      const sslOpts = {
        key:  fs.readFileSync(KEY_PATH),
        cert: fs.readFileSync(CERT_PATH),
      };
      srv = https.createServer(sslOpts, app);
    } catch {
      console.warn('⚠️  Certificados no encontrados → iniciando en HTTP.');
      console.warn('    Para HTTPS ejecuta: node generate-cert.js');
      tryListenWithSocket(PORTS_HTTP, false);
      return;
    }
  } else {
    srv = http.createServer(app);
  }

  const proto = useHttps ? 'https' : 'http';
  const localIp = Object.values(os.networkInterfaces()).flat()
    .find(iface => iface && iface.family === 'IPv4' && !iface.internal)?.address || 'localhost';

  srv.listen(port, '0.0.0.0')
    .on('listening', () => {
      server = srv;
      setupWebSocket(srv);
      const portUsed = srv.address().port;
      console.log('\n╔══════════════════════════════════════════════╗');
      console.log(`║   ✅  QC QUALITY v4.3 CORRIENDO              ║`);
      console.log(`║   🔒  ${proto.toUpperCase()} habilitado                       ║`);
      console.log(`║   🌐  ${proto}://localhost:${portUsed}              ║`);
      console.log(`║   🌐  ${proto}://${localIp}:${portUsed}              ║`);
      console.log(`║   👤  admin / 1234                           ║`);
      console.log(`║   💾  Base de datos: data/qc.db              ║`);
      console.log(`║   🔌  WebSocket activo                       ║`);
      console.log('╚══════════════════════════════════════════════╝\n');
    })
    .on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`⚠️  Puerto ${port} ocupado → intentando ${ports[1]}...`);
        tryListenWithSocket(ports.slice(1), useHttps);
      } else {
        console.error('❌ Error:', err.message);
        process.exit(1);
      }
    });
}

tryListenWithSocket(PORTS_HTTP, false);
module.exports = app;
