import { Link } from "react-router-dom";
import type { Deal } from "../api/types";
import { formatMoney, todayISO } from "../lib/format";
import { isLate } from "../lib/late";
import { LateBadge, StageBadge } from "./Badges";
import { PlusIcon } from "./Icons";

/** The deals linked to a record, on its page. The Add button only shows when `onAdd` is given. */
export function DealsPanel({ deals, emptyText, onAdd }: { deals: Deal[]; emptyText: string; onAdd?: () => void }) {
  const today = todayISO();
  return (
    <section className="panel" aria-label="Deals">
      <div className="page-top" style={{ marginBottom: 0 }}>
        <h2>
          Deals <span className="muted mono">{deals.length}</span>
        </h2>
        <span className="spacer" />
        {onAdd && (
          <button className="btn small secondary" onClick={onAdd}>
            <PlusIcon size={14} /> Add deal
          </button>
        )}
      </div>
      {deals.length === 0 ? (
        <p className="muted" style={{ marginTop: 8 }}>
          {emptyText}
        </p>
      ) : (
        <ul className="mini-list">
          {deals.map((d) => (
            <li key={d.id}>
              <Link to={`/deals/${d.id}`}>{d.name}</Link>
              <StageBadge stage={d.stage} />
              {isLate(d, today) && <LateBadge />}
              <span className="right">{formatMoney(d.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
