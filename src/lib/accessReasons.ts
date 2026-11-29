/** One-tap reasons for asking to join a patient's care team. Shown as chips; stored as the label. */
export const ACCESS_REASONS = [
  { id: "assigned", label: "Assigned to this patient" },
  { id: "covering", label: "Covering for a colleague" },
  { id: "consult", label: "Consult" },
  { id: "records", label: "Handling their records" },
  { id: "other", label: "Other" },
] as const;

export type AccessReasonId = (typeof ACCESS_REASONS)[number]["id"];

export const accessReasonLabel = (id: string) => ACCESS_REASONS.find((r) => r.id === id)?.label ?? id;
