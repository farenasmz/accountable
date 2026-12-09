export type StageKey = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type ContactStatus = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email" | "stage_change";

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  contact_count: number;
  deal_count: number;
}

export interface Contact {
  id: number;
  first_name: string;
  last_name: string;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: ContactStatus;
  created_at: string;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: StageKey;
  value: number; // US cents
  probability: number;
  close_date: string | null;
  position: number;
  created_at: string;
}

export interface Activity {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  created_at: string;
  subject_kind: "contact" | "deal";
  subject_id: number;
  subject_name: string | null;
  organization_id: number | null;
  organization_name: string | null;
}

export interface DeleteImpact {
  kind: "organization" | "contact" | "deal";
  name: string;
  contacts: number;
  deals: number;
  activities: number;
}

export interface Dashboard {
  today: string;
  open_deals: number;
  open_value: number;
  expected_revenue: number;
  late_deals: number;
  won_this_month: number;
  deals_won_this_month: number;
  months: { month: string; label: string; revenue: number; deals_won: number }[];
  funnel: { stage: StageKey; label: string; count: number; value: number }[];
  overdue: Activity[];
  upcoming: Activity[];
  recent_activity: Activity[];
}
