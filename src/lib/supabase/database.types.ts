export type AvailabilityStatus =
  | "not_checked"
  | "available_today"
  | "unavailable_today"
  | "booked"
  | "completed";

export type AppointmentStatus = "scheduled" | "completed" | "cancelled";

type TimestampColumns = {
  created_at: string;
  updated_at: string;
};

type OwnedColumns = {
  id: string;
  owner_id: string;
};

export type HospitalRow = OwnedColumns &
  TimestampColumns & {
    name: string;
    city: string;
    address: string;
    website_url: string | null;
    registration_url: string | null;
    notes: string;
  };

export type DepartmentRow = OwnedColumns &
  TimestampColumns & {
    hospital_id: string;
    name: string;
    notes: string;
  };

export type DoctorRow = OwnedColumns &
  TimestampColumns & {
    hospital_id: string;
    department_id: string;
    name: string;
    title: string;
    specialties: string;
    clinic_schedule: string;
    release_time: string | null;
    registration_url: string | null;
    notes: string;
  };

export type DoctorStatusRow = OwnedColumns &
  TimestampColumns & {
    doctor_id: string;
    status_date: string;
    status: AvailabilityStatus;
    note: string;
  };

export type AppointmentRow = OwnedColumns &
  TimestampColumns & {
    doctor_id: string;
    appointment_date: string | null;
    status: AppointmentStatus;
    reference_code: string;
    notes: string;
  };

export type WatchlistRow = OwnedColumns & {
  doctor_id: string;
  created_at: string;
};

export type AiDiscoverySnapshotRow = {
  id: string;
  snapshot_date: string;
  repository_id: number;
  name: string;
  url: string;
  stars: number;
  forks: number;
  language: string | null;
  description: string | null;
  pushed_at: string;
  score: number;
  rank: number;
  created_at: string;
};

type TableDefinition<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type HospitalInsert = Pick<HospitalRow, "name"> & Partial<Omit<HospitalRow, "name">>;
type DepartmentInsert = Pick<DepartmentRow, "hospital_id" | "name"> &
  Partial<Omit<DepartmentRow, "hospital_id" | "name">>;
type DoctorInsert = Pick<DoctorRow, "hospital_id" | "department_id" | "name"> &
  Partial<Omit<DoctorRow, "hospital_id" | "department_id" | "name">>;
type DoctorStatusInsert = Pick<DoctorStatusRow, "doctor_id"> &
  Partial<Omit<DoctorStatusRow, "doctor_id">>;
type AppointmentInsert = Pick<AppointmentRow, "doctor_id"> &
  Partial<Omit<AppointmentRow, "doctor_id">>;
type WatchlistInsert = Pick<WatchlistRow, "doctor_id"> &
  Partial<Omit<WatchlistRow, "doctor_id">>;
type AiDiscoverySnapshotInsert = Omit<AiDiscoverySnapshotRow, "id" | "created_at"> &
  Partial<Pick<AiDiscoverySnapshotRow, "id" | "created_at">>;

export type Database = {
  public: {
    Tables: {
      hospitals: TableDefinition<
        HospitalRow,
        HospitalInsert,
        Partial<Omit<HospitalRow, "id" | "owner_id" | "created_at">>
      >;
      departments: TableDefinition<
        DepartmentRow,
        DepartmentInsert,
        Partial<Omit<DepartmentRow, "id" | "owner_id" | "created_at">>
      >;
      doctors: TableDefinition<
        DoctorRow,
        DoctorInsert,
        Partial<Omit<DoctorRow, "id" | "owner_id" | "created_at">>
      >;
      doctor_statuses: TableDefinition<
        DoctorStatusRow,
        DoctorStatusInsert,
        Partial<Omit<DoctorStatusRow, "id" | "owner_id" | "created_at">>
      >;
      appointments: TableDefinition<
        AppointmentRow,
        AppointmentInsert,
        Partial<Omit<AppointmentRow, "id" | "owner_id" | "created_at">>
      >;
      watchlist: TableDefinition<
        WatchlistRow,
        WatchlistInsert,
        Partial<Omit<WatchlistRow, "id" | "owner_id" | "created_at">>
      >;
      ai_discovery_snapshots: TableDefinition<
        AiDiscoverySnapshotRow,
        AiDiscoverySnapshotInsert,
        Partial<Omit<AiDiscoverySnapshotRow, "id" | "created_at">>
      >;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      availability_status: AvailabilityStatus;
      appointment_status: AppointmentStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
