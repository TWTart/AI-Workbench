import type { SupabaseClient } from "@supabase/supabase-js";

import type { AvailabilityStatus, Database, DepartmentRow, DoctorRow, HospitalRow } from "@/lib/supabase/database.types";

export type DoctorDirectoryItem = DoctorRow & {
  hospital_name: string;
  department_name: string;
  current_status: AvailabilityStatus;
  is_watched: boolean;
};

export type DoctorDirectory = {
  doctors: DoctorDirectoryItem[];
  hospitals: HospitalRow[];
  departments: DepartmentRow[];
};

export type DoctorInput = {
  name: string;
  hospital_id: string;
  department_id: string;
  title: string;
  specialties: string;
  clinic_schedule: string;
  release_time: string | null;
  registration_url: string | null;
  notes: string;
};

export async function listDoctorDirectory(client: SupabaseClient<Database>): Promise<DoctorDirectory> {
  const [doctorsResult, hospitalsResult, departmentsResult, statusesResult, watchlistResult] = await Promise.all([
    client.from("doctors").select("id,owner_id,hospital_id,department_id,name,title,specialties,clinic_schedule,release_time,registration_url,notes,created_at,updated_at").order("created_at", { ascending: false }),
    client.from("hospitals").select("id,owner_id,name,city,address,website_url,registration_url,notes,created_at,updated_at").order("name"),
    client.from("departments").select("id,owner_id,hospital_id,name,notes,created_at,updated_at").order("name"),
    client.from("doctor_statuses").select("doctor_id,status,status_date").order("status_date", { ascending: false }),
    client.from("watchlist").select("doctor_id"),
  ]);

  for (const result of [doctorsResult, hospitalsResult, departmentsResult, statusesResult, watchlistResult]) {
    if (result.error) throw new Error(result.error.message);
  }

  const hospitals = hospitalsResult.data ?? [];
  const departments = departmentsResult.data ?? [];
  const hospitalNames = new Map(hospitals.map((hospital) => [hospital.id, hospital.name]));
  const departmentNames = new Map(departments.map((department) => [department.id, department.name]));
  const watchedDoctorIds = new Set((watchlistResult.data ?? []).map((entry) => entry.doctor_id));
  const latestStatuses = new Map<string, AvailabilityStatus>();
  for (const entry of statusesResult.data ?? []) {
    if (!latestStatuses.has(entry.doctor_id)) latestStatuses.set(entry.doctor_id, entry.status);
  }

  const doctors = (doctorsResult.data ?? [])
    .map((doctor) => ({
      ...doctor,
      hospital_name: hospitalNames.get(doctor.hospital_id) ?? "未知医院",
      department_name: departmentNames.get(doctor.department_id) ?? "未知科室",
      current_status: latestStatuses.get(doctor.id) ?? "not_checked",
      is_watched: watchedDoctorIds.has(doctor.id),
    }))
    .sort((a, b) => Number(b.is_watched) - Number(a.is_watched) || a.name.localeCompare(b.name, "zh-CN"));

  return { doctors, hospitals, departments };
}

export async function createDoctor(client: SupabaseClient<Database>, input: DoctorInput): Promise<DoctorRow> {
  const { data, error } = await client.from("doctors").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateDoctor(client: SupabaseClient<Database>, doctorId: string, input: DoctorInput): Promise<DoctorRow> {
  const { data, error } = await client.from("doctors").update(input).eq("id", doctorId).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function getDoctorAppointmentCount(client: SupabaseClient<Database>, doctorId: string) {
  const { count, error } = await client.from("appointments").select("id", { count: "exact", head: true }).eq("doctor_id", doctorId);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function deleteDoctor(client: SupabaseClient<Database>, doctorId: string) {
  const { error } = await client.from("doctors").delete().eq("id", doctorId);
  if (error) throw new Error(error.message);
}

export async function setDoctorWatched(client: SupabaseClient<Database>, doctorId: string, watched: boolean) {
  if (watched) {
    const { error } = await client.from("watchlist").insert({ doctor_id: doctorId });
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await client.from("watchlist").delete().eq("doctor_id", doctorId);
  if (error) throw new Error(error.message);
}

export async function setDoctorStatus(client: SupabaseClient<Database>, doctorId: string, status: AvailabilityStatus, statusDate: string) {
  const { error } = await client
    .from("doctor_statuses")
    .upsert({ doctor_id: doctorId, status, status_date: statusDate }, { onConflict: "doctor_id,status_date" });
  if (error) throw new Error(error.message);
}
