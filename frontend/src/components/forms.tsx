import {
  useForm,
  useWatch,
  type Control,
  type FieldValues,
  type Path,
  type UseFormRegisterReturn,
  type UseFormSetError,
} from "react-hook-form";
import { ApiError } from "../api/client";
import { useContacts, useOrganizations, useSaveActivity, useSaveRecord } from "../api/hooks";
import type { Activity, Contact, Deal, Organization, StageKey } from "../api/types";
import { centsToInput, dollarsToCents, todayISO } from "../lib/format";
import { STAGES, stageInfo } from "../lib/stages";
import { Field } from "./Field";
import { SidePanel } from "./SidePanel";
import { useToast } from "./Toast";

function useSubmit<T extends FieldValues>(setError: UseFormSetError<T>, onClose: () => void, label: string) {
  const toast = useToast();
  return {
    onSuccess: () => {
      toast(label);
      onClose();
    },
    onError: (e: Error) => {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length) {
        for (const [field, message] of Object.entries(e.fieldErrors)) setError(field as Path<T>, { message });
      } else {
        toast(e.message, "error");
      }
    },
  };
}

const blank = (v: string | null | undefined) => v ?? "";
const REQUIRED = { required: "This is required" } as const;

function FormButtons({ saving, onClose, label }: { saving: boolean; onClose: () => void; label: string }) {
  return (
    <div className="form-actions">
      <button type="submit" className="btn" disabled={saving}>
        {label}
      </button>
      <button type="button" className="btn secondary" onClick={onClose}>
        Cancel
      </button>
    </div>
  );
}

/* Organization */

interface OrgValues {
  name: string;
  website: string;
  industry: string;
  notes: string;
}

export function OrganizationForm({ record, onClose }: { record?: Organization; onClose: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<OrgValues>({
    defaultValues: {
      name: blank(record?.name),
      website: blank(record?.website),
      industry: blank(record?.industry),
      notes: blank(record?.notes),
    },
  });
  const save = useSaveRecord<Organization>("organizations");
  const handlers = useSubmit(setError, onClose, record ? "Organization saved" : "Organization added");
  return (
    <SidePanel title={record ? "Edit organization" : "Add organization"} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit((values) => save.mutate({ id: record?.id, values }, handlers))}>
        <Field label="Name" htmlFor="org-name" error={errors.name?.message}>
          <input
            id="org-name"
            {...register("name", { ...REQUIRED, validate: (v) => !!v.trim() || "This is required" })}
            aria-invalid={!!errors.name}
          />
        </Field>
        <Field label="Website" htmlFor="org-website" optional>
          <input id="org-website" {...register("website")} placeholder="https://" />
        </Field>
        <Field label="Industry" htmlFor="org-industry" optional>
          <input id="org-industry" {...register("industry")} />
        </Field>
        <Field label="Notes" htmlFor="org-notes" optional>
          <textarea id="org-notes" {...register("notes")} />
        </Field>
        <FormButtons saving={save.isPending} onClose={onClose} label={record ? "Save changes" : "Add organization"} />
      </form>
    </SidePanel>
  );
}

/* Organization picker shared by contact and deal forms */

