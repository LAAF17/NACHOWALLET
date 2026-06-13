const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validatePassword, MIN_PASSWORD_LENGTH } = require("../src/utils/password");

test("validatePassword acepta contrasenas validas", () => {
  const result = validatePassword("Secreta123");
  assert.equal(result.valid, true);
});

test("validatePassword rechaza contrasenas cortas", () => {
  const result = validatePassword("Ab1");
  assert.equal(result.valid, false);
  assert.match(result.message, new RegExp(String(MIN_PASSWORD_LENGTH)));
});

test("validatePassword exige letra y numero", () => {
  assert.equal(validatePassword("12345678").valid, false);
  assert.equal(validatePassword("abcdefgh").valid, false);
});
