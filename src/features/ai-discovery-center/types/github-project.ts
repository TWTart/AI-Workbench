export const AI_DISCOVERY_KEYWORDS = [
  "AI",
  "LLM",
  "Agent",
  "MCP",
  "RAG",
  "Stable Diffusion",
  "ComfyUI",
  "Model",
  "Vision",
  "Video",
  "Audio",
  "Coding",
  "Automation",
] as const;

export type AiDiscoveryKeyword = (typeof AI_DISCOVERY_KEYWORDS)[number];

export type GitHubRepositoryCandidate = {
  repositoryId: number;
  name: string;
  url: string;
  stars: number;
  forks: number;
  language: string | null;
  description: string | null;
  pushedAt: string;
  topics: string[];
};

export type RankedGitHubProject = GitHubRepositoryCandidate & {
  starGrowth: number | null;
  matchedKeywords: AiDiscoveryKeyword[];
  score: number;
  rank: number;
};

export type GitHubProjectListItem = Omit<
  RankedGitHubProject,
  "topics" | "matchedKeywords"
>;

export type AiDiscoveryRankingData = {
  label: "AI Discovery Ranking";
  snapshotDate: string | null;
  projects: GitHubProjectListItem[];
};

export type AiDiscoveryApiResponse = {
  data?: AiDiscoveryRankingData;
  error?: string;
};
