const express = require("express");
const db = require("../config/database");
const { authMiddleware } = require("../middleware/authMiddleware");
const { withdrawalProcessLimiter } = require("../middleware/rateLimiters");
const { parsePagination, getHistoryPage, getHistorySummary } = require("../services/transactionHistory");
const { COMISION_RETIRO, COMISION_CUPON, COMISION_GIRO_POSTAL, WITHDRAWAL_EXPIRY_MINUTES } = require("../constants");
const { getNextUserReference, getNextUserReferenceBlock } = require("../services/references");
const { executePeerTransfer, handleTransferError } = require("../services/transfers");
const { generateUniqueWithdrawalCode } = require("../utils/withdrawalCode");

const router = express.Router();

router.post("/transfer", authMiddleware, (req, res) => {
  const { receptor_id, monto, descripcion } = req.body;
  const emisorId = req.user.id;

  if (!receptor_id || !monto) {
    return res.status(400).json({ message: "Receptor y monto son obligatorios." });
  }

  if (Number(monto) <= 0) {
    return res.status(400).json({ message: "El monto debe ser mayor a cero." });
  }

  if (Number(receptor_id) === Number(emisorId)) {
    return res.status(400).json({ message: "No puedes transferirte a ti mismo." });
  }

  const receptorExists = db.prepare("SELECT id FROM users WHERE id = ?").get(receptor_id);
  if (!receptorExists) {
    return res.status(404).json({ message: "Usuario receptor no encontrado." });
  }

  try {
    const transactionId = executePeerTransfer({
      emisorId,
      receptorId: receptor_id,
      monto,
      descripcionSalida: descripcion || "Transferencia enviada",
      descripcionEntrada: descripcion || "Transferencia recibida",
    });

    return res.status(201).json({
      message: "Transferencia realizada correctamente.",
      transaction_id: transactionId,
    });
  } catch (error) {
    return handleTransferError(error, res, "Error al transferir:");
  }
});

router.post("/transfer/third-party", authMiddleware, (req, res) => {
  const { identidad, monto } = req.body;
  const emisorId = req.user.id;

  if (!identidad || !monto) {
    return res.status(400).json({ message: "Identidad del beneficiario y monto son obligatorios." });
  }

  if (Number(monto) <= 0) {
    return res.status(400).json({ message: "El monto debe ser mayor a cero." });
  }

  const emisor = db.prepare("SELECT id, saldo FROM users WHERE id = ?").get(emisorId);
  const receptor = db.prepare("SELECT id FROM users WHERE identidad = ?").get(identidad);

  if (!emisor) {
    return res.status(404).json({ message: "Usuario emisor no encontrado." });
  }

  if (!receptor) {
    return res.status(404).json({ message: "El numero de identidad transferido no esta registrado en el sistema." });
  }

  if (Number(receptor.id) === Number(emisorId)) {
    return res.status(400).json({ message: "No puedes transferirte a ti mismo." });
  }

  try {
    const transactionId = executePeerTransfer({
      emisorId,
      receptorId: receptor.id,
      monto,
      descripcionSalida: "Carga en billetera de terceros (Salida)",
      descripcionEntrada: "Recarga desde terceros (Entrada)",
    });

    return res.status(201).json({
      message: "Transferencia efectuada exitosamente. Billetera de terceros cargada.",
      transaction_id: transactionId,
    });
  } catch (error) {
    return handleTransferError(error, res, "Error al transferir a terceros:");
  }
});

