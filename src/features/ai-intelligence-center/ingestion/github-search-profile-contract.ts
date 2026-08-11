import "server-only";

export type GithubSearchProfileSort =
  | "stars"
  | "forks"
  | "help-wanted-issues"
  | "updated";

export type GithubSearchProfileOrder = "asc" | "desc";

export type GithubSearchProfileTimeWindow = Readonly<{
  qualifier: "pushed";
  lookbackDays: number;
}>;

export type GithubSearchProfileDefinition<ProfileId extends string = string> =
  Readonly<{
    id: ProfileId;
    query: string;
    starsThreshold: number;
    timeWindow: GithubSearchProfileTimeWindow;
    sort: GithubSearchProfileSort;
    order: GithubSearchProfileOrder;
    perPage: number;
    pageLimit: number;
    resultLimit: number;
    includeArchived: false;
    includeForks: false;
  }>;

export type GithubSearchProfileRegistryDefinition<
  Version extends string = string,
  ProfileId extends string = string,
> = Readonly<{
  version: Version;
  profiles: readonly GithubSearchProfileDefinition<ProfileId>[];
}>;

export type ResolvedGithubSearchProfile<ProfileId extends string = string> =
  Readonly<{
    id: ProfileId;
    query: string;
    sort: GithubSearchProfileSort;
    order: GithubSearchProfileOrder;
    perPage: number;
    pageLimit: number;
    resultLimit: number;
  }>;

export type GithubSearchProfileAcquisitionSelection<
  RegistryVersion extends string = string,
  ProfileId extends string = string,
> = Readonly<{
  registryVersion: RegistryVersion;
  scheduledFor: string;
  profiles: readonly ResolvedGithubSearchProfile<ProfileId>[];
}>;
