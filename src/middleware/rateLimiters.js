const rateLimit = require("express-rate-limit");

const noop = (_req, _res, next) => next();
const isTest = process.env.NODE_ENV === "test";

const authLimiter = isTest
  ? noop
  : rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Demasiados intentos. Espera unos minutos antes de volver a intentar.",
  },
    });

const withdrawalProcessLimiter = isTest
  ? noop
  : rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Demasiados intentos de validacion de codigo. Intenta mas tarde.",
  },
});

module.exports = {
  authLimiter,
  withdrawalProcessLimiter,
};
