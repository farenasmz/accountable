// Stop hook: run `npm run check:quick` when the agent finishes a turn.
// On failure it blocks the stop ONCE and hands the output back to the agent to
// fix. On the retry Claude Code sets stop_hook_active=true, and we let it stop,
// so this can never loop forever.
import { spawnSync } from "node:child_process";

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);

let input = {};
try {
  input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
} catch {
  // no/invalid payload: treat as a first stop
}

if (input.stop_hook_active) process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const result = spawnSync("npm run check:quick", {
  cwd,
  shell: true,
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});

if (result.status === 0) process.exit(0);

const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.trim();
const tail = output.length > 6000 ? `...\n${output.slice(-6000)}` : output;
const reason = `\`npm run check:quick\` failed (exit ${result.status ?? result.error?.message}). Fix the problems below, don't weaken any rule, then finish.\n\n${tail}`;
console.log(JSON.stringify({ decision: "block", reason }));
process.exit(0);
