export type NormalizedGithubRepository = {
  githubRepositoryId: number;
  ownerLogin: string;
  repositoryName: string;
  fullName: string;
  htmlUrl: string;
  description: string | null;
  language: string | null;
  githubTopics: string[];
  licenseSpdx: string | null;
  isArchived: boolean;
  isFork: boolean;
  githubCreatedAt: string;
  githubUpdatedAt: string;
  githubPushedAt: string | null;
};

export type NormalizedGithubRepositoryMetrics = {
  githubRepositoryId: number;
  stars: number;
  forks: number;
  openIssues: number;
  observedAt: string;
};

export type NormalizedGithubRepositorySnapshot = {
  repository: NormalizedGithubRepository;
  metrics: NormalizedGithubRepositoryMetrics;
};

export type NormalizedGithubRepositorySearchPage = {
  totalCount: number;
  incompleteResults: boolean;
  repositories: NormalizedGithubRepositorySnapshot[];
};
