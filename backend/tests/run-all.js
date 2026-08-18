// Backend Phase-2 test runner: node backend/tests/run-all.js
import { run as runDbTests } from "./run-db-tests.js";
import { run as runPolicyTests } from "./run-policy-tests.js";

const suites = [runDbTests(), runPolicyTests()];

let pass = 0;
let fail = 0;
console.log("=".repeat(88));
for (const suite of suites) {
  console.log(`\n▸ ${suite.name}`);
  for (const note of suite.notes) console.log(`  ⚠  ${note}`);
  let suiteFail = 0;
  for (const r of suite.results) {
    if (r.ok) {
      pass++;
      console.log(`  ✅ ${r.name}`);
    } else {
      fail++;
      suiteFail++;
      console.log(`  ❌ ${r.name}\n     ${r.error}`);
    }
  }
  console.log(`  ── ${suite.results.length - suiteFail}/${suite.results.length} passed`);
}
console.log("=".repeat(88));
console.log(`TOTAL: ${pass} passed, ${fail} failed (${suites.reduce((a, s) => a + s.results.length, 0)} assertions)`);
process.exit(fail > 0 ? 1 : 0);
