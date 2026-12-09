import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useContacts } from "../api/hooks";
import type { Contact } from "../api/types";
import { StatusBadge } from "../components/Badges";
import { textColumn } from "../components/columns";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DataTable } from "../components/DataTable";
import { ContactForm } from "../components/forms";
import { statusCounts, type StatusFilter } from "../lib/tableUtils";

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "lead", label: "Lead" },
  { key: "qualified", label: "Qualified" },
  { key: "customer", label: "Customer" },
];

export function Contacts() {
  const q = useContacts();
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const prefilter = useCallback((c: Contact) => filter === "all" || c.status === filter, [filter]);
  const counts = statusCounts(q.data ?? []);
  const columns = useMemo(
    () => [
      textColumn<Contact>(
        "Name",
        (c) => c.name,
        (c) => <Link to={`/contacts/${c.id}`}>{c.name}</Link>,
        "name",
      ),
      textColumn<Contact>(
        "Organization",
        (c) => c.organization_name ?? "",
        (c) =>
          c.organization_id ? (
            <Link to={`/organizations/${c.organization_id}`}>{c.organization_name}</Link>
          ) : (
            <span className="muted">No organization</span>
          ),
      ),
      textColumn<Contact>("Job title", (c) => c.job_title),
      textColumn<Contact>("Email", (c) => c.email),
      textColumn<Contact>("Phone", (c) => c.phone),
      textColumn<Contact>(
        "Status",
        (c) => c.status,
        (c) => <StatusBadge status={c.status} />,
      ),
    ],
    [],
  );
  return (
    <>
      <DataTable
        title="Contacts"
        noun="contact"
        data={q.data}
        columns={columns}
        loading={q.isLoading}
        error={q.isError ? "Couldn't load contacts." : undefined}
        prefilter={prefilter}
        searchFields={(c) => [c.name, c.email, c.organization_name]}
        rowName={(c) => c.name}
        onAdd={() => setEditing("new")}
        addLabel="Add contact"
        onEdit={setEditing}
        onDelete={setDeleting}
        emptyText="Add the people you deal with, from new leads to customers."
        toolbar={
          <div className="filters" role="group" aria-label="Show contacts by status">
            {FILTERS.map((f) => (
              <button key={f.key} className="chip" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
                {f.label} <span className="n">{counts[f.key]}</span>
              </button>
            ))}
          </div>
        }
      />
      {editing && <ContactForm record={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDelete kind="contacts" id={deleting.id} name={deleting.name} onClose={() => setDeleting(null)} />
      )}
    </>
  );
}
