import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, DepartmentRow } from "@/lib/supabase/database.types";

export type DepartmentInput = {
  hospital_id: string;
  name: string;
  notes: string;
};

export async function listDepartments(client: SupabaseClient<Database>, hospitalId: string): Promise<DepartmentRow[]> {
  const { data, error } = await client
    .from("departments")
    .select("id,owner_id,hospital_id,name,notes,created_at,updated_at")
    .eq("hospital_id", hospitalId)
    .order("name", { ascending: true });
  if (error) throw new Error(error.message);
  return data;
}

export async function createDepartment(client: SupabaseClient<Database>, input: DepartmentInput): Promise<DepartmentRow> {
  const { data, error } = await client.from("departments").insert(input).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateDepartment(client: SupabaseClient<Database>, id: string, input: DepartmentInput): Promise<DepartmentRow> {
  const { data, error } = await client.from("departments").update(input).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function getDepartmentDoctorCount(client: SupabaseClient<Database>, departmentId: string) {
  const { count, error } = await client.from("doctors").select("id", { count: "exact", head: true }).eq("department_id", departmentId);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function deleteDepartment(client: SupabaseClient<Database>, departmentId: string) {
  const { error } = await client.from("departments").delete().eq("id", departmentId);
  if (error) throw new Error(error.message);
}
