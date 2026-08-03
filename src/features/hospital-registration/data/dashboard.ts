import type { SupabaseClient } from "@supabase/supabase-js";

import { listDoctorDirectory, type DoctorDirectoryItem } from "@/features/hospital-registration/data/doctors";
import type { Database } from "@/lib/supabase/database.types";

export type HospitalDashboardData = {
  hospitalCount: number;
  departmentCount: number;
  doctorCount: number;
  watchedDoctorCount: number;
  todayAttention: DoctorDirectoryItem[];
};

export async function getHospitalDashboard(client: SupabaseClient<Database>): Promise<HospitalDashboardData> {
  const directory = await listDoctorDirectory(client);
  const todayAttention = directory.doctors
    .filter((doctor) => doctor.is_watched && doctor.current_status !== "completed")
    .sort((a, b) => {
      if (!a.release_time && !b.release_time) return a.name.localeCompare(b.name, "zh-CN");
      if (!a.release_time) return 1;
      if (!b.release_time) return -1;
      return a.release_time.localeCompare(b.release_time);
    });

  return {
    hospitalCount: directory.hospitals.length,
    departmentCount: directory.departments.length,
    doctorCount: directory.doctors.length,
    watchedDoctorCount: directory.doctors.filter((doctor) => doctor.is_watched).length,
    todayAttention,
  };
}
