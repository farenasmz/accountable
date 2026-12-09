import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDeals, useRecord, useTimeline } from "../api/hooks";
import type { Contact } from "../api/types";
import { StatusBadge } from "../components/Badges";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DealsPanel } from "../components/DealsPanel";
import { ActivityForm, ContactForm, DealForm } from "../components/forms";
import { PlusIcon } from "../components/Icons";
import { Timeline } from "../components/Timeline";
import { NotFound } from "./NotFound";

function ContactDetails({ contact: c }: { contact: Contact }) {
  return (
    <section className="panel" aria-label="Details">
      <h2>Details</h2>
      <dl className="details">
        <dt>Organization</dt>
        <dd>
          {c.organization_id ? (
            <Link to={`/organizations/${c.organization_id}`}>{c.organization_name}</Link>
          ) : (
            <span className="muted">No organization</span>
          )}
        </dd>
        <dt>Job title</dt>
        <dd>{c.job_title || "—"}</dd>
        <dt>Email</dt>
        <dd>{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : "—"}</dd>
        <dt>Phone</dt>
        <dd>{c.phone || "—"}</dd>
      </dl>
    </section>
  );
}

export function ContactPage() {
  const id = Number(useParams().id);
  const contact = useRecord<Contact>("contacts", id);
  const deals = useDeals();
  const timeline = useTimeline("contacts", id);
  const nav = useNavigate();
  const [modal, setModal] = useState<"edit" | "delete" | "activity" | "deal" | null>(null);

  if (contact.isError) return <NotFound what="contact" />;
  if (!contact.data) return <div className="skeleton" aria-busy="true" />;
  const c = contact.data;
  const myDeals = deals.data?.filter((d) => d.contact_id === id) ?? [];

  return (
    <>
      <Link className="back" to="/contacts">
        ← Contacts
      </Link>
      <div className="page-top">
        <h1>{c.name}</h1>
        <StatusBadge status={c.status} />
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
        <div className="stack">
          <ContactDetails contact={c} />
          <DealsPanel
            deals={myDeals}
            emptyText="This contact is not the main contact on any deal."
            onAdd={c.organization_id ? () => setModal("deal") : undefined}
          />
        </div>
        <section className="panel" aria-label="Timeline">
          <h2>Timeline</h2>
          <p className="hint">Activities with this contact and on their deals, newest first</p>
          <Timeline
            items={timeline.data}
            loading={timeline.isLoading}
            showSubject
            self={{ kind: "contact", id }}
            emptyText="Log a call, email or note to start the timeline."
          />
        </section>
      </div>
      {modal === "edit" && <ContactForm record={c} onClose={() => setModal(null)} />}
      {modal === "activity" && <ActivityForm contactId={id} onClose={() => setModal(null)} />}
      {modal === "deal" && (
        <DealForm presetOrg={c.organization_id ?? undefined} presetContact={id} onClose={() => setModal(null)} />
      )}
      {modal === "delete" && (
        <ConfirmDelete
          kind="contacts"
          id={id}
          name={c.name}
          onClose={() => setModal(null)}
          onDeleted={() => nav("/contacts")}
        />
      )}
    </>
  );
}
