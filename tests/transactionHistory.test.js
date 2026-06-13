const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parsePagination } = require("../src/services/transactionHistory");

test("parsePagination usa valores por defecto", () => {
  const result = parsePagination({});
  assert.equal(result.page, 1);
  assert.equal(result.limit, 20);
  assert.equal(result.offset, 0);
});

test("parsePagination respeta pagina y limite", () => {
  const result = parsePagination({ page: "3", limit: "10" });
  assert.equal(result.page, 3);
  assert.equal(result.limit, 10);
  assert.equal(result.offset, 20);
});

test("parsePagination limita el maximo a 100", () => {
  const result = parsePagination({ limit: "500" });
  assert.equal(result.limit, 100);
});
