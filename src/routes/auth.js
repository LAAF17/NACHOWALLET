const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/database");
const { JWT_SECRET } = require("../middleware/authMiddleware");
const { authLimiter } = require("../middleware/rateLimiters");
const { SALDO_INICIAL } = require("../constants");
const { validatePassword } = require("../utils/password");
const { coordsForCity } = require("../utils/coordinates");

const router = express.Router();

router.post("/register", authLimiter, (req, res) => {
  const { nombre, identidad, email, telefono, edad, sexo, tipo_cuenta = "NATURAL", nombre_negocio, rubro_negocio, ciudad } = req.body;

  if (!nombre || !identidad || !email || !telefono || !edad || !sexo || !ciudad) {
    return res.status(400).json({
      message: "Todos los campos son obligatorios: nombre, identidad, email, telefono, edad, sexo y ciudad.",
    });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ message: "El formato de correo electronico no es valido." });
  }

  const nameParts = nombre.trim().split(" ");
  if (nameParts.length !== 2) {
    return res.status(400).json({ message: "El nombre debe contener exactamente un nombre y un apellido separados por un espacio." });
  }

  if (telefono.length > 20) {
    return res.status(400).json({ message: "El numero de telefono no es valido." });
  }

  if (tipo_cuenta === "COMERCIANTE") {
    if (!nombre_negocio || nombre_negocio.trim() === "") {
      return res.status(400).json({ message: "El nombre del negocio es obligatorio para comerciantes." });
    }
    if (nombre_negocio.trim().length > 30) {
      return res.status(400).json({ message: "El nombre del negocio no puede exceder los 30 caracteres." });
    }
    if (!rubro_negocio || !["Minisuper/Mercado", "Restaurante", "Servicios(Transporte, Estetica, Tecnicos, Otros)"].includes(rubro_negocio)) {
      return res.status(400).json({ message: "Debe seleccionar un rubro de negocio valido." });
    }
    if (identidad.length > 14) {
      return res.status(400).json({ message: "La identidad comercial debe tener maximo 14 caracteres." });
    }
    if (!/[a-zA-Z]/.test(identidad)) {
      return res.status(400).json({ message: "La identidad comercial debe incluir obligatoriamente una letra." });
    }
  } else {
    if (identidad.length > 13) {
      return res.status(400).json({ message: "La identidad de persona natural debe tener maximo 13 caracteres." });
    }
    if (!/^\d+$/.test(identidad)) {
      return res.status(400).json({ message: "La identidad de persona natural solo debe contener numeros." });
    }
  }

  const existingEmail = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existingEmail) {
    return res.status(409).json({ message: "El email ya esta registrado." });
  }

  const existingIdentity = db.prepare("SELECT id FROM users WHERE identidad = ?").get(identidad);
  if (existingIdentity) {
    return res.status(409).json({ message: "El numero de identidad ya esta registrado." });
  }

  const edadNumero = Number(edad);
  if (!Number.isInteger(edadNumero) || edadNumero <= 0) {
    return res.status(400).json({ message: "La edad debe ser un numero entero mayor a 0." });
  }

  const sexoNormalizado = String(sexo).trim();
  if (!sexoNormalizado) {
    return res.status(400).json({ message: "El campo sexo es obligatorio." });
  }

  const temporaryPasswordHash = bcrypt.hashSync(`TEMP_${Date.now()}_${email}`, 10);
  const saldoInicial = tipo_cuenta === "COMERCIANTE" ? SALDO_INICIAL.COMERCIANTE : SALDO_INICIAL.NATURAL;
  const { latitud, longitud } = coordsForCity(ciudad, identidad);

  const result = db
    .prepare(
      `INSERT INTO users (nombre, identidad, email, password, telefono, edad, sexo, password_configurada, saldo, tipo_cuenta, nombre_negocio, rubro_negocio, ciudad, latitud, longitud)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      nombre,
      identidad,
      email,
      temporaryPasswordHash,
      telefono,
      edadNumero,
      sexoNormalizado,
      0,
      saldoInicial,
      tipo_cuenta,
      nombre_negocio || null,
      rubro_negocio || null,
      ciudad,
      latitud,
      longitud
    );

  return res.status(201).json({
    message: "Cuenta creada con exito.",
    next_step: "create_password",
    user: {
      id: result.lastInsertRowid,
      nombre,
      identidad,
      email,
      telefono,
      edad: edadNumero,
      sexo: sexoNormalizado,
      tipo_cuenta,
      nombre_negocio,
      rubro_negocio,
      ciudad,
    },
  });
});

router.post("/create-password", authLimiter, (req, res) => {
  const { email, identidad, password } = req.body;

  if (!email || !identidad || !password) {
    return res.status(400).json({ message: "Email, identidad y password son obligatorios." });
  }

  if (String(identidad).trim() === "") {
    return res.status(400).json({ message: "El numero de identidad no es valido." });
  }

  const passwordCheck = validatePassword(password);
  if (!passwordCheck.valid) {
    return res.status(400).json({ message: passwordCheck.message });
  }

  const user = db
    .prepare(
      "SELECT id, nombre, email, saldo, password_configurada FROM users WHERE email = ? AND identidad = ?"
    )
    .get(email, identidad);

  if (!user) {
    return res.status(404).json({ message: "No se encontro una cuenta con esos datos." });
  }

  if (user.password_configurada) {
    return res.status(403).json({
      message: "Esta cuenta ya tiene contrasena configurada. Inicia sesion para acceder.",
    });
  }

  const hashedPassword = bcrypt.hashSync(password, 10);
  db.prepare("UPDATE users SET password = ?, password_configurada = 1 WHERE id = ?").run(
    hashedPassword,
    user.id
  );

  return res.json({
    message: "Contrasena creada con exito.",
  });
});

router.post("/login", authLimiter, (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email y password son obligatorios." });
  }

  const user = db
    .prepare(
      "SELECT id, nombre, email, identidad, telefono, edad, sexo, password, password_configurada, saldo, created_at, last_login_at, ciudad, tipo_cuenta, nombre_negocio FROM users WHERE email = ?"
    )
    .get(email);

  if (!user) {
    return res.status(401).json({ message: "Credenciales invalidas." });
  }

  if (!user.password_configurada) {
    return res.status(403).json({ message: "Debes crear tu contrasena antes de iniciar sesion." });
  }

  if (!bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ message: "Credenciales invalidas." });
  }

  db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(new Date().toISOString(), user.id);
  db.prepare("INSERT INTO user_logins (user_id) VALUES (?)").run(user.id);
  
  const userWithLastLogin = db
    .prepare(
      "SELECT id, nombre, email, identidad, telefono, edad, sexo, saldo, created_at, last_login_at, ciudad, tipo_cuenta, nombre_negocio, rubro_negocio FROM users WHERE id = ?"
    )
    .get(user.id);

  const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: "24h" });

  return res.json({
    message: "Inicio de sesion exitoso.",
    token,
    user: {
      id: userWithLastLogin.id,
      nombre: userWithLastLogin.nombre,
      identidad: userWithLastLogin.identidad,
      email: userWithLastLogin.email,
      telefono: userWithLastLogin.telefono,
      edad: userWithLastLogin.edad,
      sexo: userWithLastLogin.sexo,
      ciudad: userWithLastLogin.ciudad,
      tipo_cuenta: userWithLastLogin.tipo_cuenta,
      nombre_negocio: userWithLastLogin.nombre_negocio,
      rubro_negocio: userWithLastLogin.rubro_negocio,
      saldo: userWithLastLogin.saldo,
      created_at: userWithLastLogin.created_at,
      last_login_at: userWithLastLogin.last_login_at,
    },
  });
});

module.exports = router;
