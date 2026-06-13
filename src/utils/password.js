const MIN_PASSWORD_LENGTH = 8;

function validatePassword(password) {
  const value = String(password || "");

  if (value.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      message: `La contrasena debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
    };
  }

  if (!/[a-zA-Z]/.test(value)) {
    return {
      valid: false,
      message: "La contrasena debe incluir al menos una letra.",
    };
  }

  if (!/\d/.test(value)) {
    return {
      valid: false,
      message: "La contrasena debe incluir al menos un numero.",
    };
  }

  return { valid: true };
}

module.exports = {
  MIN_PASSWORD_LENGTH,
  validatePassword,
};
