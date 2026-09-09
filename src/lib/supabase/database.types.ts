export type AvailabilityStatus =
  | "not_checked"
  | "available_today"
  | "unavailable_today"
  | "booked"
  | "completed";

export type AppointmentStatus = "scheduled" | "completed" | "cancelled";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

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

export type GithubAiRepositoryRow = {
  id: string;
  owner_id: string;
  github_repository_id: number;
  owner_login: string;
  repository_name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  github_topics: string[];
  license_spdx: string | null;
  is_archived: boolean;
  is_fork: boolean;
  github_created_at: string;
  github_updated_at: string;
  github_pushed_at: string | null;
  first_seen_at: string;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
};

export type GithubAiRepositoryMetricRow = {
  id: string;
  owner_id: string;
  repository_id: string;
  observation_date: string;
  stars: number;
  forks: number;
  open_issues: number;
  observed_at: string;
};

export type GithubAiRepositoryCategoryRow = {
  id: string;
  owner_id: string;
  repository_id: string;
  category: string;
  is_primary: boolean;
  confidence: number;
  matched_signals: Json;
  taxonomy_version: string;
  classified_at: string;
};

export type GithubAiRankingRow = {
  id: string;
  owner_id: string;
  ranking_date: string;
  category: string;
  repository_id: string;
  rank: number;
  score: number;
  score_breakdown: Json;
  algorithm_version: string;
  created_at: string;
};

export type GithubAiIngestionRunRow = {
  id: string;
  owner_id: string;
  scheduled_for: string;
  status: string;
  started_at: string;
  finished_at: string | null;
  requests_count: number;
  candidates_count: number;
  unique_repositories_count: number;
  updated_repositories_count: number;
  ranked_repositories_count: number;
  rate_limit_remaining: number | null;
  rate_limit_reset_at: string | null;
  failure_code: string | null;
  failure_summary: string | null;
  created_at: string;
};

export type GithubAiDailyPipelineClaimRow = {
  id: string;
  owner_id: string;
  scheduled_for: string;
  triggered_at: string;
  status: string;
  fencing_generation: number;
  attempt_count: number;
  started_at: string;
  recovery_required_at: string | null;
  finished_at: string | null;
  failure_code: string | null;
  failure_summary: string | null;
  created_at: string;
  updated_at: string;
};

export type GithubAiIngestionSourceArtifactRow = {
  id: string;
  owner_id: string;
  execution_claim_id: string;
  artifact_version: string;
  source_identifier: string;
  source_version: string;
  registry_version: string;
  collected_at: string;
  coverage_status: string;
  candidate_count: number;
  payload_digest: string;
  acquisition_metadata: Json;
  artifact_payload: Json;
  created_at: string;
};

export type GithubAiRankingSnapshotRow = {
  id: string;
  owner_id: string;
  source_ingestion_run_id: string;
  snapshot_version: string;
  semantic_contract_version: string;
  search_profile_registry_version: string;
  classifier_version: string;
  taxonomy_version: string;
  algorithm_version: string;
  ranking_version: string;
  weight_version: string;
  score_breakdown_version: string;
  input_digest: string;
  snapshot_digest: string;
  analysis_at: string;
  analysis_date: string;
  coverage_status: string;
  publication_status: string;
  candidate_count: number;
  snapshot_payload: Json;
  created_at: string;
};

export type GithubAiAnalysisManifestRow = {
  id: string;
  owner_id: string;
  source_ingestion_run_id: string;
  snapshot_id: string | null;
  mode: string;
  lifecycle_status: string;
  manifest_version: string;
  semantic_contract_version: string;
  search_profile_registry_version: string;
  snapshot_version: string;
  classifier_version: string;
  taxonomy_version: string;
  algorithm_version: string;
  ranking_version: string;
  weight_version: string;
  score_breakdown_version: string;
  input_digest: string | null;
  snapshot_digest: string | null;
  analysis_at: string;
  analysis_date: string;
  coverage_status: string | null;
  publication_status: string | null;
  manifest_payload: Json | null;
  started_at: string;
  finished_at: string | null;
  published_at: string | null;
  failure_code: string | null;
  failure_summary: string | null;
  created_at: string;
};

type Relationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type TableDefinition<
  Row,
  Insert,
  Update,
  Relationships extends Relationship[] = [],
> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Relationships;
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

type GithubAiRepositoryInsert = Pick<
  GithubAiRepositoryRow,
  | "github_repository_id"
  | "owner_login"
  | "repository_name"
  | "full_name"
  | "html_url"
  | "github_created_at"
  | "github_updated_at"
