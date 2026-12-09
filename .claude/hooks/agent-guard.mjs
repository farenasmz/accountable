// PreToolUse hook for the project subagents (.claude/agents/). Usage:
//   node .claude/hooks/agent-guard.mjs <agent>      (agent: reviewer | ui-check)
// An agent's `tools` list can't limit which Bash commands it runs, so this hook does.
// Safe calls are approved (no prompt); anything else is blocked with exit code 2 and
// the reason goes back to the agent on stderr. It fails closed: unreadable input is blocked.
import path from "node:path";
import { pathToFileURL } from "node:url";

const GIT_READ = new Set(["diff", "log", "show", "status", "merge-base", "rev-parse", "ls-files", "ls-tree", "cat-file", "branch", "grep"]);
const GIT_GLOBAL_OK = new Set(["--no-pager", "--no-optional-locks"]);
const GIT_FORBIDDEN_ARG = [/^--output(=|$)/, /^--ext-diff$/, /^--no-index$/, /^-O/, /^--open-files-in-pager/];

const BRANCH_SHORT_OK = new Set(["a", "r", "v", "l"]);
const BRANCH_LONG_OK = ["--show-current", "--list", "--all", "--remotes", "--verbose", "--contains", "--no-contains", "--merged", "--no-merged", "--points-at", "--sort", "--format", "--color", "--no-color", "--column", "--no-column", "--abbrev", "--no-abbrev"];
const BRANCH_LISTING = new Set(["--list", "-l", "--contains", "--no-contains", "--merged", "--no-merged", "--points-at"]);

export const AGENTS = {
  reviewer: { scripts: ["review-context.mjs"], browser: false },
  "ui-check": { scripts: ["ui-check-preflight.mjs", "contrast.mjs"], browser: true },
};