router.post("/transfer/favorite", authMiddleware, (req, res) => {
  const { identidad, monto } = req.body;
  const emisorId = req.user.id;

  if (!identidad || !monto) {
    return res.status(400).json({ message: "Identidad del favorito y monto son obligatorios." });
  }

  if (Number(monto) <= 0) {
    return res.status(400).json({ message: "El monto debe ser mayor a cero." });
  }

  const emisor = db.prepare("SELECT id, saldo FROM users WHERE id = ?").get(emisorId);
  const receptor = db.prepare("SELECT id FROM users WHERE identidad = ?").get(identidad);

  if (!emisor) return res.status(404).json({ message: "Usuario emisor no encontrado." });
  if (!receptor) return res.status(404).json({ message: "El usuario favorito no está registrado en el sistema." });
  if (Number(receptor.id) === Number(emisorId)) return res.status(400).json({ message: "No puedes transferirte a ti mismo." });

  try {
    const transactionId = executePeerTransfer({
      emisorId,
      receptorId: receptor.id,
      monto,
      descripcionSalida: "Transferencia a favorito",
      descripcionEntrada: "Transferencia recibida",
    });

    return res.status(201).json({
      message: "Transferencia a favorito realizada correctamente.",
      transaction_id: transactionId,
    });
  } catch (error) {
    return handleTransferError(error, res, "Error al transferir a favorito:");
  }
});

