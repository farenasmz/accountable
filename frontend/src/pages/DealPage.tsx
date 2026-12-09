import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useRecord, useTimeline } from "../api/hooks";
import type { Deal } from "../api/types";
import { LateBadge, StageBadge } from "../components/Badges";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { ActivityForm, DealForm } from "../components/forms";
import { PlusIcon } from "../components/Icons";
import { Timeline } from "../components/Timeline";
import { formatDate, formatMoneyExact, formatPercent, todayISO } from "../lib/format";
import { isLate } from "../lib/late";
import { NotFound } from "./NotFound";

export function DealPage() {
  const id = Number(useParams().id);
  const deal = useRecord<Deal>("deals", id);
  const timeline = useTimeline("deals", id);
  const nav = useNavigate();
  const [modal, setModal] = useState<"edit" | "delete" | "activity" | null>(null);

  if (deal.isError) return <NotFound what="deal" />;
  if (!deal.data) return <div className="skeleton" aria-busy="true" />;
  const d = deal.data;

  return (
    <>
      <Link className="back" to="/deals">
        ← Deals
      </Link>
      <div className="page-top">
        <h1>{d.name}</h1>
        <StageBadge stage={d.stage} />
        {isLate(d, todayISO()) && <LateBadge />}
        <span className="spacer" />
        <button className="btn" onClick={() => setModal("activity")}>
          <PlusIcon /> Log activity
        </button>
        <button className="btn secondary" onClick={() => setModal("edit")}>
          Edit
        </button>
        <button className="btn danger" onClick={() => setModal("delete")}>
          Delete
        </button>
      </div>
      <div className="record">
        <section className="panel" aria-label="Details">
          <h2>Details</h2>
          <dl className="details">
            <dt>Organization</dt>
            <dd>
              {d.organization_id ? (
                <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
              ) : (
                <span className="muted">No organization</span>
              )}
            </dd>
            <dt>Main contact</dt>
            <dd>{d.contact_id ? <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link> : "—"}</dd>
            <dt>Value</dt>
            <dd className="mono">{formatMoneyExact(d.value)}</dd>
            <dt>Probability</dt>
            <dd className="mono">{formatPercent(d.probability)}</dd>
            <dt>{d.stage === "won" || d.stage === "lost" ? "Closed" : "Expected close"}</dt>
            <dd className="mono">{formatDate(d.close_date) || "—"}</dd>
          </dl>
        </section>
        <section className="panel" aria-label="Timeline">
          <h2>Timeline</h2>
          <p className="hint">Newest first, including every change of stage</p>
          <Timeline
            items={timeline.data}
            loading={timeline.isLoading}
            emptyText="Log a call, email or note to start the timeline."
          />
        </section>
      </div>
      {modal === "edit" && <DealForm record={d} onClose={() => setModal(null)} />}
      {modal === "activity" && <ActivityForm dealId={id} onClose={() => setModal(null)} />}
      {modal === "delete" && (
        <ConfirmDelete
          kind="deals"
          id={id}
          name={d.name}
          onClose={() => setModal(null)}
          onDeleted={() => nav("/deals")}
        />
      )}
    </>
  );
}
