/**
 * generate-cert.js — Genera un certificado SSL autofirmado para HTTPS local
 * Uso: node generate-cert.js
 * Requiere: Node.js 15+ (crypto nativo)
 *
 * Genera: certs/cert.pem y certs/key.pem
 * Válido por 2 años para localhost y 127.0.0.1
 */

const { execSync } = require('child_process');
const fs   = require('fs');
const path = require('path');

const CERT_DIR  = path.join(__dirname, 'certs');
const CERT_PATH = path.join(CERT_DIR, 'cert.pem');
const KEY_PATH  = path.join(CERT_DIR, 'key.pem');

if (!fs.existsSync(CERT_DIR)) fs.mkdirSync(CERT_DIR, { mode: 0o700 });

// Verificar si openssl está disponible
try {
  execSync('openssl version', { stdio: 'pipe' });
} catch {
  console.error('❌ openssl no está instalado.');
  console.error('   En Windows: instala Git for Windows (incluye openssl) o usa mkcert.');
  console.error('   En Mac/Linux: sudo apt install openssl / brew install openssl');
  process.exit(1);
}

const config = `
[req]
distinguished_name = req_distinguished_name
x509_extensions    = v3_req
prompt             = no

[req_distinguished_name]
C  = CL
ST = Valparaiso
L  = Local
O  = QC Quality
CN = localhost

[v3_req]
subjectAltName = @alt_names
keyUsage       = nonRepudiation, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth

[alt_names]
DNS.1 = localhost
DNS.2 = 127.0.0.1
IP.1  = 127.0.0.1
`.trim();

const configPath = path.join(CERT_DIR, 'openssl.cnf');
fs.writeFileSync(configPath, config);

try {
  execSync(
    `openssl req -x509 -newkey rsa:2048 -keyout "${KEY_PATH}" -out "${CERT_PATH}" ` +
    `-days 730 -nodes -config "${configPath}"`,
    { stdio: 'pipe' }
  );
  fs.unlinkSync(configPath);

  console.log('✅ Certificado generado correctamente:');
  console.log(`   🔑 Clave privada: ${KEY_PATH}`);
  console.log(`   📜 Certificado:   ${CERT_PATH}`);
  console.log('');
  console.log('⚠️  El navegador mostrará una advertencia la PRIMERA vez.');
  console.log('   Haz clic en "Avanzado" → "Continuar a localhost"');
  console.log('   Esto es normal para certificados autofirmados en localhost.');
  console.log('');
  console.log('🚀 Ahora ejecuta: node server.js');
} catch (err) {
  console.error('❌ Error al generar certificado:', err.message);
  process.exit(1);
}
