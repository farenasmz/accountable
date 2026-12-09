import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useContacts, useDeals, useRecord, useTimeline } from "../api/hooks";
import type { Contact, Organization } from "../api/types";
import { StatusBadge } from "../components/Badges";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DealsPanel } from "../components/DealsPanel";
import { ContactForm, DealForm, OrganizationForm } from "../components/forms";
import { PlusIcon } from "../components/Icons";
import { Timeline } from "../components/Timeline";
import { NotFound } from "./NotFound";

function OrganizationDetails({ organization: o }: { organization: Organization }) {
  return (
    <section className="panel" aria-label="Details">
      <h2>Details</h2>
      <dl className="details">
        <dt>Industry</dt>
        <dd>{o.industry || "—"}</dd>
        <dt>Website</dt>
        <dd>
          {o.website ? (
            <a href={o.website} target="_blank" rel="noreferrer">
              {o.website}
            </a>
          ) : (
            "—"
          )}
        </dd>
        <dt>Notes</dt>
        <dd>{o.notes || "—"}</dd>
      </dl>
    </section>
  );
}

function ContactsPanel({ contacts, onAdd }: { contacts: Contact[]; onAdd: () => void }) {
  return (
    <section className="panel" aria-label="Contacts">
      <div className="page-top" style={{ marginBottom: 0 }}>
        <h2>
          Contacts <span className="muted mono">{contacts.length}</span>
        </h2>
        <span className="spacer" />
        <button className="btn small secondary" onClick={onAdd}>
          <PlusIcon size={14} /> Add contact
        </button>
      </div>
      {contacts.length === 0 ? (
        <p className="muted" style={{ marginTop: 8 }}>
          No contacts yet.
        </p>
      ) : (
        <ul className="mini-list">
          {contacts.map((c) => (
            <li key={c.id}>
              <Link to={`/contacts/${c.id}`}>{c.name}</Link>
              <span className="muted">{c.job_title}</span>
              <span className="right">
                <StatusBadge status={c.status} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function OrganizationPage() {
  const id = Number(useParams().id);
  const org = useRecord<Organization>("organizations", id);
  const contacts = useContacts();
  const deals = useDeals();
  const timeline = useTimeline("organizations", id);
  const nav = useNavigate();
  const [modal, setModal] = useState<"edit" | "delete" | "contact" | "deal" | null>(null);

  if (org.isError) return <NotFound what="organization" />;
  if (!org.data) return <div className="skeleton" aria-busy="true" />;
  const o = org.data;
  const myContacts = contacts.data?.filter((c) => c.organization_id === id) ?? [];
  const myDeals = deals.data?.filter((d) => d.organization_id === id) ?? [];

  return (
    <>
      <Link className="back" to="/organizations">
        ← Organizations
      </Link>
      <div className="page-top">
        <h1>{o.name}</h1>
        <span className="spacer" />
        <button className="btn secondary" onClick={() => setModal("edit")}>
          Edit
        </button>
        <button className="btn danger" onClick={() => setModal("delete")}>
          Delete
        </button>
      </div>
      <div className="record">
        <div className="stack">
          <OrganizationDetails organization={o} />
          <ContactsPanel contacts={myContacts} onAdd={() => setModal("contact")} />
          <DealsPanel deals={myDeals} emptyText="No deals yet." onAdd={() => setModal("deal")} />
        </div>
        <section className="panel" aria-label="Timeline">
          <h2>Timeline</h2>
          <p className="hint">Everything that has happened with this organization's contacts and deals, newest first</p>
          <Timeline
            items={timeline.data}
            loading={timeline.isLoading}
            showSubject
            emptyText="Log a call, email or note on one of its contacts or deals and it will show up here."
          />
        </section>
      </div>
      {modal === "edit" && <OrganizationForm record={o} onClose={() => setModal(null)} />}
      {modal === "contact" && <ContactForm presetOrg={id} onClose={() => setModal(null)} />}
      {modal === "deal" && <DealForm presetOrg={id} onClose={() => setModal(null)} />}
      {modal === "delete" && (
        <ConfirmDelete
          kind="organizations"
          id={id}
          name={o.name}
          onClose={() => setModal(null)}
          onDeleted={() => nav("/organizations")}
        />
      )}
    </>
  );
}
