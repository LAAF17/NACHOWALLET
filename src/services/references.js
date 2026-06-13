const db = require("../config/database");

const padReference = (value) => String(value).padStart(3, "0");

const REFERENCE_QUERY = `
  SELECT COALESCE(MAX(CAST(referencia AS INTEGER)), 0) AS max_reference
  FROM transactions
  WHERE (emisor_id = ? AND tipo NOT IN ('transferencia_entrada', 'ingreso_reintegro_cupon'))
     OR (receptor_id = ? AND tipo IN ('transferencia_entrada', 'ingreso_reintegro_cupon'))
`;

function getNextUserReference(userId) {
  const row = db.prepare(REFERENCE_QUERY).get(userId, userId);
  return padReference(Number(row?.max_reference || 0) + 1);
}

function getNextUserReferenceBlock(userId, count) {
  const row = db.prepare(REFERENCE_QUERY).get(userId, userId);
  const base = Number(row?.max_reference || 0);
  const refs = [];

  for (let i = 1; i <= count; i++) {
    refs.push(padReference(base + i));
  }

  return refs;
}

module.exports = {
  padReference,
  getNextUserReference,
  getNextUserReferenceBlock,
};
