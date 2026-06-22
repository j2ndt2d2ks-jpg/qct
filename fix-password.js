// fix-password.js — Resetea la contraseña del admin a '1234' con bcrypt
const sqlite3 = require('sqlite3');
const bcrypt = require('bcryptjs');

const db = new sqlite3.Database('data/qc.db');
const nueva = '1234';
const hash = bcrypt.hashSync(nueva, 10);

db.run("UPDATE usuarios SET password = ? WHERE username = 'admin'", [hash], (err) => {
  if (err) {
    console.error('❌ Error:', err.message);
  } else {
    console.log('✅ Contraseña de admin actualizada a 1234 (hasheada con bcrypt)');
  }
  db.close();
});
