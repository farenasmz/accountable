// Checks the app is up before the ui-check agent opens a browser.
// Usage: node .claude/scripts/ui-check-preflight.mjs   (exit 1 if anything is down)
import { execFileSync } from "node:child_process";

const checks = [
  ["Web app", "http://localhost:5173/"],
  ["API through the web app", "http://localhost:5173/api/health"],
  ["API", "http://127.0.0.1:8731/api/health"],
];
let ok = true;
for (const [label, url] of checks) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    console.log(`${res.ok ? "OK  " : "FAIL"} ${label} ${url} (${res.status})`);
    ok &&= res.ok;
  } catch (e) {
    console.log(`FAIL ${label} ${url} (${e.cause?.code ?? e.name})`);
    ok = false;
  }
}
try {
  execFileSync("git", ["check-ignore", "-q", ".playwright-mcp/probe.png"]);
  console.log("OK   .playwright-mcp/ is git-ignored");
} catch {
  console.log("FAIL .playwright-mcp/ is not git-ignored: do not take screenshots");
  ok = false;
}
if (!ok) console.log("\nThe app is not ready. Ask the user to run `npm run dev`; do not start it yourself.");
process.exit(ok ? 0 : 1);
