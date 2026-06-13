const crypto = require("crypto");

const CODE_LENGTH = 12;
const MAX_GENERATION_ATTEMPTS = 10;

function generateWithdrawalCodeCandidate() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(CODE_LENGTH);
  let code = "";

  for (let i = 0; i < CODE_LENGTH; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }

  return code;
}

function generateUniqueWithdrawalCode(db) {
  const existsStmt = db.prepare("SELECT id FROM withdrawal_requests WHERE codigo = ?");

  for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt++) {
    const code = generateWithdrawalCodeCandidate();
    if (!existsStmt.get(code)) {
      return code;
    }
  }

  throw new Error("No se pudo generar un codigo de retiro unico.");
}

module.exports = {
  CODE_LENGTH,
  generateUniqueWithdrawalCode,
};