function OrgSelect({ id, register, error }: { id: string; register: UseFormRegisterReturn; error?: string }) {
  const orgs = useOrganizations();
  return (
    <Field label="Organization" htmlFor={id} error={error}>
      <select id={id} {...register} aria-invalid={!!error}>
        <option value="">Choose an organization</option>
        {orgs.data?.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

/* Contact */

interface ContactValues {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: string;
  status: string;
}

/** Selects only keep their value if their options exist when the form opens, so wait for the lists. */
function Loading({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <SidePanel title={title} onClose={onClose}>
      <div className="skeleton" aria-busy="true" />
      <div className="skeleton" />
    </SidePanel>
  );
}

export function ContactForm(props: { record?: Contact; presetOrg?: number; onClose: () => void }) {
  const orgs = useOrganizations();
  if (!orgs.data) return <Loading title={props.record ? "Edit contact" : "Add contact"} onClose={props.onClose} />;
  return <ContactFormReady {...props} />;
}

function contactDefaults(record: Contact | undefined, presetOrg: number | undefined): ContactValues {
  return {
    first_name: blank(record?.first_name),
    last_name: blank(record?.last_name),
    email: blank(record?.email),
    phone: blank(record?.phone),
    job_title: blank(record?.job_title),
    organization_id: String(record?.organization_id ?? presetOrg ?? ""),
    status: record?.status ?? "lead",
  };
}

function ContactFormReady({
  record,
  presetOrg,
  onClose,
}: {
  record?: Contact;
  presetOrg?: number;
  onClose: () => void;
}) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ContactValues>({ defaultValues: contactDefaults(record, presetOrg) });
  const save = useSaveRecord<Contact>("contacts");
  const handlers = useSubmit(setError, onClose, record ? "Contact saved" : "Contact added");
  const required = { ...REQUIRED, validate: (v: string) => !!v.trim() || "This is required" };
  return (
    <SidePanel title={record ? "Edit contact" : "Add contact"} onClose={onClose}>
      <form
        noValidate
        onSubmit={handleSubmit((v) =>
          save.mutate({ id: record?.id, values: { ...v, organization_id: Number(v.organization_id) } }, handlers),
        )}
      >
        <div className="field-row">
          <Field label="First name" htmlFor="c-first" error={errors.first_name?.message}>
            <input id="c-first" {...register("first_name", required)} aria-invalid={!!errors.first_name} />
          </Field>
          <Field label="Last name" htmlFor="c-last" error={errors.last_name?.message}>
            <input id="c-last" {...register("last_name", required)} aria-invalid={!!errors.last_name} />
          </Field>
        </div>
        <OrgSelect
          id="c-org"
          register={register("organization_id", REQUIRED)}
          error={errors.organization_id?.message && "Choose an organization"}
        />
        <Field label="Status" htmlFor="c-status">
          <select id="c-status" {...register("status")}>
            <option value="lead">Lead</option>
            <option value="qualified">Qualified</option>
            <option value="customer">Customer</option>
          </select>
        </Field>
        <Field label="Email" htmlFor="c-email" optional>
          <input id="c-email" type="email" {...register("email")} />
        </Field>
        <Field label="Phone" htmlFor="c-phone" optional>
          <input id="c-phone" {...register("phone")} />
        </Field>
        <Field label="Job title" htmlFor="c-title" optional>
          <input id="c-title" {...register("job_title")} />
        </Field>
        <FormButtons saving={save.isPending} onClose={onClose} label={record ? "Save changes" : "Add contact"} />
      </form>
    </SidePanel>
  );
}

/* Deal */

interface DealValues {
  name: string;
  organization_id: string;
  contact_id: string;
  stage: StageKey;
  value: string;
  probability: string;
  close_date: string;
}

type DealFormProps = {
  record?: Deal;
  presetStage?: StageKey;
  presetOrg?: number;
  presetContact?: number;
  onClose: () => void;
};

export function DealForm(props: DealFormProps) {
  const orgs = useOrganizations();
  const contacts = useContacts();
  if (!orgs.data || !contacts.data)
    return <Loading title={props.record ? "Edit deal" : "Add deal"} onClose={props.onClose} />;
  return <DealFormReady {...props} />;
}

function dealDefaults(
  record: Deal | undefined,
  presetStage: StageKey | undefined,
  presetOrg: number | undefined,
  presetContact: number | undefined,
): DealValues {
  const stage = record?.stage ?? presetStage ?? "new";
  return {
    name: blank(record?.name),
    organization_id: String(record?.organization_id ?? presetOrg ?? ""),
    contact_id: String(record?.contact_id ?? presetContact ?? ""),
    stage,
    value: record ? centsToInput(record.value) : "",
    probability: String(record?.probability ?? stageInfo(stage).probability),
    close_date: blank(record?.close_date),
  };
}

type DealPayload = {
  name: string;
  organization_id: number;
  contact_id: number | null;
  stage: StageKey;
  value: number;
  probability: number;
  close_date: string | null;
};

/** The deal as the API wants it, or the field that has to be fixed first. */
function toDealPayload(v: DealValues): { payload: DealPayload } | { field: "value" | "probability"; message: string } {
  const value = dollarsToCents(v.value);
  if (value === null) return { field: "value", message: "Enter an amount in dollars, like 12500" };
  const probability = Number(v.probability);
  if (!Number.isInteger(probability) || probability < 0 || probability > 100)
    return { field: "probability", message: "Enter a number from 0 to 100" };
  return {
    payload: {
      name: v.name,
      organization_id: Number(v.organization_id),
      contact_id: v.contact_id ? Number(v.contact_id) : null,
      stage: v.stage,
      value,
      probability,
      close_date: v.close_date || null,
    },
  };
}

/** The main contact can only be someone at the deal's organization, so the list follows that field. */
function MainContactSelect({
  control,
  register,
  error,
}: {
  control: Control<DealValues>;
  register: UseFormRegisterReturn;
  error?: string;
}) {
  const orgId = useWatch({ control, name: "organization_id" });
  const contacts = useContacts();
  const options = contacts.data?.filter((c) => String(c.organization_id) === orgId) ?? [];
  return (
    <Field label="Main contact" htmlFor="d-contact" optional error={error}>
      <select id="d-contact" {...register} disabled={!orgId}>
        <option value="">{orgId ? "No main contact" : "Choose an organization first"}</option>
        {options.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

function DealFormReady({ record, presetStage, presetOrg, presetContact, onClose }: DealFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors },
  } = useForm<DealValues>({ defaultValues: dealDefaults(record, presetStage, presetOrg, presetContact) });
  const save = useSaveRecord<Deal>("deals");
  const handlers = useSubmit(setError, onClose, record ? "Deal saved" : "Deal added");

  const submit = (v: DealValues) => {
    const parsed = toDealPayload(v);
    if ("field" in parsed) return setError(parsed.field, { message: parsed.message });
    save.mutate({ id: record?.id, values: parsed.payload }, handlers);
  };

  return (
    <SidePanel title={record ? "Edit deal" : "Add deal"} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit(submit)}>
        <Field label="Deal name" htmlFor="d-name" error={errors.name?.message}>
          <input
            id="d-name"
            {...register("name", { ...REQUIRED, validate: (v) => !!v.trim() || "This is required" })}
            aria-invalid={!!errors.name}
          />
        </Field>
        <OrgSelect
          id="d-org"
          error={errors.organization_id?.message && "Choose an organization"}
          register={register("organization_id", { ...REQUIRED, onChange: () => setValue("contact_id", "") })}
        />
        <MainContactSelect control={control} register={register("contact_id")} error={errors.contact_id?.message} />
        <div className="field-row">
          <Field label="Stage" htmlFor="d-stage">
            <select
              id="d-stage"
              {...register("stage", {
                onChange: (e) => setValue("probability", String(stageInfo(e.target.value as StageKey).probability)),
              })}
            >
              {STAGES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Probability (%)" htmlFor="d-prob" error={errors.probability?.message}>
            <input
              id="d-prob"
              type="number"
              min={0}
              max={100}
              {...register("probability", REQUIRED)}
              aria-invalid={!!errors.probability}
            />
          </Field>
        </div>
        <div className="field-row">
          <Field label="Value (US$)" htmlFor="d-value" error={errors.value?.message}>
            <input
              id="d-value"
              inputMode="decimal"
              placeholder="12500"
              {...register("value", REQUIRED)}
              aria-invalid={!!errors.value}
            />
          </Field>
          <Field label="Expected close date" htmlFor="d-close" optional>
            <input id="d-close" type="date" {...register("close_date")} />
          </Field>
        </div>
        <FormButtons saving={save.isPending} onClose={onClose} label={record ? "Save changes" : "Add deal"} />
      </form>
    </SidePanel>
  );
}

/* Activity */

interface ActivityValues {
  type: string;
  description: string;
  occurred_at: string;
  follow_up_date: string;
  done: boolean;
}

function activityDefaults(record: Activity | undefined): ActivityValues {
  return {
    type: record?.type ?? "note",
    description: blank(record?.description),
    occurred_at: record?.occurred_at ?? todayISO(),
    follow_up_date: blank(record?.follow_up_date),
    done: record?.done ?? false,
  };
}

/** A new activity also says which contact or deal it belongs to; an edited one keeps its own. */
function activityPayload(
  v: ActivityValues,
  record: Activity | undefined,
  subject: { contactId?: number; dealId?: number },
) {
  const base = {
    type: v.type,
    description: v.description,
    occurred_at: v.occurred_at,
    follow_up_date: v.follow_up_date || null,
    done: !!v.follow_up_date && v.done,
  };
  return record ? base : { ...base, contact_id: subject.contactId ?? null, deal_id: subject.dealId ?? null };
}

export function ActivityForm({
  record,
  contactId,
  dealId,
  onClose,
}: {
  record?: Activity;
  contactId?: number;
  dealId?: number;
  onClose: () => void;
}) {
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<ActivityValues>({ defaultValues: activityDefaults(record) });
  const save = useSaveActivity();
  const handlers = useSubmit(setError, onClose, record ? "Activity saved" : "Activity logged");
  const hasFollowUp = !!useWatch({ control, name: "follow_up_date" });
  return (
    <SidePanel title={record ? "Edit activity" : "Log activity"} onClose={onClose}>
      <form
        noValidate
        onSubmit={handleSubmit((v) =>
          save.mutate({ id: record?.id, values: activityPayload(v, record, { contactId, dealId }) }, handlers),
        )}
      >
        <div className="field-row">
          <Field label="Type" htmlFor="a-type">
            <select id="a-type" {...register("type")}>
              <option value="note">Note</option>
              <option value="call">Call</option>
              <option value="email">Email</option>
            </select>
          </Field>
          <Field label="Date" htmlFor="a-date" error={errors.occurred_at?.message}>
            <input id="a-date" type="date" {...register("occurred_at", REQUIRED)} aria-invalid={!!errors.occurred_at} />
          </Field>
        </div>
        <Field label="What happened" htmlFor="a-desc" error={errors.description?.message}>
          <textarea
            id="a-desc"
            {...register("description", { ...REQUIRED, validate: (v) => !!v.trim() || "This is required" })}
            aria-invalid={!!errors.description}
          />
        </Field>
        <Field label="Follow-up date" htmlFor="a-follow" optional>
          <input id="a-follow" type="date" {...register("follow_up_date")} />
        </Field>
        {record && hasFollowUp && (
          <div className="field check">
            <input id="a-done" type="checkbox" {...register("done")} />
            <label htmlFor="a-done">Follow-up done</label>
          </div>
        )}
        <FormButtons saving={save.isPending} onClose={onClose} label={record ? "Save changes" : "Log activity"} />
      </form>
    </SidePanel>
  );
}
