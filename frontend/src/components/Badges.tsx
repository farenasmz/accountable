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
  lead: { label: "Lead" },
  qualified: { label: "Qualified" },
  customer: { label: "Customer" },
} as const;

export function StatusBadge({ status }: { status: keyof typeof STATUS }) {
  const s = STATUS[status];
  return (
    <span
      className="badge"
      style={{ background: `var(--status-${status}-tint)`, color: `var(--status-${status}-ink)` }}
    >
      {s.label}
    </span>
  );
}

export const LateBadge = () => <span className="late">Late</span>;
