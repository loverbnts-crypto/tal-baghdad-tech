import { test, before, after } from "node:test";
import assert from "node:assert/strict";

let t = null;
before(async () => {
  await new Promise((r) => setTimeout(r, 5));
  t = { app: "ok" };
});
after(async () => {
  if (t) console.error("AFTER-RAN", t.app);
});

test("before hook ran", () => {
  assert.ok(t && t.app === "ok", "t should be set by before hook");
});
