const HISTORY_FILTER = `
  (t.emisor_id = ? AND t.tipo != 'transferencia_entrada')
  OR (t.receptor_id = ? AND t.tipo != 'transferencia_salida' AND t.tipo != 'retiro_giro_postal')
`;

const HISTORY_SELECT = `
  SELECT
    t.id,
    t.emisor_id,
    t.receptor_id,
    t.monto,
    t.tipo,
    t.descripcion,
    t.fecha,
    t.referencia,
    t.codigo_retiro,
    t.canal,
    CASE
      WHEN t.emisor_id = ? THEN u_receptor.nombre
      ELSE u_emisor.nombre
    END AS usuario
  FROM transactions t
  LEFT JOIN users u_emisor ON u_emisor.id = t.emisor_id
  LEFT JOIN users u_receptor ON u_receptor.id = t.receptor_id
  WHERE ${HISTORY_FILTER}
`;

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

function isTxOut(tipo) {
  const t = String(tipo || "").toLowerCase();
  return (
    t.includes("salida") ||
    t.includes("retiro") ||
    t.includes("egreso") ||
    t === "pago_cupon" ||
    t === "comision_cupon" ||
    t === "cambio_efectivo"
  );
}

function isTxIn(tipo) {
  const t = String(tipo || "").toLowerCase();
  return (
    t.includes("entrada") ||
    t.includes("ingreso") ||
    t.includes("recarga") ||
    t.includes("transferencia") ||
    t === "cobro_cupon" ||
    t === "reintegro_cupon"
  );
}

function getHistoryPage(db, userId, { page, limit, offset }) {
  const total = db
    .prepare(
      `SELECT COUNT(*) AS count FROM transactions t WHERE ${HISTORY_FILTER}`
    )
    .get(userId, userId).count;

  const items = db
    .prepare(`${HISTORY_SELECT} ORDER BY t.fecha DESC LIMIT ? OFFSET ?`)
    .all(userId, userId, userId, limit, offset);

  return {
    items,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

function getHistorySummary(db, userId) {
  const rows = db
    .prepare(
      `SELECT t.tipo, t.monto, t.fecha FROM transactions t WHERE ${HISTORY_FILTER} ORDER BY t.fecha DESC`
    )
    .all(userId, userId);

  let ingresos = 0;
  let egresos = 0;
  let lastTxDate = rows[0]?.fecha || null;

  for (const row of rows) {
    if (isTxOut(row.tipo)) {
      egresos += Number(row.monto);
    } else if (isTxIn(row.tipo)) {
      ingresos += Number(row.monto);
    }
  }

  return { ingresos, egresos, lastTxDate, total: rows.length };
}

module.exports = {
  parsePagination,
  getHistoryPage,
  getHistorySummary,
};
