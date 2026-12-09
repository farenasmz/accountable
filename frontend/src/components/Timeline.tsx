import { useState } from "react";
import { Link } from "react-router-dom";
import { useDeleteActivity, useMarkDone } from "../api/hooks";
import type { Activity } from "../api/types";
import { formatDate, todayISO } from "../lib/format";
import { EmptyState } from "./EmptyState";
import { ActivityForm } from "./forms";
import { ActivityIcon, EditIcon, TrashIcon } from "./Icons";
import { Dialog } from "./SidePanel";
import { useToast } from "./Toast";

const TYPE_LABEL: Record<string, string> = { note: "Note", call: "Call", email: "Email", stage_change: "Stage change" };

/** What an activity belongs to, as a link. Hidden when the timeline is for that very record. */
function subjectLink(a: Activity) {
  return a.subject_kind === "deal" ? `/deals/${a.subject_id}` : `/contacts/${a.subject_id}`;
}

export type Self = { kind: "contact" | "deal"; id: number };

function ActivitySubject({ activity: a }: { activity: Activity }) {
  return (
    <>
      {a.subject_name && (
        <>
          {" "}
          · <Link to={subjectLink(a)}>{a.subject_name}</Link>
        </>
      )}
      {a.organization_name && <> · {a.organization_name}</>}
    </>
  );
}

function FollowUpToggle({ activity: a }: { activity: Activity }) {
  const markDone = useMarkDone();
  const overdue = !!a.follow_up_date && !a.done && a.follow_up_date < todayISO();
  const status = a.done ? "Follow-up done" : overdue ? "Follow-up overdue" : "Follow-up";
  return (
    <label className={`follow${overdue ? " overdue" : ""}`}>
      <input
        type="checkbox"
        className="cb"
        checked={a.done}
        onChange={(e) => markDone.mutate({ id: a.id, done: e.target.checked })}
        aria-label={`Follow-up on ${formatDate(a.follow_up_date)} done`}
      />
      {status} · {formatDate(a.follow_up_date)}
    </label>
  );
}

function ActivityTools({
  description,
  onEdit,
  onDelete,
}: {
  description: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="tools">
      <button className="icon-btn" aria-label={`Edit activity: ${description}`} onClick={onEdit}>
        <EditIcon />
      </button>
      <button className="icon-btn danger" aria-label={`Delete activity: ${description}`} onClick={onDelete}>
        <TrashIcon />
      </button>
    </div>
  );
}

function DeleteActivityDialog({ activity: a, onClose }: { activity: Activity; onClose: () => void }) {
  const del = useDeleteActivity();
  const toast = useToast();
  const confirm = () =>
    del.mutate(a.id, {
      onSuccess: () => {
        toast("Activity deleted");
        onClose();
      },
    });
  return (
    <Dialog title="Delete this activity?" onClose={onClose}>
      <p>{a.follow_up_date ? "Its follow-up will be removed too." : "This can't be undone."}</p>
      <div className="form-actions">
        <button className="btn danger" onClick={confirm}>
          Delete
        </button>
        <button className="btn secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  );
}

export function ActivityRow({
  activity: a,
  showSubject,
  editable = true,
  self,
}: {
  activity: Activity;
  showSubject?: boolean;
  editable?: boolean;
  self?: Self;
}) {
  const isSelf = !!self && a.subject_kind === self.kind && a.subject_id === self.id;
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const manual = a.type !== "stage_change";

  return (
    <div className="act" data-testid="activity">
      <div className={`ic ${a.type}`} title={TYPE_LABEL[a.type]}>
        <ActivityIcon type={a.type} />
      </div>
      <div className="body">
        <div className="tx">{a.description}</div>
        <div className="sm">
          {TYPE_LABEL[a.type]}
          {showSubject && !isSelf && <ActivitySubject activity={a} />}
        </div>
        {manual && a.follow_up_date && <FollowUpToggle activity={a} />}
        {manual && editable && (
          <ActivityTools
            description={a.description}
            onEdit={() => setEditing(true)}
            onDelete={() => setDeleting(true)}
          />
        )}
      </div>
      <div className="dt">{formatDate(a.occurred_at)}</div>
      {editing && <ActivityForm record={a} onClose={() => setEditing(false)} />}
      {deleting && <DeleteActivityDialog activity={a} onClose={() => setDeleting(false)} />}
    </div>
  );
}

export function Timeline({
  items,
  loading,
  showSubject,
  emptyText,
  self,
}: {
  items: Activity[] | undefined;
  loading?: boolean;
  showSubject?: boolean;
  emptyText: string;
  self?: Self;
}) {
  if (loading)
    return (
      <div aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton" />
        ))}
      </div>
    );
  if (!items?.length) return <EmptyState title="Nothing here yet" text={emptyText} />;
  return (
    <div>
      {items.map((a) => (
        <ActivityRow key={a.id} activity={a} showSubject={showSubject} self={self} />
      ))}
    </div>
  );
}
