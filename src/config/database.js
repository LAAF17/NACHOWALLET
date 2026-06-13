const path = require("path");
const Database = require("better-sqlite3");

const dbPath = process.env.DB_PATH || path.join(__dirname, "../../wallet.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    identidad TEXT,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    telefono TEXT,
    edad INTEGER,
    sexo TEXT,
    password_configurada INTEGER NOT NULL DEFAULT 1,
    saldo REAL NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    tipo_cuenta TEXT NOT NULL DEFAULT 'NATURAL',
    nombre_negocio TEXT,
    ciudad TEXT
  );
`);

const userColumns = db.prepare("PRAGMA table_info(users)").all().map((column) => column.name);

if (!userColumns.includes("identidad")) {
  db.exec("ALTER TABLE users ADD COLUMN identidad TEXT;");
}
if (!userColumns.includes("telefono")) {
  db.exec("ALTER TABLE users ADD COLUMN telefono TEXT;");
}
if (!userColumns.includes("edad")) {
  db.exec("ALTER TABLE users ADD COLUMN edad INTEGER;");
}
if (!userColumns.includes("sexo")) {
  db.exec("ALTER TABLE users ADD COLUMN sexo TEXT;");
}
if (!userColumns.includes("password_configurada")) {
  db.exec("ALTER TABLE users ADD COLUMN password_configurada INTEGER NOT NULL DEFAULT 1;");
}
if (!userColumns.includes("last_login_at")) {
  db.exec("ALTER TABLE users ADD COLUMN last_login_at DATETIME;");
}
if (!userColumns.includes("tipo_cuenta")) {
  db.exec("ALTER TABLE users ADD COLUMN tipo_cuenta TEXT NOT NULL DEFAULT 'NATURAL';");
}
if (!userColumns.includes("nombre_negocio")) {
  db.exec("ALTER TABLE users ADD COLUMN nombre_negocio TEXT;");
}
if (!userColumns.includes("ciudad")) {
  db.exec("ALTER TABLE users ADD COLUMN ciudad TEXT;");
}
if (!userColumns.includes("rubro_negocio")) {
  db.exec("ALTER TABLE users ADD COLUMN rubro_negocio TEXT;");
}
if (!userColumns.includes("saldo_ganancias")) {
  db.exec("ALTER TABLE users ADD COLUMN saldo_ganancias REAL NOT NULL DEFAULT 0;");
}
if (!userColumns.includes("efectivo_caja")) {
  db.exec("ALTER TABLE users ADD COLUMN efectivo_caja REAL NOT NULL DEFAULT 0;");
}
if (!userColumns.includes("latitud")) {
  db.exec("ALTER TABLE users ADD COLUMN latitud REAL;");
}
if (!userColumns.includes("longitud")) {
  db.exec("ALTER TABLE users ADD COLUMN longitud REAL;");
}

const { coordsForCity } = require("../utils/coordinates");
const merchantsWithoutCoords = db
  .prepare(
    `SELECT id, ciudad, identidad FROM users
     WHERE tipo_cuenta = 'COMERCIANTE'
       AND ciudad IS NOT NULL AND ciudad != ''
       AND (latitud IS NULL OR longitud IS NULL)`
  )
  .all();

for (const merchant of merchantsWithoutCoords) {
  const { latitud, longitud } = coordsForCity(merchant.ciudad, merchant.identidad);
  db.prepare("UPDATE users SET latitud = ?, longitud = ? WHERE id = ?").run(
    latitud,
    longitud,
    merchant.id
  );
}

db.exec(`
  CREATE TABLE IF NOT EXISTS noclientes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    identidad TEXT NOT NULL,
    telefono TEXT,
    ciudad TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS favoritos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    identidad TEXT NOT NULL,
    correo TEXT,
    telefono TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS user_logins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    login_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    emisor_id INTEGER NOT NULL,
    receptor_id INTEGER NOT NULL,
    monto REAL NOT NULL CHECK (monto > 0),
    tipo TEXT NOT NULL,
    descripcion TEXT,
    fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (emisor_id) REFERENCES users(id),
    FOREIGN KEY (receptor_id) REFERENCES users(id)
  );
`);

const transactionColumns = db
  .prepare("PRAGMA table_info(transactions)")
  .all()
  .map((column) => column.name);

if (!transactionColumns.includes("referencia")) {
  db.exec("ALTER TABLE transactions ADD COLUMN referencia TEXT;");
}
if (!transactionColumns.includes("codigo_retiro")) {
  db.exec("ALTER TABLE transactions ADD COLUMN codigo_retiro TEXT;");
}
if (!transactionColumns.includes("canal")) {
  db.exec("ALTER TABLE transactions ADD COLUMN canal TEXT;");
}

db.exec(`
  CREATE TABLE IF NOT EXISTS withdrawal_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    monto REAL NOT NULL CHECK (monto > 0),
    codigo TEXT NOT NULL,
    descripcion TEXT,
    fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

const wrColumns = db
  .prepare("PRAGMA table_info(withdrawal_requests)")
  .all()
  .map((column) => column.name);

if (!wrColumns.includes("tipo")) {
  db.exec("ALTER TABLE withdrawal_requests ADD COLUMN tipo TEXT DEFAULT 'agente';");
}

const withdrawalCodeIndex = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_withdrawal_requests_codigo'")
  .get();

if (!withdrawalCodeIndex) {
  try {
    db.exec("CREATE UNIQUE INDEX idx_withdrawal_requests_codigo ON withdrawal_requests(codigo);");
  } catch (error) {
    console.warn(
      "[database] No se pudo crear indice unico en withdrawal_requests.codigo:",
      error.message
    );
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS notification_reads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    transaction_id INTEGER NOT NULL,
    read_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (transaction_id) REFERENCES transactions(id),
    UNIQUE(user_id, transaction_id)
  );
`);

module.exports = db;
