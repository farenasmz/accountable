// Run with: npm run test:agents
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { checkBash, checkBrowser, decide } from "./agent-guard.mjs";

const allowed = (cmd, agent = "reviewer") => assert.equal(checkBash(cmd, agent), null, cmd);
const blocked = (cmd, agent = "reviewer") => assert.ok(checkBash(cmd, agent), `should block: ${cmd}`);

describe("agent-guard: Bash", () => {
  it("allows read-only git", () => {
    for (const cmd of [
      "git diff main...HEAD --stat",
      "git --no-pager log main..HEAD --oneline",
      "git show main:frontend/src/App.tsx",
      "git status --short",
      "git merge-base main dark-mode",
      "git rev-parse --verify --quiet main",
      "git ls-tree --name-only HEAD docs/changes/dark-mode/",
      "git branch --show-current",
      "git branch --list 'dark-*'",
      "git branch -a -v",
      'git grep -n "data-theme"',
    ])
      allowed(cmd);
  });
  it("blocks git that writes, switches or runs programs", () => {
    for (const cmd of [
      "git commit -m x", "git checkout main", "git switch main", "git stash", "git reset --hard", "git push",
      "git fetch", "git add .", "git branch new-branch", "git branch -D main", "git branch -vd x",
      "git branch --set-upstream-to=origin/main", "git diff --output=out.txt", "git log -p --ext-diff",
      "git -c core.pager=sh diff", "git -C /tmp status", "git grep -Ovim x", "git diff --no-index /dev/null .env",
    ])
      blocked(cmd);
  });
  it("blocks chaining, pipes, redirects and expansion", () => {
    for (const cmd of [
      "git diff; rm -rf x", "git diff && git commit", "git log | head", "git diff > out.txt", "git show $(whoami)",
      "git show `id`", 'git show "$HOME"', "git diff\ngit commit", "git log *", "cd x",
    ])
      blocked(cmd);
  });
  it("blocks reading secrets", () => {
    blocked("git show HEAD:.env");
    blocked("git diff main -- backend/.env.local");
    allowed("git show HEAD:.env.example");
  });
  it("blocks other programs, and only allows each agent's own scripts", () => {
    blocked("cat .env");
    blocked("grep -r secret .");
    blocked("npm test");
    blocked("node -e 'process.exit()'");
    allowed("node .claude/scripts/review-context.mjs dark-mode main");
    blocked("node .claude/scripts/contrast.mjs '#000' '#fff'");
    allowed("node .claude/scripts/contrast.mjs '#000' 'rgb(255, 255, 255)'", "ui-check");
    allowed("node ./.claude/scripts/ui-check-preflight.mjs", "ui-check");
    blocked("node .claude/scripts/review-context.mjs", "ui-check");
    blocked("git status", "someone-else");
  });
});

describe("agent-guard: browser", () => {
  const T = (tool) => `mcp__playwright-ui__${tool}`;
  const ok = (tool, input) => assert.equal(checkBrowser(T(tool), input, "ui-check"), null, tool);
  const no = (tool, input) => assert.ok(checkBrowser(T(tool), input, "ui-check"), `should block: ${tool}`);
  it("only opens the local app", () => {
    ok("browser_navigate", { url: "http://localhost:5173/deals" });
    ok("browser_navigate", { url: "http://127.0.0.1:5173/" });
    no("browser_navigate", { url: "https://example.com" });
    no("browser_navigate", { url: "http://localhost:8731/api/deals" });
    no("browser_tabs", { action: "new", url: "https://example.com" });
  });
  it("keeps screenshots as bare names in the output folder", () => {
    ok("browser_take_screenshot", { fullPage: true });
    ok("browser_take_screenshot", { filename: "deals-dark-delete-dialog.png" });
    no("browser_take_screenshot", { filename: "../src/x.png" });
    no("browser_take_screenshot", { filename: "C:\\x.png" });
  });
  it("keeps evaluate read-only", () => {
    ok("browser_evaluate", { function: "() => getComputedStyle(document.body).fontFamily" });
    ok("browser_evaluate", { function: "() => document.documentElement.dataset.theme === 'dark'" });
    no("browser_evaluate", { function: "() => fetch('/api/deals/1', { method: 'DELETE' })" });
    no("browser_evaluate", { function: "() => localStorage.setItem('accountable-theme', 'dark')" });
    no("browser_evaluate", { function: "() => { document.body.innerHTML = '' }" });
    no("browser_evaluate", { function: "() => document.querySelector('button').click()" });
    no("browser_evaluate", { function: "() => 1", filename: "out.json" });
  });
  it("blocks tools that type, drag, upload or change storage", () => {
    for (const tool of ["browser_drag", "browser_file_upload", "browser_fill_form", "browser_type", "browser_run_code_unsafe", "browser_cookie_set", "browser_localstorage_set"])
      no(tool, {});
    ok("browser_click", { element: "Switch to dark mode", ref: "e12" });
    ok("browser_localstorage_get", { key: "accountable-theme" });
  });
  it("only presses navigation keys and only dismisses dialogs", () => {
    ok("browser_press_key", { key: "Tab" });
    ok("browser_press_key", { key: "Escape" });
    no("browser_press_key", { key: "Enter" });
    ok("browser_handle_dialog", { accept: false });
    no("browser_handle_dialog", { accept: true });
  });
  it("the reviewer has no browser", () => {
    assert.ok(checkBrowser(T("browser_navigate"), { url: "http://localhost:5173/" }, "reviewer"));
  });
});

describe("agent-guard: hook protocol", () => {
  const hook = fileURLToPath(new URL("./agent-guard.mjs", import.meta.url));
  const run = (payload, agent = "reviewer") => spawnSync(process.execPath, [hook, agent], { input: payload, encoding: "utf8" });
  it("approves a safe call without a prompt", () => {
    const r = run(JSON.stringify({ tool_name: "Bash", tool_input: { command: "git status" } }));
    assert.equal(r.status, 0);
    assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, "allow");
  });
  it("blocks with exit 2 and a reason", () => {
    const r = run(JSON.stringify({ tool_name: "Bash", tool_input: { command: "git commit -m x" } }));
    assert.equal(r.status, 2);
    assert.match(r.stderr, /Blocked for the reviewer agent/);
  });
  it("fails closed on bad input and ignores other tools", () => {
    assert.equal(run("not json").status, 2);
    const r = run(JSON.stringify({ tool_name: "Read", tool_input: { file_path: "a" } }));
    assert.equal(r.status, 0);
    assert.equal(r.stdout, "");
    assert.equal(decide({ tool_name: "Grep" }, "reviewer"), undefined);
  });
});