> &
  Partial<
    Omit<
      GithubAiRepositoryRow,
      | "github_repository_id"
      | "owner_login"
      | "repository_name"
      | "full_name"
      | "html_url"
      | "github_created_at"
      | "github_updated_at"
    >
  >;

type GithubAiRepositoryMetricInsert = Pick<
  GithubAiRepositoryMetricRow,
  "repository_id" | "stars" | "forks" | "open_issues"
> &
  Partial<
    Omit<
      GithubAiRepositoryMetricRow,
      "repository_id" | "stars" | "forks" | "open_issues"
    >
  >;

type GithubAiRepositoryCategoryInsert = Pick<
  GithubAiRepositoryCategoryRow,
  "repository_id" | "category" | "confidence" | "taxonomy_version"
> &
  Partial<
    Omit<
      GithubAiRepositoryCategoryRow,
      "repository_id" | "category" | "confidence" | "taxonomy_version"
    >
  >;

type GithubAiRankingInsert = Pick<
  GithubAiRankingRow,
  | "ranking_date"
  | "category"
  | "repository_id"
  | "rank"
  | "score"
  | "algorithm_version"
> &
  Partial<
    Omit<
      GithubAiRankingRow,
      | "ranking_date"
      | "category"
      | "repository_id"
      | "rank"
      | "score"
      | "algorithm_version"
    >
  >;

type GithubAiIngestionRunInsert = Pick<
  GithubAiIngestionRunRow,
  "scheduled_for" | "status" | "started_at"
> &
  Partial<
    Omit<GithubAiIngestionRunRow, "scheduled_for" | "status" | "started_at">
  >;

type GithubAiDailyPipelineClaimInsert = Pick<
  GithubAiDailyPipelineClaimRow,
  "scheduled_for" | "triggered_at" | "started_at"
> &
  Partial<
    Omit<
      GithubAiDailyPipelineClaimRow,
      "scheduled_for" | "triggered_at" | "started_at"
    >
  >;

type GithubAiIngestionSourceArtifactInsert = Pick<
  GithubAiIngestionSourceArtifactRow,
  | "execution_claim_id"
  | "artifact_version"
  | "source_identifier"
  | "source_version"
  | "registry_version"
  | "collected_at"
  | "coverage_status"
  | "candidate_count"
  | "payload_digest"
  | "acquisition_metadata"
  | "artifact_payload"
> &
  Partial<
    Omit<
      GithubAiIngestionSourceArtifactRow,
      | "execution_claim_id"
      | "artifact_version"
      | "source_identifier"
      | "source_version"
      | "registry_version"
      | "collected_at"
      | "coverage_status"
      | "candidate_count"
      | "payload_digest"
      | "acquisition_metadata"
      | "artifact_payload"
    >
  >;

type GithubAiRankingSnapshotInsert = Pick<
  GithubAiRankingSnapshotRow,
  | "source_ingestion_run_id"
  | "snapshot_version"
  | "semantic_contract_version"
  | "search_profile_registry_version"
  | "classifier_version"
  | "taxonomy_version"
  | "algorithm_version"
  | "ranking_version"
  | "weight_version"
  | "score_breakdown_version"
  | "input_digest"
  | "snapshot_digest"
  | "analysis_at"
  | "analysis_date"
  | "coverage_status"
  | "publication_status"
  | "candidate_count"
  | "snapshot_payload"
> &
  Partial<
    Omit<
      GithubAiRankingSnapshotRow,
      | "source_ingestion_run_id"
      | "snapshot_version"
      | "semantic_contract_version"
      | "search_profile_registry_version"
      | "classifier_version"
      | "taxonomy_version"
      | "algorithm_version"
      | "ranking_version"
      | "weight_version"
      | "score_breakdown_version"
      | "input_digest"
      | "snapshot_digest"
      | "analysis_at"
      | "analysis_date"
      | "coverage_status"
      | "publication_status"
      | "candidate_count"
      | "snapshot_payload"
    >
  >;

type GithubAiAnalysisManifestInsert = Pick<
  GithubAiAnalysisManifestRow,
  | "source_ingestion_run_id"
  | "mode"
  | "lifecycle_status"
  | "manifest_version"
  | "semantic_contract_version"
  | "search_profile_registry_version"
  | "snapshot_version"
  | "classifier_version"
  | "taxonomy_version"
  | "algorithm_version"
  | "ranking_version"
  | "weight_version"
  | "score_breakdown_version"
  | "analysis_at"
  | "analysis_date"
  | "started_at"
