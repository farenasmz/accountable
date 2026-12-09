import type { StageKey } from "../api/types";

export interface StageInfo {
  key: StageKey;
  label: string;
  /** Usual probability of close, in percent. */
  probability: number;
  /** Full brand color, for fills, bars and dots. */
  color: string;
  /** Darker shade that is readable as text on a light background. */
  ink: string;
  /** Light tint for badge backgrounds. */
  tint: string;
  open: boolean;
}

export const STAGES: StageInfo[] = [
  { key: "new", label: "New", probability: 5, color: "#118AB2", ink: "#0B6E8F", tint: "#E0F1F7", open: true },
  {
    key: "qualified",
    label: "Qualified",
    probability: 15,
    color: "#FFC145",
    ink: "#8A5A00",
    tint: "#FFF0CF",
    open: true,
  },
  {
    key: "proposal",
    label: "Proposal",
    probability: 35,
    color: "#F78C6B",
    ink: "#A63F23",
    tint: "#FDE5DD",
    open: true,
  },
  {
    key: "negotiation",
    label: "Negotiation",
    probability: 70,
    color: "#83EACF",
    ink: "#02705A",
    tint: "#DDF9F1",
    open: true,
  },
  { key: "won", label: "Won", probability: 100, color: "#06D6A0", ink: "#02705A", tint: "#C4F5E7", open: false },
  { key: "lost", label: "Lost", probability: 0, color: "#9CB1B7", ink: "#3F5C69", tint: "#E3EBED", open: false },
];

const BY_KEY = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<StageKey, StageInfo>;

export function stageInfo(key: StageKey): StageInfo {
  return BY_KEY[key];
}

export function isOpenStage(key: StageKey): boolean {
  return BY_KEY[key].open;
}
