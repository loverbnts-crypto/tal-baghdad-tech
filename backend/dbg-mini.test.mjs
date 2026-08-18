import { test } from "node:test";
import assert from "node:assert/strict";

let value = 0;
async function getValue() {
  if (!value) {
    await new Promise((r) => setTimeout(r, 5));
    value = 42;
  }
  return value;
}

test("lazy async init works", async () => {
  const v = await getValue();
  assert.equal(v, 42);
});
