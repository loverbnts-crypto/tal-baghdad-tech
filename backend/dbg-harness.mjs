import { createTestApp } from "./dist-test/tests/phase3/harness.js";

try {
  const t = await createTestApp();
  console.log("OK app=", !!t.app);
  await t.app.close();
  await t.pool.end();
  console.log("CLOSED");
} catch (e) {
  console.error("FAIL:", e && e.stack ? e.stack.slice(0, 2000) : e);
  process.exit(1);
}
