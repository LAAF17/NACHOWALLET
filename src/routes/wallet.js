const express = require("express");
const db = require("../config/database");
const { authMiddleware } = require("../middleware/authMiddleware");
const { getNextUserReferenceBlock } = require("../services/references");

const router = express.Router();

router.get("/me", authMiddleware, (req, res) => {
  const user = db
    .prepare("SELECT id, nombre, email, telefono, ciudad, saldo, saldo_ganancias, efectivo_caja, tipo_cuenta, created_at, last_login_at FROM users WHERE id = ?")
    .get(req.user.id);

  if (!user) {
    return res.status(404).json({ message: "Usuario no encontrado." });
  }

  return res.json(user);
});

router.get("/balance", authMiddleware, (req, res) => {
  const result = db.prepare("SELECT saldo FROM users WHERE id = ?").get(req.user.id);

  if (!result) {
    return res.status(404).json({ message: "Usuario no encontrado." });
  }

  return res.json({ saldo: result.saldo });
});

router.get("/favorites", authMiddleware, (req, res) => {
  const favorites = db.prepare("SELECT * FROM favoritos WHERE user_id = ? ORDER BY created_at DESC").all(req.user.id);
  return res.json(favorites);
});

router.post("/favorites", authMiddleware, (req, res) => {
  const { nombre, identidad, correo, telefono } = req.body;
  if (!nombre || !identidad) {
    return res.status(400).json({ message: "Nombre e identidad son obligatorios." });
  }

  // Verificar si ya existe
  const existing = db.prepare("SELECT id FROM favoritos WHERE user_id = ? AND identidad = ?").get(req.user.id, identidad);
  if (existing) {
    return res.status(400).json({ message: "Este usuario ya esta en tu lista de favoritos." });
  }

  db.prepare("INSERT INTO favoritos (user_id, nombre, identidad, correo, telefono) VALUES (?, ?, ?, ?, ?)")
    .run(req.user.id, nombre, identidad, correo || null, telefono || null);

  return res.status(201).json({ message: "Favorito agregado exitosamente." });
});

router.get("/locations", authMiddleware, (req, res) => {
  const locations = db.prepare(`
    SELECT id, nombre_negocio, nombre, ciudad, latitud, longitud
    FROM users
    WHERE tipo_cuenta = 'COMERCIANTE'
      AND ciudad IS NOT NULL AND ciudad != ''
      AND latitud IS NOT NULL AND longitud IS NOT NULL
  `).all();
  return res.json(locations);
});

router.get("/cities", authMiddleware, (req, res) => {
  const cities = db.prepare(`
    SELECT DISTINCT ciudad 
    FROM users 
    WHERE tipo_cuenta = 'COMERCIANTE' AND ciudad IS NOT NULL AND ciudad != ''
  `).all();
  return res.json(cities.map(c => c.ciudad));
});

router.get("/notifications", authMiddleware, (req, res) => {
  const userId = req.user.id;
  const notifications = db.prepare(`
    SELECT t.id, t.monto, t.tipo, t.fecha, u.nombre as emisor_nombre
    FROM transactions t
    LEFT JOIN users u ON u.id = t.emisor_id
    LEFT JOIN notification_reads nr ON nr.transaction_id = t.id AND nr.user_id = ?
    WHERE t.receptor_id = ? AND t.emisor_id != ?
      AND (t.tipo = 'transferencia_entrada' OR t.tipo = 'retiro_giro_postal')
      AND nr.id IS NULL
    ORDER BY t.fecha DESC
    LIMIT 10
  `).all(userId, userId, userId);
  return res.json(notifications);
});

router.post("/notifications/read", authMiddleware, (req, res) => {
  const userId = req.user.id;
  const { ids } = req.body;

  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ message: "Se requiere un array de IDs." });
  }

  const insertStmt = db.prepare(
    "INSERT OR IGNORE INTO notification_reads (user_id, transaction_id) VALUES (?, ?)"
  );

  const markAll = db.transaction((txIds) => {
    for (const txId of txIds) {
      insertStmt.run(userId, txId);
    }
  });

  try {
    markAll(ids);
    return res.json({ message: "Notificaciones marcadas como leídas." });
  } catch (err) {
    console.error("Error marking notifications as read:", err);
    return res.status(500).json({ message: "Error interno." });
  }
});

