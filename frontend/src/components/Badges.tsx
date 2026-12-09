import type { StageKey } from "../api/types";
import { stageInfo } from "../lib/stages";

export function StageBadge({ stage }: { stage: StageKey }) {
  const s = stageInfo(stage);
  return (
    <span className="badge" style={{ background: s.tint, color: s.ink }}>
      <i style={{ background: s.color }} />
      {s.label}
    </span>
  );
}

const STATUS = {
  lead: { label: "Lead", bg: "#FFF0CF", fg: "#8A5A00" },
  qualified: { label: "Qualified", bg: "#E0F1F7", fg: "#0B6E8F" },
  customer: { label: "Customer", bg: "#C4F5E7", fg: "#02705A" },
} as const;

export function StatusBadge({ status }: { status: keyof typeof STATUS }) {
  const s = STATUS[status];
  return (
    <span className="badge" style={{ background: s.bg, color: s.fg }}>
      {s.label}
    </span>
  );
}

export const LateBadge = () => <span className="late">Late</span>;
