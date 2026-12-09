// Prints what the reviewer agent needs to start a review, using read-only git only.
// Usage: node .claude/scripts/review-context.mjs [branch] [base]
// branch defaults to the current branch; base defaults to main, then origin/main.
import { execFileSync } from "node:child_process";

const REF = /^(?!.*\.\.)[A-Za-z0-9._/-]+$/;
const git = (...args) =>
  execFileSync("git", ["--no-pager", ...args], { encoding: "utf8", env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" } }).trim();
const tryGit = (...args) => {
  try {
    return git(...args);
  } catch {
    return null;
  }
};

const [argBranch, argBase] = process.argv.slice(2);
for (const ref of [argBranch, argBase]) {
  if (ref !== undefined && !REF.test(ref)) {
    console.error(`Not a branch name: ${ref}`);
    process.exit(1);
  }
}

const branch = argBranch ?? tryGit("branch", "--show-current");
if (!branch) {
  console.error("HEAD is detached. Name the branch to review: node .claude/scripts/review-context.mjs <branch>");
  process.exit(1);
}
if (!tryGit("rev-parse", "--verify", "--quiet", `${branch}^{commit}`)) {
  console.error(`Branch not found: ${branch}`);
  process.exit(1);
}
const base = [argBase, "main", "origin/main"].find((b) => b && tryGit("rev-parse", "--verify", "--quiet", `${b}^{commit}`));
if (!base) {
  console.error("No base branch found (tried main and origin/main). Name one: review-context.mjs <branch> <base>");
  process.exit(1);
}
if (git("rev-parse", branch) === git("rev-parse", base)) {
  console.error(`${branch} and ${base} point at the same commit: there is nothing to review.`);
  process.exit(1);
}

const fork = git("merge-base", base, branch);
const commits = git("log", "--oneline", `${base}..${branch}`);
const stat = git("diff", "--stat", `${base}...${branch}`);
const current = tryGit("branch", "--show-current");
const status = git("status", "--short");
const folder = `docs/changes/${branch}/`;
const changeFiles = tryGit("ls-tree", "--name-only", branch, folder) ?? "";

console.log(`Branch: ${branch}${current === branch ? " (checked out)" : ` (not checked out; working tree is on ${current || "a detached HEAD"})`}`);
console.log(`Base: ${base}`);
console.log(`Fork point: ${fork}`);
console.log(`\nCommits (${commits ? commits.split("\n").length : 0}):\n${commits || "(none)"}`);
console.log(`\nFiles changed:\n${stat || "(none)"}`);
console.log(`\nChange folder ${folder}: ${changeFiles ? changeFiles.split("\n").map((f) => f.split("/").pop()).join(", ") : "missing — review against docs/spec.md alone"}`);
console.log(`\nWorking tree (not part of the branch, not reviewed unless asked):\n${status || "clean"}`);
