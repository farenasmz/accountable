import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useOrganizations } from "../api/hooks";
import type { Organization } from "../api/types";
import { numberColumn, textColumn } from "../components/columns";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DataTable } from "../components/DataTable";
import { OrganizationForm } from "../components/forms";

export function Organizations() {
  const q = useOrganizations();
  const [editing, setEditing] = useState<Organization | "new" | null>(null);
  const [deleting, setDeleting] = useState<Organization | null>(null);
  const columns = useMemo(
    () => [
      textColumn<Organization>(
        "Name",
        (o) => o.name,
        (o) => <Link to={`/organizations/${o.id}`}>{o.name}</Link>,
        "name",
      ),
      textColumn<Organization>("Industry", (o) => o.industry),
      textColumn<Organization>("Website", (o) => o.website),
      numberColumn<Organization>(
        "Contacts",
        (o) => o.contact_count,
        (o) => <span className="mono">{o.contact_count}</span>,
      ),
      numberColumn<Organization>(
        "Deals",
        (o) => o.deal_count,
        (o) => <span className="mono">{o.deal_count}</span>,
      ),
    ],
    [],
  );
  return (
    <>
      <DataTable
        title="Organizations"
        noun="organization"
        data={q.data}
        columns={columns}
        loading={q.isLoading}
        error={q.isError ? "Couldn't load organizations." : undefined}
        searchFields={(o) => [o.name]}
        rowName={(o) => o.name}
        onAdd={() => setEditing("new")}
        addLabel="Add organization"
        onEdit={setEditing}
        onDelete={setDeleting}
        emptyText="Add the companies you do business with, then add their contacts and deals."
      />
      {editing && (
        <OrganizationForm record={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <ConfirmDelete kind="organizations" id={deleting.id} name={deleting.name} onClose={() => setDeleting(null)} />
      )}
    </>
  );
}
