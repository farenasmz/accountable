import type { StageKey } from "../api/types";

export interface StageInfo {
  key: StageKey;
  label: string;
  /** Usual probability of close, in percent. */
  probability: number;
  /** CSS color for fills, bars and dots (a token, not a hex value). */
  color: string;
  /** CSS color for text that is readable on `tint`. */
  ink: string;
  /** CSS color for badge backgrounds. */
  tint: string;
  open: boolean;
}

const STAGE_LIST = [
  { key: "new", label: "New", probability: 5, open: true },
  { key: "qualified", label: "Qualified", probability: 15, open: true },
  { key: "proposal", label: "Proposal", probability: 35, open: true },
  { key: "negotiation", label: "Negotiation", probability: 70, open: true },
  { key: "won", label: "Won", probability: 100, open: false },
  { key: "lost", label: "Lost", probability: 0, open: false },
] as const;

// The colors themselves live in styles/tokens.css, so light and dark mode can give them different values
export const STAGES: StageInfo[] = STAGE_LIST.map((s) => ({
  ...s,
  color: `var(--stage-${s.key})`,
  ink: `var(--stage-${s.key}-ink)`,
  tint: `var(--stage-${s.key}-tint)`,
}));

const BY_KEY = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<StageKey, StageInfo>;

export function stageInfo(key: StageKey): StageInfo {
  return BY_KEY[key];
}

export function isOpenStage(key: StageKey): boolean {
  return BY_KEY[key].open;
}
