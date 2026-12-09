// WCAG contrast between two colors, as the browser reports them.
// Usage: node .claude/scripts/contrast.mjs "<text color>" "<background color>"
// Colors: #rgb, #rrggbb, rgb(r, g, b) or rgba(r, g, b, a). A see-through text color is
// blended over the background first; the background itself must be opaque.
import path from "node:path";
import { pathToFileURL } from "node:url";

export function parse(color) {
  const s = String(color).trim().toLowerCase();
  let m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (m) {
    const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(1);
  }
  m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return [+m[1], +m[2], +m[3], a];
  }
  throw new Error(`Can't read the color "${color}". Use #hex, rgb() or rgba().`);
}

const channel = (v) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

export function ratio(fg, bg) {
  const back = parse(bg);
  if (back[3] < 1) throw new Error("The background must be opaque; read the color of the element behind it.");
  const front = parse(fg);
  const blended = front.slice(0, 3).map((c, i) => c * front[3] + back[i] * (1 - front[3]));
  const [hi, lo] = [luminance(blended), luminance(back)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [fg, bg] = process.argv.slice(2);
  try {
    if (!fg || !bg) throw new Error('Usage: node .claude/scripts/contrast.mjs "<text color>" "<background color>"');
    const r = ratio(fg, bg);
    const verdict = r >= 4.5 ? "passes AA for all text" : r >= 3 ? "passes AA only for large text and graphics (3:1)" : "fails AA";
    console.log(`${r.toFixed(2)}:1 ${verdict}`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
