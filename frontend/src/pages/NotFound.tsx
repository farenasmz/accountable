import { Link } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";

export function NotFound({ what = "page" }: { what?: string }) {
  return (
    <EmptyState
      title={`We can't find that ${what}`}
      text="It may have been deleted."
      action={
        <Link className="btn" to="/">
          Back to the dashboard
        </Link>
      }
    />
  );
}
