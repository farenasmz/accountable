import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { del, get, patch, post, put } from "./client";
import type { Activity, Contact, Dashboard, Deal, DeleteImpact, Organization, StageKey } from "./types";
import { stageInfo } from "../lib/stages";

export type Kind = "organizations" | "contacts" | "deals";

export const useOrganizations = () =>
  useQuery({ queryKey: ["organizations"], queryFn: () => get<Organization[]>("/organizations") });
export const useContacts = () => useQuery({ queryKey: ["contacts"], queryFn: () => get<Contact[]>("/contacts") });
export const useDeals = () => useQuery({ queryKey: ["deals"], queryFn: () => get<Deal[]>("/deals") });
export const useDashboard = () => useQuery({ queryKey: ["dashboard"], queryFn: () => get<Dashboard>("/dashboard") });

export const useRecord = <T>(kind: Kind, id: number) =>
  useQuery({ queryKey: [kind, id], queryFn: () => get<T>(`/${kind}/${id}`) });

export const useTimeline = (kind: Kind, id: number) =>
  useQuery({ queryKey: ["timeline", kind, id], queryFn: () => get<Activity[]>(`/${kind}/${id}/timeline`) });

export const fetchDeleteImpact = (kind: Kind, id: number) => get<DeleteImpact>(`/${kind}/${id}/delete-impact`);

/** Every change can affect lists, record pages, timelines and the dashboard, so refresh them all. */
function useRefreshAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function useSaveRecord<T>(kind: Kind) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: unknown }) =>
      id ? put<T>(`/${kind}/${id}`, values) : post<T>(`/${kind}`, values),
    onSuccess: refresh,
  });
}

export function useDeleteRecord(kind: Kind) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => del(`/${kind}/${id}`),
    // Refresh everything except what belongs to the deleted record, which would only come back as 404s.
    onSuccess: (_data, id) =>
      qc.invalidateQueries({
        predicate: ({ queryKey: k }) =>
          !(
            (k[0] === kind && k[1] === id) ||
            ((k[0] === "timeline" || k[0] === "delete-impact") && k[1] === kind && k[2] === id)
          ),
      }),
  });
}

export function useSaveActivity() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: unknown }) =>
      id ? put<Activity>(`/activities/${id}`, values) : post<Activity>("/activities", values),
    onSuccess: refresh,
  });
}

export function useDeleteActivity() {
  const refresh = useRefreshAll();
  return useMutation({ mutationFn: (id: number) => del(`/activities/${id}`), onSuccess: refresh });
}

export function useMarkDone() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) => patch<Activity>(`/activities/${id}`, { done }),
    onSuccess: refresh,
  });
}

/** Applies a card move to a list of deals the way the server will, so the board updates at once. */
export function applyMove(deals: Deal[], id: number, stage: StageKey, position: number): Deal[] {
  const moved = deals.find((d) => d.id === id);
  if (!moved) return deals;
  const columnOf = (s: StageKey, without?: number) =>
    deals.filter((d) => d.stage === s && d.id !== without).sort((a, b) => a.position - b.position);
  const dest = columnOf(stage, id);
  dest.splice(Math.min(position, dest.length), 0, moved);
  const updated = new Map<number, Deal>();
  dest.forEach((d, i) =>
    updated.set(d.id, {
      ...d,
      stage,
      position: i,
      probability: d.id === id && moved.stage !== stage ? stageInfo(stage).probability : d.probability,
    }),
  );
  if (moved.stage !== stage) columnOf(moved.stage, id).forEach((d, i) => updated.set(d.id, { ...d, position: i }));
  return deals.map((d) => updated.get(d.id) ?? d);
}

/** Returns a function that moves a card. The board updates at once and rolls back if the server refuses. */
export function useMoveDeal() {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ id, stage, position }: { id: number; stage: StageKey; position: number }) =>
      post<Deal>(`/deals/${id}/move`, { stage, position }),
    onSettled: () => qc.invalidateQueries(),
  });
  return (vars: { id: number; stage: StageKey; position: number }, onError?: (e: Error) => void) => {
    void qc.cancelQueries({ queryKey: ["deals"] });
    const previous = qc.getQueryData<Deal[]>(["deals"]);
    if (previous) qc.setQueryData<Deal[]>(["deals"], applyMove(previous, vars.id, vars.stage, vars.position));
    mutation.mutate(vars, {
      onError: (e) => {
        if (previous) qc.setQueryData(["deals"], previous);
        onError?.(e);
      },
    });
  };
}