> &
  Partial<
    Omit<
      GithubAiAnalysisManifestRow,
      | "source_ingestion_run_id"
      | "mode"
      | "lifecycle_status"
      | "manifest_version"
      | "semantic_contract_version"
      | "search_profile_registry_version"
      | "snapshot_version"
      | "classifier_version"
      | "taxonomy_version"
      | "algorithm_version"
      | "ranking_version"
      | "weight_version"
      | "score_breakdown_version"
      | "analysis_at"
      | "analysis_date"
      | "started_at"
    >
  >;

type GithubAiRepositoryRelationships = [
  {
    foreignKeyName: "github_ai_repository_metrics_repository_owner_fk";
    columns: ["repository_id", "owner_id"];
    isOneToOne: false;
    referencedRelation: "github_ai_repositories";
    referencedColumns: ["id", "owner_id"];
  },
];

type GithubAiRepositoryCategoryRelationships = [
  {
    foreignKeyName: "github_ai_repository_categories_repository_owner_fk";
    columns: ["repository_id", "owner_id"];
    isOneToOne: false;
    referencedRelation: "github_ai_repositories";
    referencedColumns: ["id", "owner_id"];
  },
];

type GithubAiRankingRelationships = [
  {
    foreignKeyName: "github_ai_rankings_repository_owner_fk";
    columns: ["repository_id", "owner_id"];
    isOneToOne: false;
    referencedRelation: "github_ai_repositories";
    referencedColumns: ["id", "owner_id"];
  },
];

type GithubAiRankingSnapshotRelationships = [
  {
    foreignKeyName: "github_ai_ranking_snapshots_source_ingestion_run_owner_fk";
    columns: ["source_ingestion_run_id", "owner_id"];
    isOneToOne: false;
    referencedRelation: "github_ai_ingestion_runs";
    referencedColumns: ["id", "owner_id"];
  },
  {
    foreignKeyName: "github_ai_ranking_snapshots_source_ingestion_run_id_fkey";
    columns: ["source_ingestion_run_id"];
    isOneToOne: false;
    referencedRelation: "github_ai_ingestion_runs";
    referencedColumns: ["id"];
  },
];

type GithubAiIngestionSourceArtifactRelationships = [
  {
    foreignKeyName: "github_ai_ingestion_source_artifacts_execution_claim_owner_fk";
    columns: ["execution_claim_id", "owner_id"];
    isOneToOne: true;
    referencedRelation: "github_ai_daily_pipeline_claims";
    referencedColumns: ["id", "owner_id"];
  },
];

type GithubAiAnalysisManifestRelationships = [
  {
    foreignKeyName: "github_ai_analysis_manifests_snapshot_owner_fk";
    columns: ["snapshot_id", "owner_id"];
    isOneToOne: false;
    referencedRelation: "github_ai_ranking_snapshots";
    referencedColumns: ["id", "owner_id"];
  },
  {
    foreignKeyName: "github_ai_analysis_manifests_source_ingestion_run_owner_fk";
    columns: ["source_ingestion_run_id", "owner_id"];
    isOneToOne: false;
    referencedRelation: "github_ai_ingestion_runs";
    referencedColumns: ["id", "owner_id"];
  },
  {
    foreignKeyName: "github_ai_analysis_manifests_source_ingestion_run_id_fkey";
    columns: ["source_ingestion_run_id"];
    isOneToOne: false;
    referencedRelation: "github_ai_ingestion_runs";
    referencedColumns: ["id"];
  },
];

