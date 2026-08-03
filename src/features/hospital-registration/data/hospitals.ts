import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, HospitalRow } from "@/lib/supabase/database.types";

export type HospitalInput = {
  name: string;
  city: string;
  address: string;
  website_url: string | null;
  registration_url: string | null;
  notes: string;
};

export async function listHospitals(client: SupabaseClient<Database>): Promise<HospitalRow[]> {
  const { data, error } = await client
    .from("hospitals")
    .select("id,owner_id,name,city,address,website_url,registration_url,notes,created_at,updated_at")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return data;
}

export async function getHospital(client: SupabaseClient<Database>, hospitalId: string): Promise<HospitalRow> {
  const { data, error } = await client
    .from("hospitals")
    .select("id,owner_id,name,city,address,website_url,registration_url,notes,created_at,updated_at")
    .eq("id", hospitalId)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function createHospital(client: SupabaseClient<Database>, input: HospitalInput): Promise<HospitalRow> {
  const { data, error } = await client.from("hospitals").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateHospital(client: SupabaseClient<Database>, id: string, input: HospitalInput): Promise<HospitalRow> {
  const { data, error } = await client.from("hospitals").update(input).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function getHospitalDependencyCounts(client: SupabaseClient<Database>, hospitalId: string) {
  const [departmentsResult, doctorsResult] = await Promise.all([
    client.from("departments").select("id", { count: "exact", head: true }).eq("hospital_id", hospitalId),
    client.from("doctors").select("id", { count: "exact", head: true }).eq("hospital_id", hospitalId),
  ]);
  if (departmentsResult.error) throw new Error(departmentsResult.error.message);
  if (doctorsResult.error) throw new Error(doctorsResult.error.message);
  return { departments: departmentsResult.count ?? 0, doctors: doctorsResult.count ?? 0 };
}

export async function deleteHospital(client: SupabaseClient<Database>, hospitalId: string) {
  const { error } = await client.from("hospitals").delete().eq("id", hospitalId);
  if (error) throw new Error(error.message);
}
