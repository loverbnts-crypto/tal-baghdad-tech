// Production build driver.
//
// Why this exists: the Vite CLI entry (`node_modules/.bin/vite`) cannot be
// executed inside the in-browser Freebuff shell — the shell's binary executor
// chokes on the ESM bin shim ("SyntaxError: Unexpected string"), so `vite
// build` exits 0 without producing any output and the deployment fails with an
// empty dist. Driving the build through Vite's JavaScript API produces the
// exact same result (it is what the CLI calls internally) and works reliably
// in this environment, with correct exit codes and error reporting.
//
// TypeScript is intentionally not run here: the Freebuff platform already
// runs `tsc -b --noEmit` as its automatic post-edit check, and spawning a
// subprocess from inside this wrapper is unreliable in the sandboxed shell.
import { fileURLToPath } from "node:url";
import path from "node:path";
import { build } from "vite";

const here = path.dirname(fileURLToPath(import.meta.url));
const configFile = path.resolve(here, "../vite.config.ts");

const started = Date.now();
try {
  await build({ configFile, logLevel: "info" });
  console.log(
    `\n✓ Production build finished in ${((Date.now() - started) / 1000).toFixed(1)}s`,
  );
} catch (err) {
  console.error("\n✗ Production build failed:");
  console.error(err instanceof Error ? err.message : String(err));
  if (err instanceof Error && err.stack) {
    console.error(err.stack.split("\n").slice(0, 8).join("\n"));
  }
  process.exit(1);
}
