import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = fileURLToPath(new URL("..", import.meta.url));
const COLOR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/;

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  );
}

// Every color is a token in styles/tokens.css, so a mode can change it in one place
const styled = files(SRC).filter((f) => /\.(css|ts|tsx)$/.test(f) && !f.endsWith("tokens.css") && !/\.test\./.test(f));

describe("colors live only in tokens.css", () => {
  it("finds the files to check", () => {
    expect(styled.length).toBeGreaterThan(20);
  });

  it.each(styled.map((f) => [f.slice(SRC.length), f]))("%s has no color literal", (_name, file) => {
    const lines = readFileSync(file, "utf8").split("\n");
    const found = lines.filter((l) => COLOR_LITERAL.test(l));
    expect(found).toEqual([]);
  });
});