router.get("/activity-calendar", authMiddleware, (req, res) => {
  const { year, month } = req.query;
  if (!year || !month) {
    return res.status(400).json({ message: "Año y mes son requeridos." });
  }

  // Format month to DD
  const formattedMonth = String(month).padStart(2, '0');
  const yearMonth = `${year}-${formattedMonth}`;

  const activities = db.prepare(`
    SELECT strftime('%Y-%m-%d', datetime(login_time, '-6 hours')) as date, COUNT(*) as loginCount
    FROM user_logins
    WHERE user_id = ? AND strftime('%Y-%m', datetime(login_time, '-6 hours')) = ?
    GROUP BY date
  `).all(req.user.id, yearMonth);

  return res.json(activities);
});

router.get("/earnings", authMiddleware, (req, res) => {
  const userId = req.user.id;
  const user = db.prepare("SELECT tipo_cuenta, saldo_ganancias FROM users WHERE id = ?").get(userId);
  
  if (!user || user.tipo_cuenta !== "COMERCIANTE") {
    return res.status(403).json({ message: "Solo los comerciantes tienen acceso a ganancias." });
  }

  const earningsHistory = db.prepare(`
    SELECT t.id, t.monto, t.tipo, t.descripcion, t.fecha, t.referencia, t.canal
    FROM transactions t
    WHERE t.receptor_id = ? AND t.tipo IN ('ingreso_comision_retiro', 'ingreso_comision_giro', 'ingreso_comision_cupon')
    ORDER BY t.fecha DESC
  `).all(userId);

  return res.json({
    saldo_ganancias: user.saldo_ganancias,
    historial: earningsHistory
  });
});

router.post("/earnings/transfer", authMiddleware, (req, res) => {
  const { monto, identidad_destino } = req.body;
  const userId = req.user.id;
  const transferAmount = Number(monto);

  if (!identidad_destino || !monto) {
    return res.status(400).json({ message: "La identidad destino y el monto son obligatorios." });
  }

  if (Number.isNaN(transferAmount) || transferAmount <= 0) {
    return res.status(400).json({ message: "El monto debe ser mayor a cero." });
  }

  const merchant = db.prepare("SELECT id, tipo_cuenta, saldo_ganancias FROM users WHERE id = ?").get(userId);
  if (!merchant || merchant.tipo_cuenta !== "COMERCIANTE") {
    return res.status(403).json({ message: "Operacion no permitida." });
  }

  if (merchant.saldo_ganancias < transferAmount) {
    return res.status(400).json({ message: "Saldo de ganancias insuficiente." });
  }

  const targetAccount = db.prepare("SELECT id, tipo_cuenta FROM users WHERE identidad = ?").get(identidad_destino);
  if (!targetAccount) {
    return res.status(404).json({ message: "La cuenta destino no existe." });
  }
  if (targetAccount.tipo_cuenta !== "NATURAL") {
    return res.status(400).json({ message: "Solo puedes trasladar fondos a una cuenta de persona natural." });
  }

  try {
    const transactionId = db.transaction(() => {
      const [merchantRef, targetRef] = getNextUserReferenceBlock(userId, 2);

      db.prepare("UPDATE users SET saldo_ganancias = saldo_ganancias - ? WHERE id = ?").run(transferAmount, userId);
      db.prepare("UPDATE users SET saldo = saldo + ? WHERE id = ?").run(transferAmount, targetAccount.id);

      const txOut = db.prepare(`
        INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(userId, targetAccount.id, transferAmount, "traslado_ganancias_salida", "Traslado a cuenta personal", merchantRef, "punto_wallet");

      db.prepare(`
        INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(userId, targetAccount.id, transferAmount, "traslado_ganancias_entrada", "Ingreso por traslado de ganancias", targetRef, "punto_wallet");

      return txOut.lastInsertRowid;
    })();

    const updatedBalance = db.prepare("SELECT saldo_ganancias FROM users WHERE id = ?").get(userId)?.saldo_ganancias;

    return res.json({
      message: "Traslado realizado exitosamente.",
      transaction_id: transactionId,
      saldo_ganancias_actual: updatedBalance,
    });
  } catch (error) {
    console.error("Error al trasladar ganancias:", error);
    return res.status(500).json({ message: "Ocurrio un error interno." });
  }
});

module.exports = router;