const APP_ORIGINS = new Set(["http://localhost:5173", "http://127.0.0.1:5173"]);
const SCREENSHOT_NAME = /^[a-z0-9][a-z0-9-]*\.(png|jpe?g)$/;
const SAFE_KEYS = new Set(["Tab", "Shift+Tab", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"]);
// Tools that type, upload, drag or run arbitrary code: the ui-check agent only looks.
const BROWSER_BLOCKED = new Set([
  "browser_drag", "browser_drop", "browser_file_upload", "browser_fill_form", "browser_type", "browser_select_option",
  "browser_run_code_unsafe", "browser_route", "browser_unroute", "browser_network_state_set", "browser_set_storage_state",
  "browser_mouse_drag_xy", "browser_mouse_down", "browser_mouse_up", "browser_pdf_save",
]);
// Things a read-only browser_evaluate function has no reason to contain.
const EVALUATE_WRITES = [
  /\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /\beval\s*\(/, /new\s+Function/, /\bimport\s*\(/,
  /\b(localStorage|sessionStorage)\s*\.\s*(setItem|removeItem|clear)\b/, /classList\s*\.\s*(add|remove|toggle|replace)\b/,
  /\.\s*(click|submit|requestSubmit|dispatchEvent|setAttribute|removeAttribute|toggleAttribute|remove|append|appendChild|prepend|insertBefore|replaceWith|replaceChildren|insertAdjacent\w*)\s*\(/,
  /\b(innerHTML|outerHTML|textContent|innerText|value|checked|className|cookie|src|href)\s*=(?!=)/,
  /\.\s*style\s*\.\s*\w+\s*=(?!=)/, /\bdataset\s*\.\s*\w+\s*=(?!=)/, /\bdocument\s*\.\s*(write|open)\s*\(/,
  /\blocation\s*(\.\s*href\s*)?=(?!=)/, /\blocation\s*\.\s*(assign|replace|reload)\s*\(/, /\bhistory\s*\.\s*(pushState|replaceState|back|forward|go)\s*\(/,
];

function isEnvFile(token) {
  const name = path.basename(token.split(/[:\\]/).pop() ?? "");
  return name === ".env" || (name.startsWith(".env.") && name !== ".env.example");
}

/** Split a command like a shell would, but refuse anything that chains, redirects or expands. */
export function tokenize(command) {
  if (/[\n\r]/.test(command)) throw new Error("one command per call, no line breaks");
  const tokens = [];
  let cur = "";
  let open = false;
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (c === "'" || c === '"') {
      const end = command.indexOf(c, i + 1);
      if (end < 0) throw new Error("unclosed quote");
      const quoted = command.slice(i + 1, end);
      if (c === '"' && /[$`\\]/.test(quoted)) throw new Error("no $, backticks or backslashes inside double quotes");
      cur += quoted;
      open = true;
      i = end;
    } else if (/\s/.test(c)) {
      if (open) tokens.push(cur);
      cur = "";
      open = false;
    } else if (/[;&|<>`$(){}\\*?[\]~!#]/.test(c)) {
      throw new Error(`"${c}" is not allowed outside quotes (no chaining, pipes, redirects, globs or expansion)`);
    } else {
      cur += c;
      open = true;
    }
  }
  if (open) tokens.push(cur);
  return tokens;
}

function checkGit(args) {
  let i = 0;
  while (GIT_GLOBAL_OK.has(args[i])) i++;
  const sub = args[i];
  if (!sub || sub.startsWith("-")) return "git options before the subcommand are not allowed (only --no-pager)";
  if (!GIT_READ.has(sub)) return `git ${sub} is not a read-only command here`;
  const rest = args.slice(i + 1);
  const bad = rest.find((a) => GIT_FORBIDDEN_ARG.some((p) => p.test(a)));
  if (bad) return `git option ${bad} is not allowed (it can write files or run programs)`;
  if (sub === "branch") {
    for (const a of rest) {
      if (a.startsWith("--")) {
        if (!BRANCH_LONG_OK.some((ok) => a === ok || a.startsWith(`${ok}=`))) return `git branch ${a} is not allowed`;
      } else if (a.startsWith("-")) {
        if ([...a.slice(1)].some((ch) => !BRANCH_SHORT_OK.has(ch))) return `git branch ${a} is not allowed`;
      }
    }
    const positional = rest.some((a) => !a.startsWith("-"));
    if (positional && !rest.some((a) => BRANCH_LISTING.has(a) || a === "-l")) return "git branch <name> creates a branch; use git branch --list <pattern>";
  }
  return null;
}

export function checkBash(command, agent) {
  const rules = AGENTS[agent];
  if (!rules) return `unknown agent "${agent}"`;
  let tokens;
  try {
    tokens = tokenize(String(command ?? ""));
  } catch (e) {
    return e.message;
  }
  if (tokens.length === 0) return "empty command";
  const envToken = tokens.find(isEnvFile);
  if (envToken) return `${envToken} holds secrets and must not be read`;
  const [program, ...args] = tokens;
  if (program === "git") return checkGit(args);
  if (program === "node") {
    const script = (args[0] ?? "").replace(/^\.\//, "");
    const allowed = rules.scripts.map((s) => `.claude/scripts/${s}`);
    if (allowed.includes(script)) return null;
    return `node may only run ${allowed.join(", ")}`;
  }
  return `"${program}" is not allowed. Use the Read, Grep and Glob tools, read-only git (${[...GIT_READ].join(", ")}), or node ${rules.scripts.map((s) => `.claude/scripts/${s}`).join(" / ")}`;
}

export function checkBrowser(toolName, input, agent) {
  if (!AGENTS[agent]?.browser) return "this agent has no browser";
  const tool = String(toolName).split("__").pop();
  input ??= {};
  if (typeof input.url === "string") {
    let origin;
    try {
      origin = new URL(input.url).origin;
    } catch {
      return `"${input.url}" is not a valid URL`;
    }
    if (!APP_ORIGINS.has(origin)) return `only the app at http://localhost:5173 may be opened, not ${origin}`;
  }
  if (BROWSER_BLOCKED.has(tool)) return `${tool} can change data or run code; ui-check only looks`;
  if (tool.startsWith("browser_cookie_") || /^browser_(local|session)storage_(set|delete|clear)$/.test(tool)) return `${tool} changes stored data; ui-check only looks`;
  if (tool === "browser_take_screenshot" && input.filename !== undefined && !SCREENSHOT_NAME.test(String(input.filename)))
    return 'use a bare file name like "deals-dark.png"; screenshots are saved in .playwright-mcp/';
  if (tool === "browser_evaluate") {
    if (input.filename) return "browser_evaluate must not write files";
    const fn = String(input.function ?? "");
    const hit = EVALUATE_WRITES.find((p) => p.test(fn));
    if (hit) return `browser_evaluate is read-only; this function looks like it changes the page or data (matched ${hit})`;
  }
  if (tool === "browser_press_key" && !SAFE_KEYS.has(String(input.key))) return `only these keys are allowed: ${[...SAFE_KEYS].join(", ")}`;
  if (tool === "browser_handle_dialog" && input.accept) return "dialogs may only be dismissed (accept: false)";
  return null;
}

export function decide(payload, agent) {
  const name = String(payload?.tool_name ?? "");
  if (name === "Bash") return checkBash(payload?.tool_input?.command, agent);
  if (name.startsWith("mcp__")) return checkBrowser(name, payload?.tool_input, agent);
  return undefined; // not ours: let normal permissions decide
}

async function main() {
  const agent = process.argv[2];
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  let payload;
  try {
    payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    console.error("Blocked: agent-guard could not read the hook input.");
    process.exit(2);
  }
  const reason = decide(payload, agent);
  if (reason === undefined) process.exit(0);
  if (reason) {
    console.error(`Blocked for the ${agent} agent: ${reason}.`);
    process.exit(2);
  }
  console.log(JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow", permissionDecisionReason: `agent-guard: read-only call approved for ${agent}` },
  }));
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
