const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const fs = require("fs");
const os = require("os");
const request = require("supertest");

let app;
let dbPath;

before(() => {
  dbPath = path.join(os.tmpdir(), `nachowallet-test-${Date.now()}.db`);
  process.env.NODE_ENV = "test";
  process.env.DB_PATH = dbPath;
  process.env.JWT_SECRET = "test-jwt-secret";

  const { createApp } = require("../src/app");
  app = createApp();
});

after(() => {
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }
});

test("create-password rechaza cuentas que ya tienen contrasena", async () => {
  const { registerUser } = require("./helpers");

  const user = registerUser();
  await request(app).post("/api/auth/register").send(user).expect(201);

  await request(app)
    .post("/api/auth/create-password")
    .send({ email: user.email, identidad: user.identidad, password: "Secreta123" })
    .expect(200);

  const retry = await request(app)
    .post("/api/auth/create-password")
    .send({ email: user.email, identidad: user.identidad, password: "OtraSecreta123" })
    .expect(403);

  assert.match(retry.body.message, /ya tiene contrasena/i);
});

test("transferencia reduce saldo del emisor y aumenta el del receptor", async () => {
  const { createUserWithPassword } = require("./helpers");
  const db = require("../src/config/database");

  const sender = createUserWithPassword({
    email: "sender@test.com",
    identidad: "0801111111111",
    saldo: 500,
  });
  const receiver = createUserWithPassword({
    email: "receiver@test.com",
    identidad: "0801222222222",
    saldo: 100,
  });

  const login = await request(app)
    .post("/api/auth/login")
    .send({ email: sender.email, password: sender.password })
    .expect(200);

  await request(app)
    .post("/api/transactions/transfer")
    .set("Authorization", `Bearer ${login.body.token}`)
    .send({ receptor_id: receiver.id, monto: 150 })
    .expect(201);

  const senderBalance = db.prepare("SELECT saldo FROM users WHERE id = ?").get(sender.id).saldo;
  const receiverBalance = db.prepare("SELECT saldo FROM users WHERE id = ?").get(receiver.id).saldo;

  assert.equal(senderBalance, 350);
  assert.equal(receiverBalance, 250);
});

test("transferencia falla con saldo insuficiente", async () => {
  const { createUserWithPassword } = require("./helpers");

  const sender = createUserWithPassword({
    email: "pobre@test.com",
    identidad: "0801333333333",
    saldo: 50,
  });
  const receiver = createUserWithPassword({
    email: "rich@test.com",
    identidad: "0801444444444",
    saldo: 100,
  });

  const login = await request(app)
    .post("/api/auth/login")
    .send({ email: sender.email, password: sender.password })
    .expect(200);

  const response = await request(app)
    .post("/api/transactions/transfer")
    .set("Authorization", `Bearer ${login.body.token}`)
    .send({ receptor_id: receiver.id, monto: 200 })
    .expect(400);

  assert.match(response.body.message, /saldo insuficiente/i);
});
