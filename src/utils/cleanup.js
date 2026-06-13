const db = require("../config/database");
const { COMISION_RETIRO, WITHDRAWAL_EXPIRY_SECONDS } = require("../constants");
const { getNextUserReference } = require("../services/references");

/**
 * Realiza una limpieza pasiva de solicitudes de retiro vencidas.
 * Al expirar, devuelve monto + comision al saldo del usuario y elimina la solicitud.
 */
function cleanupExpiredWithdrawals() {
  try {
    const expired = db.prepare(`
      SELECT id, user_id, monto FROM withdrawal_requests
      WHERE (tipo = 'agente' OR tipo IS NULL)
        AND strftime('%s', 'now') - strftime('%s', fecha) > ?
    `).all(WITHDRAWAL_EXPIRY_SECONDS);

    if (expired.length > 0) {
      const cleanupTx = db.transaction(() => {
        for (const req of expired) {
          const refundAmount = req.monto + COMISION_RETIRO;

          db.prepare("UPDATE users SET saldo = saldo + ? WHERE id = ?").run(refundAmount, req.user_id);

          const nextRef = getNextUserReference(req.user_id);

          db.prepare(`
            INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run(
            req.user_id,
            req.user_id,
            refundAmount,
            "ingreso_reintegro_retiro",
            "Reintegro por codigo de retiro vencido",
            nextRef,
            "agente_bancario"
          );

          db.prepare("DELETE FROM withdrawal_requests WHERE id = ?").run(req.id);
        }
      });

      cleanupTx();
      console.log(`[Limpieza] Se expiraron y reembolsaron ${expired.length} solicitudes de retiro.`);
    }
  } catch (error) {
    console.error("Error en la limpieza pasiva de retiros expirados:", error);
  }
}

module.exports = { cleanupExpiredWithdrawals };
