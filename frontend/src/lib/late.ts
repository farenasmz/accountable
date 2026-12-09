import type { StageKey } from "../api/types";
import { isOpenStage } from "./stages";

/** A deal still open after its expected close date is late. Closing today is not late. */
export function isLate(deal: { stage: StageKey; close_date: string | null }, today: string): boolean {
  return isOpenStage(deal.stage) && !!deal.close_date && deal.close_date < today;
}
