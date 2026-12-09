// PreToolUse hook: refuse any edit to a .env file (secrets live there).
// .env.example is allowed. Exit code 2 blocks the tool call and the message
// on stderr goes back to the agent.
import path from "node:path";

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);

let input;
try {
  input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
} catch {
  process.exit(0); // not our payload; don't get in the way
}

const target = input?.tool_input?.file_path ?? input?.tool_input?.notebook_path;
if (typeof target === "string") {
  const name = path.basename(target.replaceAll("\\", "/"));
  const isEnv = name === ".env" || (name.startsWith(".env.") && name !== ".env.example");
  if (isEnv) {
    console.error(`Blocked: editing ${name} is not allowed. Ask the user to change it, or edit .env.example instead.`);
    process.exit(2);
  }
}
process.exit(0);
