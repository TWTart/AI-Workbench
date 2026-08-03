export const availabilityStatuses = [
  "not_checked",
  "available_today",
  "unavailable_today",
  "booked",
  "completed",
] as const;

export type AvailabilityStatus = (typeof availabilityStatuses)[number];

export type Hospital = {
  id: string;
  name: string;
  city: string;
  address: string;
  websiteUrl: string | null;
  registrationUrl: string | null;
  notes: string;
};

export type Department = {
  id: string;
  hospitalId: string;
  name: string;
  notes: string;
};

export type Doctor = {
  id: string;
  hospitalId: string;
  departmentId: string;
  name: string;
  title: string;
  specialties: string;
  clinicSchedule: string;
  releaseTime: string | null;
  registrationUrl: string | null;
  notes: string;
};