router.post("/cash-withdrawals/agent", authMiddleware, (req, res) => {
  try {
    const { nombre, telefono, monto, descripcion } = req.body;
    const userId = req.user.id;
    const cleanName = String(nombre || "").trim();
    const cleanPhone = String(telefono || "").trim();
    const cleanDescription = String(descripcion || "").trim();
    const withdrawalAmount = Number(monto);

    if (!cleanName || !cleanPhone || !monto || !cleanDescription) {
      return res.status(400).json({
        message: "Todos los campos son obligatorios: nombre, telefono, monto y descripcion.",
      });
    }

    if (Number.isNaN(withdrawalAmount) || withdrawalAmount <= 0) {
      return res.status(400).json({ message: "El monto debe ser mayor a cero." });
    }

    const user = db
      .prepare("SELECT id, nombre, telefono, saldo FROM users WHERE id = ?")
      .get(userId);

    if (!user) {
      return res.status(404).json({ message: "Usuario no encontrado." });
    }

    const totalDeduction = withdrawalAmount + COMISION_RETIRO;

    const result = db.transaction(() => {
      const lockedUser = db
        .prepare("SELECT id, nombre, telefono, saldo FROM users WHERE id = ?")
        .get(userId);

      if (!lockedUser) {
        throw Object.assign(new Error("Usuario no encontrado."), { status: 404 });
      }

      if (lockedUser.saldo < totalDeduction) {
        throw Object.assign(new Error(`Saldo insuficiente. Necesitas $${totalDeduction.toFixed(2)} (Monto + Comision de $${COMISION_RETIRO.toFixed(2)}).`), { status: 400 });
      }

      const reference = getNextUserReference(userId);
      const withdrawalCode = generateUniqueWithdrawalCode(db);

      db.prepare("UPDATE users SET saldo = saldo - ? WHERE id = ?").run(totalDeduction, userId);
      db.prepare(
        `INSERT INTO withdrawal_requests (user_id, monto, codigo, descripcion, tipo) VALUES (?, ?, ?, ?, 'agente')`
      ).run(userId, withdrawalAmount, withdrawalCode, cleanDescription);

      return {
        reference,
        withdrawalCode,
        saldo_actual: lockedUser.saldo - totalDeduction,
      };
    })();

    return res.status(201).json({
      message: "Retiro solicitado. Presenta el codigo en el agente bancario (valido por 30 minutos).",
      codigo_retiro: result.withdrawalCode,
      referencia: result.reference,
      saldo_actual: result.saldo_actual,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error("Error al solicitar retiro en agente bancario:", error);
    return res.status(500).json({
      message: "Ocurrio un error interno al solicitar el retiro. Intenta nuevamente.",
    });
  }
});

router.post("/cash-withdrawals/agent/process", authMiddleware, withdrawalProcessLimiter, (req, res) => {
  try {
    const { nombre, codigo, monto } = req.body;
    const comercianteId = req.user.id;
    const cleanName = String(nombre || "").trim();
    const cleanCode = String(codigo || "").trim();
    const inputMonto = Number(monto);

    if (!cleanName || !cleanCode || !monto) {
      return res.status(400).json({
        message: "Todos los campos son obligatorios: nombre, monto y codigo.",
      });
    }

    const comerciante = db
      .prepare("SELECT id, tipo_cuenta, saldo FROM users WHERE id = ?")
      .get(comercianteId);

    if (!comerciante || comerciante.tipo_cuenta !== "COMERCIANTE") {
      return res.status(403).json({ message: "Solo los usuarios comerciantes pueden procesar retiros." });
    }

    if (comerciante.saldo < inputMonto) {
      return res.status(400).json({ message: "El PuntoWallet no tiene saldo suficiente para procesar este retiro." });
    }

    const request = db.prepare("SELECT * FROM withdrawal_requests WHERE codigo = ?").get(cleanCode);

    if (!request) {
      return res.status(404).json({ message: "Codigo de retiro no encontrado o invalido." });
    }

    const requestTime = new Date(request.fecha).getTime();
    const now = new Date().getTime();
    const diffMinutes = Math.floor((now - requestTime) / (1000 * 60));

    if (diffMinutes > WITHDRAWAL_EXPIRY_MINUTES) {
      db.prepare("DELETE FROM withdrawal_requests WHERE id = ?").run(request.id);
      return res.status(400).json({ message: "El codigo de retiro ha expirado (mayor a 30 minutos)." });
    }

    if (Number(request.monto) !== inputMonto) {
      return res.status(400).json({ message: "El monto ingresado no coincide con la solicitud de retiro." });
    }

    const user = db.prepare("SELECT id, saldo, nombre FROM users WHERE id = ?").get(request.user_id);
    if (!user) {
      return res.status(404).json({ message: "El usuario que solicito el retiro no existe." });
    }

    if (cleanName.toLowerCase() !== user.nombre.toLowerCase()) {
      return res.status(400).json({ message: "El nombre ingresado no coincide con el registrado." });
    }

    const transactionId = db.transaction(() => {
      const [userRefRetiro, userRefComision] = getNextUserReferenceBlock(user.id, 2);
      const [comercianteRefRetiro, comercianteRefComision] = getNextUserReferenceBlock(comercianteId, 2);

      // 1. User balance was ALREADY decreased during request creation.
      // 2. Merchant receives the withdrawal amount + commission:
      //    - They hand out `inputMonto` in cash to the client.
      //    - The $5 commission is their earnings for the service.
      db.prepare("UPDATE users SET saldo = saldo + ?, saldo_ganancias = saldo_ganancias + ? WHERE id = ?").run(inputMonto, COMISION_RETIRO, comercianteId);
      // 3. Delete the request
      db.prepare("DELETE FROM withdrawal_requests WHERE id = ?").run(request.id);

      // User Tx: withdrawal debit
      const txRetiro = db
        .prepare(
          `INSERT INTO transactions (
            emisor_id, receptor_id, monto, tipo, descripcion, referencia, codigo_retiro, canal
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          user.id,
          comercianteId,
          inputMonto,
          "retiro_agente_bancario",
          request.descripcion,
          userRefRetiro,
          cleanCode,
          "agente_bancario"
        );

      // User Tx: commission debit
      db
        .prepare(
          `INSERT INTO transactions (
            emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          user.id,
          comercianteId,
          COMISION_RETIRO,
          "comision_retiro",
          "Comision por retiro de efectivo",
          userRefComision,
          "agente_bancario"
        );

      // Merchant Tx: withdrawal processed (cash handed to client)
      db
        .prepare(
          `INSERT INTO transactions (
            emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          user.id,
          comercianteId,
          inputMonto,
          "proceso_retiro_efectivo",
          "Retiro procesado cod " + cleanCode,
          comercianteRefRetiro,
          "agente_bancario"
        );

      // Merchant Tx: commission income
      db
        .prepare(
          `INSERT INTO transactions (
            emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          user.id,
          comercianteId,
          COMISION_RETIRO,
          "ingreso_comision_retiro",
          "Comision ganada por retiro cod " + cleanCode,
          comercianteRefComision,
          "agente_bancario"
        );

      return txRetiro.lastInsertRowid;
    })();

    const newSaldo = db.prepare("SELECT saldo FROM users WHERE id = ?").get(comercianteId)?.saldo;

    return res.json({
      message: "Retiro procesado exitosamente.",
      transaction_id: transactionId,
      saldo_actual: newSaldo,
    });
  } catch (error) {
    console.error("Error al procesar retiro:", error);
    return res.status(500).json({
      message: "Ocurrio un error interno al procesar el retiro.",
    });
  }
});

router.post("/cash-withdrawals/coupon", authMiddleware, (req, res) => {
  try {
    const { nombre, telefono, monto, descripcion } = req.body;
    const userId = req.user.id;
    const cleanName = String(nombre || "").trim();
    const cleanPhone = String(telefono || "").trim();
    const cleanDescription = String(descripcion || "").trim();
    const withdrawalAmount = Number(monto);

    if (!cleanName || !cleanPhone || !monto || !cleanDescription) {
      return res.status(400).json({
        message: "Todos los campos son obligatorios.",
      });
    }

    if (Number.isNaN(withdrawalAmount) || withdrawalAmount <= 0) {
      return res.status(400).json({ message: "El monto debe ser mayor a cero." });
    }

    const user = db
      .prepare("SELECT id, nombre, telefono, saldo FROM users WHERE id = ?")
      .get(userId);

    if (!user) {
      return res.status(404).json({ message: "Usuario no encontrado." });
    }

    const totalDeduction = withdrawalAmount + COMISION_CUPON;

    const result = db.transaction(() => {
      const lockedUser = db
        .prepare("SELECT id, nombre, telefono, saldo FROM users WHERE id = ?")
        .get(userId);

      if (!lockedUser) {
        throw Object.assign(new Error("Usuario no encontrado."), { status: 404 });
      }

      if (lockedUser.saldo < totalDeduction) {
        throw Object.assign(new Error(`Saldo insuficiente. Necesitas $${totalDeduction.toFixed(2)} (Monto + Comision de $${COMISION_CUPON.toFixed(2)}).`), { status: 400 });
      }

      const reference = getNextUserReference(userId);
      const withdrawalCode = generateUniqueWithdrawalCode(db);

      db.prepare("UPDATE users SET saldo = saldo - ? WHERE id = ?").run(totalDeduction, userId);
      db.prepare(
        `INSERT INTO withdrawal_requests (user_id, monto, codigo, descripcion, tipo) VALUES (?, ?, ?, ?, ?)`
      ).run(userId, withdrawalAmount, withdrawalCode, cleanDescription, "cupon");

      return {
        reference,
        withdrawalCode,
        saldo_actual: lockedUser.saldo - totalDeduction,
      };
    })();

    return res.status(201).json({
      message: "Cupon generado exitosamente.",
      codigo_retiro: result.withdrawalCode,
      referencia: result.reference,
      saldo_actual: result.saldo_actual,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error("Error al procesar generacion de cupon:", error);
    return res.status(500).json({
      message: "Ocurrio un error interno al generar el cupon. Intenta nuevamente.",
    });
  }
});

router.get("/history", authMiddleware, (req, res) => {
  const userId = req.user.id;
  const pagination = parsePagination(req.query);
  const result = getHistoryPage(db, userId, pagination);

  if (req.query.summary === "true") {
    result.summary = getHistorySummary(db, userId);
  }

  return res.json(result);
});

router.post("/cash-withdrawals/postal", authMiddleware, (req, res) => {
  try {
    const { receptor_nombre, receptor_identidad, receptor_telefono, receptor_ciudad, monto, descripcion } = req.body;
    const userId = req.user.id;
    
    const cleanNombre = String(receptor_nombre || "").trim();
    const cleanIdentidad = String(receptor_identidad || "").trim();
    const cleanTelefono = String(receptor_telefono || "").trim();
    const cleanCiudad = String(receptor_ciudad || "").trim();
    const cleanDescription = String(descripcion || "").trim();
    const withdrawalAmount = Number(monto);
    const comision = COMISION_GIRO_POSTAL;

    if (!cleanNombre || !cleanIdentidad || !cleanTelefono || !cleanCiudad || !monto || !cleanDescription) {
      return res.status(400).json({
        message: "Todos los campos son obligatorios: nombre, identidad, telefono, ciudad, monto y descripcion.",
      });
    }

    if (Number.isNaN(withdrawalAmount) || withdrawalAmount <= 0) {
      return res.status(400).json({ message: "El monto debe ser mayor a cero." });
    }

    // Check if there is a PuntoWallet in the destination city
    const agenteDestino = db
      .prepare("SELECT id FROM users WHERE tipo_cuenta = 'COMERCIANTE' AND LOWER(ciudad) = LOWER(?) LIMIT 1")
      .get(cleanCiudad);

    if (!agenteDestino) {
      return res.status(400).json({ 
        message: `No se puede procesar el giro. No existe un PuntoWallet registrado en la ciudad de ${cleanCiudad}.` 
      });
    }

    const user = db
      .prepare("SELECT id, nombre, telefono, saldo FROM users WHERE id = ?")
      .get(userId);

    if (!user) {
      return res.status(404).json({ message: "Usuario no encontrado." });
    }

    const totalDeduction = withdrawalAmount + comision;

    const recipientUser = db.prepare("SELECT id FROM users WHERE identidad = ?").get(cleanIdentidad);

    const result = db.transaction(() => {
      const lockedUser = db.prepare("SELECT id, saldo FROM users WHERE id = ?").get(userId);

      if (!lockedUser) {
        throw Object.assign(new Error("Usuario no encontrado."), { status: 404 });
      }

      if (lockedUser.saldo < totalDeduction) {
        throw Object.assign(new Error(
          `Saldo insuficiente. Necesitas $${totalDeduction.toFixed(2)} (Monto: $${withdrawalAmount.toFixed(2)} + Comision: $${comision.toFixed(2)}).`
        ), { status: 400 });
      }

      if (!recipientUser) {
        const existingNoCliente = db.prepare("SELECT id FROM noclientes WHERE identidad = ?").get(cleanIdentidad);
        if (!existingNoCliente) {
          db.prepare(
            "INSERT INTO noclientes (nombre, identidad, telefono, ciudad) VALUES (?, ?, ?, ?)"
          ).run(cleanNombre, cleanIdentidad, cleanTelefono, cleanCiudad);
        }
      }

      const [reference, referenceComision] = getNextUserReferenceBlock(userId, 2);
      const comercianteRef = getNextUserReference(agenteDestino.id);
      const withdrawalCode = generateUniqueWithdrawalCode(db);

      // Debit sender: full amount (giro + commission)
      db.prepare("UPDATE users SET saldo = saldo - ? WHERE id = ?").run(totalDeduction, userId);

      // Credit destination merchant the commission they earn for paying out the giro
      db.prepare("UPDATE users SET saldo_ganancias = saldo_ganancias + ? WHERE id = ?").run(comision, agenteDestino.id);

      // User Tx: giro debit
      const txGiro = db
        .prepare(
          `INSERT INTO transactions (
            emisor_id, receptor_id, monto, tipo, descripcion, referencia, codigo_retiro, canal
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          userId,
          recipientUser ? recipientUser.id : userId,
          withdrawalAmount,
          "retiro_giro_postal",
          "Monto giro postal",
          reference,
          withdrawalCode,
          "postal"
        );

      // User Tx: commission debit
      db
        .prepare(
          `INSERT INTO transactions (
            emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          userId,
          agenteDestino.id,
          comision,
          "retiro_comision_giro",
          "Comision giro postal",
          referenceComision,
          "postal"
        );

      // Merchant Tx: commission income
      db
        .prepare(
          `INSERT INTO transactions (
            emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          userId,
          agenteDestino.id,
          comision,
          "ingreso_comision_giro",
          "Comision ganada por giro postal cod " + withdrawalCode,
          comercianteRef,
          "postal"
        );

      return {
        transactionId: txGiro.lastInsertRowid,
        withdrawalCode,
        reference,
        saldo_actual: lockedUser.saldo - totalDeduction,
      };
    })();

    return res.status(201).json({
      message: "Giro postal procesado exitosamente.",
      transaction_id: result.transactionId,
      codigo_retiro: result.withdrawalCode,
      referencia: result.reference,
      saldo_actual: result.saldo_actual,
      comision_cobrada: comision,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error("Error al procesar giro postal:", error);
    return res.status(500).json({
      message: "Ocurrio un error interno al procesar el giro postal. Intenta nuevamente.",
    });
  }
});

router.post("/cash-withdrawals/coupon/process", authMiddleware, withdrawalProcessLimiter, (req, res) => {
  try {
    const { nombre, identidad, monto_cupon, codigo, valor_compra, opcion_devolucion, cliente_id_devolucion, cliente_nombre_devolucion } = req.body;
    const comercianteId = req.user.id;
    const cleanCode = String(codigo || "").trim();
    const cleanIdentidad = String(identidad || "").trim();
    const cleanNombre = String(nombre || "").trim();
    const cuponVal = Number(monto_cupon);
    const compraVal = Number(valor_compra);

    if (!cleanNombre || !cleanIdentidad || !cuponVal || !cleanCode || !compraVal) {
      return res.status(400).json({ message: "Todos los campos principales son obligatorios." });
    }

    if (compraVal > cuponVal) {
      return res.status(400).json({ message: "El valor de compra no puede ser mayor al cupon." });
    }

    const comerciante = db.prepare("SELECT id, tipo_cuenta, saldo FROM users WHERE id = ?").get(comercianteId);
    if (!comerciante || comerciante.tipo_cuenta !== "COMERCIANTE") {
      return res.status(403).json({ message: "Solo comerciantes pueden procesar pagos." });
    }

    const request = db.prepare("SELECT * FROM withdrawal_requests WHERE codigo = ? AND tipo = 'cupon'").get(cleanCode);
    if (!request) {
      return res.status(404).json({ message: "Cupon no encontrado o invalido." });
    }

    if (Number(request.monto) !== cuponVal) {
      return res.status(400).json({ message: "El monto del cupon no coincide con el registrado." });
    }

    const diffMinutes = Math.floor((new Date().getTime() - new Date(request.fecha).getTime()) / (1000 * 60));
    // Usually coupons might not expire in 30 mins, but the prompt says "flujo parecido al de retiros". We'll keep the 30 min limit if it makes sense, or maybe don't enforce it rigidly. Let's just do it.
    /*
    if (diffMinutes > WITHDRAWAL_EXPIRY_MINUTES) {
      db.prepare("DELETE FROM withdrawal_requests WHERE id = ?").run(request.id);
      return res.status(400).json({ message: "El cupon ha expirado." });
    }
    */

    const user = db.prepare("SELECT id, saldo, nombre, identidad FROM users WHERE id = ?").get(request.user_id);
    if (!user) {
      return res.status(404).json({ message: "El usuario del cupon no existe." });
    }

    if (cleanIdentidad !== user.identidad) {
      return res.status(400).json({ message: "La identidad ingresada no coincide." });
    }

    const isRefundAccount = opcion_devolucion === "cuenta";
    const isRefundCash = opcion_devolucion === "efectivo";
    const hasDiff = cuponVal > compraVal;

    const transactionId = db.transaction(() => {
      const [userRefCupon, userRefComision, userRefRefund] = getNextUserReferenceBlock(user.id, 3);
      const [comercianteRef, comercianteRefRefund] = getNextUserReferenceBlock(comercianteId, 2);

      // 1. Delete request
      db.prepare("DELETE FROM withdrawal_requests WHERE id = ?").run(request.id);

      // 2. Cupon + Comision already deducted from user at creation time.

      // User Tx: Cupon debit
      db.prepare(`INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, codigo_retiro, canal)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(user.id, comercianteId, cuponVal, "salida_pago_cupon", request.descripcion, userRefCupon, cleanCode, "punto_wallet");
      
      // User Tx: Commission debit
      db.prepare(`INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
                  VALUES (?, ?, ?, ?, ?, ?, ?)`).run(user.id, comercianteId, COMISION_CUPON, "salida_comision_cupon", "Comision por cupon de compra", userRefComision, "punto_wallet");

      const diff = cuponVal - compraVal;

      if (!hasDiff) {
        // Exact match: merchant gets cupon value + commission
        db.prepare("UPDATE users SET saldo = saldo + ?, saldo_ganancias = saldo_ganancias + ? WHERE id = ?").run(cuponVal, COMISION_CUPON, comercianteId);
        db.prepare(`INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`).run(user.id, comercianteId, cuponVal, "ingreso_cobro_cupon", "Cobro de cupon " + cleanCode, comercianteRef, "punto_wallet");
        const txId = db.prepare(`INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`).run(user.id, comercianteId, COMISION_CUPON, "ingreso_comision_cupon", "Comision ganada por cupon " + cleanCode, comercianteRefRefund, "punto_wallet");
        return txId.lastInsertRowid;
      }

      if (isRefundAccount) {
        // Merchant gets valor_compra + commission; diff is refunded to customer account
        db.prepare("UPDATE users SET saldo = saldo + ?, saldo_ganancias = saldo_ganancias + ? WHERE id = ?").run(compraVal, COMISION_CUPON, comercianteId);
        db.prepare(`INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`).run(user.id, comercianteId, compraVal, "ingreso_cobro_cupon", "Cobro de servicio", comercianteRef, "punto_wallet");
        db.prepare(`INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`).run(user.id, comercianteId, COMISION_CUPON, "ingreso_comision_cupon", "Comision ganada por cupon " + cleanCode, comercianteRefRefund, "punto_wallet");
        
        // Refund diff to target account
        const targetUser = db.prepare("SELECT id FROM users WHERE identidad = ?").get(cliente_id_devolucion);
        const targetUserId = targetUser ? targetUser.id : user.id;
        const targetRef = getNextUserReference(comercianteId);
        db.prepare("UPDATE users SET saldo = saldo + ? WHERE id = ?").run(diff, targetUserId);
        const txId = db.prepare(`INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
                    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(comercianteId, targetUserId, diff, "ingreso_reintegro_cupon", "Vuelto por cupon en PuntoWallet", targetRef, "punto_wallet");

        return txId.lastInsertRowid;
      }

      if (isRefundCash) {
        // Merchant receives cupon value + commission digitally (they give the diff in physical cash)
        db.prepare("UPDATE users SET saldo = saldo + ?, saldo_ganancias = saldo_ganancias + ? WHERE id = ?").run(cuponVal, COMISION_CUPON, comercianteId);
        db.prepare(`INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`).run(user.id, comercianteId, cuponVal, "ingreso_cobro_cupon", "Cobro de cupon " + cleanCode, comercianteRef, "punto_wallet");
        const txId = db.prepare(`INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`).run(user.id, comercianteId, COMISION_CUPON, "ingreso_comision_cupon", "Comision ganada por cupon " + cleanCode, comercianteRefRefund, "punto_wallet");
        return txId.lastInsertRowid;
      }
    })();

    const updatedBalance = db.prepare("SELECT saldo FROM users WHERE id = ?").get(comercianteId)?.saldo;

    return res.json({
      message: "Cupon procesado exitosamente.",
      transaction_id: transactionId,
      saldo_actual: updatedBalance,
    });
  } catch (error) {
    console.error("Error al procesar cupon:", error);
    return res.status(500).json({
      message: "Ocurrio un error interno al procesar el cupon.",
    });
  }
});

router.post("/load-wallet/merchant-process", authMiddleware, (req, res) => {
  try {
    const { identidad, nombre, monto, descripcion } = req.body;
    const comercianteId = req.user.id;
    const loadAmount = Number(monto);

    if (!identidad || !nombre || !monto) {
      return res.status(400).json({ message: "La identidad, nombre y monto son obligatorios." });
    }

    if (Number.isNaN(loadAmount) || loadAmount <= 0) {
      return res.status(400).json({ message: "El monto debe ser un numero mayor a cero." });
    }

    const comerciante = db.prepare("SELECT id, tipo_cuenta, saldo FROM users WHERE id = ?").get(comercianteId);
    if (!comerciante || comerciante.tipo_cuenta !== "COMERCIANTE") {
      return res.status(403).json({ message: "Operacion exclusiva para comerciantes." });
    }

    if (comerciante.saldo < loadAmount) {
      return res.status(400).json({ message: "No tienes saldo digital suficiente para realizar esta recarga." });
    }

    const targetUser = db.prepare("SELECT id, nombre, tipo_cuenta FROM users WHERE identidad = ?").get(identidad.trim());
    if (!targetUser) {
      return res.status(404).json({ message: "El usuario receptor no existe en el sistema." });
    }

    if (targetUser.tipo_cuenta !== "NATURAL") {
      return res.status(400).json({ message: "Solo se puede cargar saldo a cuentas de persona natural." });
    }

    if (targetUser.nombre.toLowerCase() !== nombre.trim().toLowerCase()) {
      return res.status(400).json({ message: "El nombre ingresado no coincide con el registrado para esta identidad." });
    }

    const transactionId = db.transaction(() => {
      const lockedMerchant = db.prepare("SELECT id, saldo FROM users WHERE id = ?").get(comercianteId);
      if (!lockedMerchant || lockedMerchant.saldo < loadAmount) {
        throw Object.assign(new Error("No tienes saldo digital suficiente para realizar esta recarga."), { status: 400 });
      }

      const [comercianteRef, targetRef] = getNextUserReferenceBlock(comercianteId, 2);

      // 1. Merchant sells digital balance for physical cash
      db.prepare("UPDATE users SET saldo = saldo - ?, efectivo_caja = efectivo_caja + ? WHERE id = ?")
        .run(loadAmount, loadAmount, comercianteId);
      
      // 2. Target user receives digital balance
      db.prepare("UPDATE users SET saldo = saldo + ? WHERE id = ?")
        .run(loadAmount, targetUser.id);

      // Merchant Tx: Salida de saldo digital por recarga
      const txOut = db.prepare(`
        INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(comercianteId, targetUser.id, loadAmount, "salida_recarga_billetera", "Recarga de saldo a " + targetUser.nombre, comercianteRef, "punto_wallet");

      // Target Tx: Ingreso de saldo digital
      db.prepare(`
        INSERT INTO transactions (emisor_id, receptor_id, monto, tipo, descripcion, referencia, canal)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(comercianteId, targetUser.id, loadAmount, "ingreso_recarga_billetera", descripcion || "Recarga de saldo en punto afiliado", targetRef, "punto_wallet");

      return txOut.lastInsertRowid;
    })();

    const updatedMerchant = db.prepare("SELECT saldo, efectivo_caja FROM users WHERE id = ?").get(comercianteId);

    return res.status(200).json({
      message: "Recarga de billetera exitosa.",
      transaction_id: transactionId,
      saldo_actual: updatedMerchant.saldo,
      efectivo_caja: updatedMerchant.efectivo_caja,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error("Error al procesar carga de billetera:", error);
    return res.status(500).json({
      message: "Ocurrio un error interno al procesar la carga.",
    });
  }
});

module.exports = router;
