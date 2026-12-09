import { useQuery } from "@tanstack/react-query";
import { fetchDeleteImpact, useDeleteRecord, type Kind } from "../api/hooks";
import { deleteEffects } from "../lib/deleteMessage";
import { Dialog } from "./SidePanel";
import { useToast } from "./Toast";

export function ConfirmDelete({
  kind,
  id,
  name,
  onClose,
  onDeleted,
}: {
  kind: Kind;
  id: number;
  name: string;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const impact = useQuery({
    queryKey: ["delete-impact", kind, id],
    queryFn: () => fetchDeleteImpact(kind, id),
    gcTime: 0,
  });
  const del = useDeleteRecord(kind);
  const toast = useToast();

  const confirm = () =>
    del.mutate(id, {
      onSuccess: () => {
        toast(`Deleted ${name}`);
        onClose();
        onDeleted?.();
      },
      onError: (e) => toast(e.message, "error"),
    });

  return (
    <Dialog title={`Delete ${name}?`} onClose={onClose}>
      <p>
        {impact.isError
          ? "Couldn't check what is linked to this record."
          : impact.data
            ? deleteEffects(impact.data)
            : "Checking linked records…"}
      </p>
      <div className="form-actions">
        <button className="btn danger" onClick={confirm} disabled={!impact.data || del.isPending}>
          Delete
        </button>
        <button className="btn secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  );
}
