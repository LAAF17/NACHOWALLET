const bcrypt = require("bcryptjs");
const db = require("../src/config/database");

const BASE_USER = {
  nombre: "Juan Perez",
  identidad: "0801199900001",
  email: "juan@test.com",
  telefono: "+50499990001",
  edad: 25,
  sexo: "Masculino",
  ciudad: "Tegucigalpa",
};

function registerUser(overrides = {}) {
  return { ...BASE_USER, ...overrides };
}

function createUserWithPassword({
  nombre = "Juan Perez",
  identidad = "0801199900001",
  email = "juan@test.com",
  password = "Secreta123",
  saldo = 1000,
  tipo_cuenta = "NATURAL",
} = {}) {
  const hash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare(
      `INSERT INTO users (nombre, identidad, email, password, telefono, edad, sexo, password_configurada, saldo, tipo_cuenta, ciudad)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
    )
    .run(nombre, identidad, email, hash, "+50499990001", 25, "Masculino", saldo, tipo_cuenta, "Tegucigalpa");

  return { id: result.lastInsertRowid, email, password, identidad };
}

module.exports = {
  registerUser,
  createUserWithPassword,
};
