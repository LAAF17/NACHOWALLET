const jwt = require("jsonwebtoken");
const { cleanupExpiredWithdrawals } = require("../utils/cleanup");

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET no esta definido en las variables de entorno (.env).");
}

function authMiddleware(req, res, next) {
  // Ejecutar limpieza pasiva de retiros vencidos
  cleanupExpiredWithdrawals();

  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Token no proporcionado." });
  }

  const token = header.split(" ")[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Token invalido o expirado." });
  }
}

module.exports = {
  authMiddleware,
  JWT_SECRET,
};
