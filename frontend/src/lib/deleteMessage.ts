import type { DeleteImpact } from "../api/types";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The sentence that follows "Delete <name>?" in the confirmation dialog. */
export function deleteEffects(impact: DeleteImpact): string {
  const { kind, contacts, deals, activities } = impact;
  if (kind === "organization") {
    if (!contacts && !deals) return "It has no contacts or deals.";
    const parts = [contacts && plural(contacts, "contact"), deals && plural(deals, "deal")].filter(Boolean);
    return `Its ${parts.join(" and ")} will be kept with no organization.`;
  }
  if (kind === "contact") {
    const gone = activities
      ? `Their ${plural(activities, "activity", "activities")} will be deleted.`
      : "They have no activities.";
    const kept = deals ? ` Their ${plural(deals, "deal")} will be kept with no main contact.` : "";
    return gone + kept;
  }
  return activities
    ? `Its ${plural(activities, "activity", "activities")}, including stage changes, will be deleted.`
    : "It has no activities.";
}
