const db = require("../config/database");
const { getNextUserReference } = require("./references");

function executePeerTransfer({
  emisorId,
  receptorId,
  monto,
  descripcionSalida,
  descripcionEntrada,
}) {
  return db.transaction(() => {
    const emisor = db.prepare("SELECT id, saldo FROM users WHERE id = ?").get(emisorId);
    const receptor = db.prepare("SELECT id FROM users WHERE id = ?").get(receptorId);

    if (!emisor || !receptor) {
      throw Object.assign(new Error("Usuario no encontrado."), { status: 404 });
    }

    if (emisor.saldo < Number(monto)) {
      throw Object.assign(new Error("Saldo insuficiente."), { status: 400 });
    }

    const emisorRef = getNextUserReference(emisorId);
    const receptorRef = getNextUserReference(receptorId);

    db.prepare("UPDATE users SET saldo = saldo - ? WHERE id = ?").run(monto, emisorId);
    db.prepare("UPDATE users SET saldo = saldo + ? WHERE id = ?").run(monto, receptorId);

    const sentTx = db
      .prepare(
        "INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .run(emisorId, receptorId, monto, "transferencia_salida", descripcionSalida, emisorRef);

    db.prepare(
      "INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(emisorId, receptorId, monto, "transferencia_entrada", descripcionEntrada, receptorRef);

    return sentTx.lastInsertRowid;
  })();
}

function handleTransferError(error, res, logLabel) {
  if (error.status) {
    return res.status(error.status).json({ message: error.message });
  }

  console.error(logLabel, error);
  return res.status(500).json({ message: "Ocurrio un error interno." });
}

module.exports = {
  executePeerTransfer,
  handleTransferError,
};
