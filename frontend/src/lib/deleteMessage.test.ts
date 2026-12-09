import { describe, expect, it } from "vitest";
import { deleteEffects } from "./deleteMessage";

const base = { name: "X", contacts: 0, deals: 0, activities: 0 };

describe("delete confirmation text", () => {
  it("organization: contacts and deals are kept with no organization", () => {
    expect(deleteEffects({ ...base, kind: "organization", contacts: 4, deals: 3 })).toBe(
      "Its 4 contacts and 3 deals will be kept with no organization.",
    );
    expect(deleteEffects({ ...base, kind: "organization", contacts: 1, deals: 0 })).toBe(
      "Its 1 contact will be kept with no organization.",
    );
    expect(deleteEffects({ ...base, kind: "organization" })).toBe("It has no contacts or deals.");
  });
  it("contact: activities are deleted, deals kept with no main contact", () => {
    expect(deleteEffects({ ...base, kind: "contact", activities: 5, deals: 2 })).toBe(
      "Their 5 activities will be deleted. Their 2 deals will be kept with no main contact.",
    );
    expect(deleteEffects({ ...base, kind: "contact", activities: 1 })).toBe("Their 1 activity will be deleted.");
  });
  it("deal: activities including stage changes are deleted", () => {
    expect(deleteEffects({ ...base, kind: "deal", activities: 6 })).toBe(
      "Its 6 activities, including stage changes, will be deleted.",
    );
  });
});
