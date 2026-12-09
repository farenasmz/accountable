import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useDeals } from "../api/hooks";
import type { Deal } from "../api/types";
import { LateBadge, StageBadge } from "../components/Badges";
import { dateColumn, numberColumn, textColumn } from "../components/columns";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DataTable } from "../components/DataTable";
import { DealForm } from "../components/forms";
import { formatDate, formatMoney, formatPercent, todayISO } from "../lib/format";
import { isLate } from "../lib/late";
import { STAGES } from "../lib/stages";

export function Deals() {
  const q = useDeals();
  const [editing, setEditing] = useState<Deal | "new" | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const today = todayISO();
  const columns = useMemo(
    () => [
      textColumn<Deal>(
        "Deal",
        (d) => d.name,
        (d) => <Link to={`/deals/${d.id}`}>{d.name}</Link>,
        "name",
      ),
      textColumn<Deal>(
        "Organization",
        (d) => d.organization_name ?? "",
        (d) =>
          d.organization_id ? (
            <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
          ) : (
            <span className="muted">No organization</span>
          ),
      ),
      textColumn<Deal>(
        "Contact",
        (d) => d.contact_name ?? "",
        (d) =>
          d.contact_id ? (
            <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link>
          ) : (
            <span className="muted">—</span>
          ),
      ),
      numberColumn<Deal>(
        "Stage",
        (d) => STAGES.findIndex((s) => s.key === d.stage),
        (d) => <StageBadge stage={d.stage} />,
      ),
      numberColumn<Deal>(
        "Value",
        (d) => d.value,
        (d) => <span className="mono">{formatMoney(d.value)}</span>,
      ),
      numberColumn<Deal>(
        "Probability",
        (d) => d.probability,
        (d) => <span className="mono">{formatPercent(d.probability)}</span>,
      ),
      dateColumn<Deal>(
        "Close date",
        (d) => d.close_date,
        (d) => (
          <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
            <span className="mono">{formatDate(d.close_date) || "—"}</span>
            {isLate(d, today) && <LateBadge />}
          </span>
        ),
      ),
    ],
    [today],
  );
  return (
    <>
      <DataTable
        title="Deals"
        noun="deal"
        data={q.data}
        columns={columns}
        loading={q.isLoading}
        error={q.isError ? "Couldn't load deals." : undefined}
        searchFields={(d) => [d.name, d.organization_name]}
        rowName={(d) => d.name}
        onAdd={() => setEditing("new")}
        addLabel="Add deal"
        onEdit={setEditing}
        onDelete={setDeleting}
        emptyText="Add a potential sale to start filling the pipeline."
      />
      {editing && <DealForm record={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDelete kind="deals" id={deleting.id} name={deleting.name} onClose={() => setDeleting(null)} />
      )}
    </>
  );
}