export type Database = {
  public: {
    Tables: {
      creator_observation_artifacts: {
        Row: { id: string; owner_id: string; revision: number; run_key: string; artifact: Json; created_at: string };
        Insert: { id: string; owner_id: string; revision: number; run_key: string; artifact: Json; created_at?: string };
        Update: never;
        Relationships: [];
      };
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
      github_ai_repositories: TableDefinition<
        GithubAiRepositoryRow,
        GithubAiRepositoryInsert,
        Partial<GithubAiRepositoryRow>
      >;
      github_ai_repository_metrics: TableDefinition<
        GithubAiRepositoryMetricRow,
        GithubAiRepositoryMetricInsert,
        Partial<GithubAiRepositoryMetricRow>,
        GithubAiRepositoryRelationships
      >;
      github_ai_repository_categories: TableDefinition<
        GithubAiRepositoryCategoryRow,
        GithubAiRepositoryCategoryInsert,
        Partial<GithubAiRepositoryCategoryRow>,
        GithubAiRepositoryCategoryRelationships
      >;
      github_ai_rankings: TableDefinition<
        GithubAiRankingRow,
        GithubAiRankingInsert,
        Partial<GithubAiRankingRow>,
        GithubAiRankingRelationships
      >;
      github_ai_ingestion_runs: TableDefinition<
        GithubAiIngestionRunRow,
        GithubAiIngestionRunInsert,
        Partial<GithubAiIngestionRunRow>
      >;
      github_ai_daily_pipeline_claims: TableDefinition<
        GithubAiDailyPipelineClaimRow,
        GithubAiDailyPipelineClaimInsert,
        Partial<GithubAiDailyPipelineClaimRow>
      >;
      github_ai_ingestion_source_artifacts: TableDefinition<
        GithubAiIngestionSourceArtifactRow,
        GithubAiIngestionSourceArtifactInsert,
        Partial<GithubAiIngestionSourceArtifactRow>,
        GithubAiIngestionSourceArtifactRelationships
      >;
      github_ai_ranking_snapshots: TableDefinition<
        GithubAiRankingSnapshotRow,
        GithubAiRankingSnapshotInsert,
        Partial<GithubAiRankingSnapshotRow>,
        GithubAiRankingSnapshotRelationships
      >;
      github_ai_analysis_manifests: TableDefinition<
        GithubAiAnalysisManifestRow,
        GithubAiAnalysisManifestInsert,
        Partial<GithubAiAnalysisManifestRow>,
        GithubAiAnalysisManifestRelationships
      >;
    };
    Views: Record<string, never>;
    Functions: {
      append_creator_observation: {
        Args: { p_owner: string; p_expected: number; p_artifact: Json };
        Returns: boolean;
      };
      replace_github_ai_repository_categories: {
        Args: {
          p_owner_id: string;
          p_repository_id: string;
          p_categories: Json;
        };
        Returns: number;
      };
      publish_github_ai_rankings: {
        Args: {
          p_owner_id: string;
          p_ranking_date: string;
          p_category: string;
          p_rankings: Json;
        };
        Returns: number;
      };
      finalize_github_ai_analysis_manifest: {
        Args: {
          p_owner_id: string;
          p_manifest_id: string;
          p_target_status: string;
          p_snapshot_payload: Json;
          p_manifest_payload: Json;
          p_finished_at: string;
          p_published_at?: string | null;
        };
        Returns: Json;
      };
      fail_github_ai_analysis_manifest: {
        Args: {
          p_owner_id: string;
          p_manifest_id: string;
          p_failure_code: string;
          p_failure_summary: string;
          p_finished_at: string;
        };
        Returns: Json;
      };
      recover_github_ai_analysis_manifest: {
        Args: {
          p_owner_id: string;
          p_manifest_id: string;
          p_failure_summary: string;
          p_finished_at: string;
        };
        Returns: Json;
      };
      get_latest_published_github_ai_snapshot: {
        Args: {
          p_owner_id: string;
          p_category?: string | null;
        };
        Returns: Json;
      };
      acquire_github_ai_daily_pipeline_claim: {
        Args: {
          p_owner_id: string;
          p_scheduled_for: string;
          p_triggered_at: string;
          p_started_at: string;
        };
        Returns: Json;
      };
      heartbeat_github_ai_daily_pipeline_claim: {
        Args: {
          p_owner_id: string;
          p_claim_id: string;
          p_expected_fencing_generation: number;
          p_observed_at: string;
        };
        Returns: Json;
      };
      complete_github_ai_daily_pipeline_claim: {
        Args: {
          p_owner_id: string;
          p_claim_id: string;
          p_expected_fencing_generation: number;
          p_outcome: string;
          p_finished_at: string;
          p_failure_code?: string | null;
          p_failure_summary?: string | null;
        };
        Returns: Json;
      };
      fail_github_ai_daily_pipeline_claim: {
        Args: {
          p_owner_id: string;
          p_claim_id: string;
          p_expected_fencing_generation: number;
          p_finished_at: string;
          p_failure_code: string;
          p_failure_summary: string;
        };
        Returns: Json;
      };
      mark_github_ai_daily_pipeline_claim_recovery_required: {
        Args: {
          p_owner_id: string;
          p_claim_id: string;
          p_expected_fencing_generation: number;
          p_recovery_required_at: string;
          p_failure_code: string;
          p_failure_summary: string;
        };
        Returns: Json;
      };
      recover_github_ai_daily_pipeline_claim_to_failed: {
        Args: {
          p_owner_id: string;
          p_claim_id: string;
          p_expected_fencing_generation: number;
          p_finished_at: string;
          p_failure_summary: string;
        };
        Returns: Json;
      };
      reclaim_github_ai_daily_pipeline_claim: {
        Args: {
          p_owner_id: string;
          p_claim_id: string;
          p_expected_fencing_generation: number;
          p_triggered_at: string;
          p_started_at: string;
        };
        Returns: Json;
      };
    };
    Enums: {
      availability_status: AvailabilityStatus;
      appointment_status: AppointmentStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
