// Typed fetch client. The UI only displays what these endpoints return.
import type { DietitianSection, DnaReport, FormRecord, Handout, InsoleResponse, IntakeForm, Profile, ProteinGap, RosterEntry, RuleResult, Decision } from "./types";

const BASE = import.meta.env.VITE_API_URL ?? "/api";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const body = await res.json();
      msg = typeof body.detail === "string" ? body.detail
        : Array.isArray(body.detail) ? body.detail.map((d: { msg: string }) => d.msg).join("; ") : msg;
    } catch { /* not JSON */ }
    throw new ApiError(res.status, msg);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const enc = encodeURIComponent;

export const api = {
  getRoster: () => request<RosterEntry[]>("/roster"),
  getProfile: (pid: string) => request<Profile>(`/patients/${enc(pid)}/profile`),
  getProtein: (pid: string) => request<ProteinGap>(`/patients/${enc(pid)}/protein`),
  getHandout: (pid: string) => request<Handout>(`/patients/${enc(pid)}/handout`),
  getForm: (pid: string) => request<FormRecord>(`/patients/${enc(pid)}/form`),
  saveForm: (pid: string, form: IntakeForm) =>
    request<FormRecord>(`/patients/${enc(pid)}/form`, { method: "PUT", body: JSON.stringify({ form }) }),
  saveDietitian: (pid: string, dietitian: DietitianSection) =>
    request<FormRecord>(`/patients/${enc(pid)}/form`, { method: "PUT", body: JSON.stringify({ dietitian }) }),
  getInsole: (pid: string) => request<InsoleResponse>(`/patients/${enc(pid)}/insole`),
  getFlags: (pid: string) => request<RuleResult[]>(`/patients/${enc(pid)}/flags`),
  decide: (flagId: string, body: { action: "accept" | "dismiss"; note: string; dietitian_name: string }) =>
    request<Decision>(`/flags/${enc(flagId)}/decision`, { method: "POST", body: JSON.stringify(body) }),
  getDna: (pid: string) => request<DnaReport>(`/patients/${enc(pid)}/dna-report`),
  setDnaConsent: (pid: string, consent: boolean | null) =>
    request<DnaReport>(`/patients/${enc(pid)}/dna-report`, {
      method: "PATCH", body: JSON.stringify({ consent_to_share: consent }),
    }),
  deleteDna: (pid: string) => request<void>(`/patients/${enc(pid)}/dna-report`, { method: "DELETE" }),
};
