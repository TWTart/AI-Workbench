import type { GitHubRepositoryCandidate } from "@/features/ai-discovery-center/types/github-project";

type GitHubSearchRepository = {
  id: number;
  full_name: string;
  html_url: string;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  description: string | null;
  pushed_at: string;
  topics?: string[];
};

type GitHubSearchResponse = {
  items?: GitHubSearchRepository[];
  incomplete_results?: boolean;
};

export interface GitHubDiscoveryProvider {
  searchCandidates(): Promise<GitHubRepositoryCandidate[]>;
}

const searchGroups = [
  'AI OR LLM OR "AI Agent" OR "Model Context Protocol" OR RAG',
  '"Stable Diffusion" OR ComfyUI OR "AI Model" OR "AI Vision"',
  '"AI Video" OR "AI Audio" OR "AI Coding" OR "AI Automation"',
] as const;

const searchSorts = ["stars", "updated"] as const;

function sixMonthsAgo() {
  const cutoff = new Date();
  cutoff.setUTCMonth(cutoff.getUTCMonth() - 6);
  return cutoff.toISOString().slice(0, 10);
}

function toCandidate(repository: GitHubSearchRepository): GitHubRepositoryCandidate {
  return {
    repositoryId: repository.id,
    name: repository.full_name,
    url: repository.html_url,
    stars: repository.stargazers_count,
    forks: repository.forks_count,
    language: repository.language,
    description: repository.description,
    pushedAt: repository.pushed_at,
    topics: repository.topics ?? [],
  };
}

export class GitHubRestDiscoveryProvider implements GitHubDiscoveryProvider {
  async searchCandidates() {
    const token = process.env.GITHUB_TOKEN;

    if (!token) {
      throw new Error("GITHUB_TOKEN is not configured.");
    }

    const requests = searchGroups.flatMap((keywords) =>
      searchSorts.map(async (sort) => {
        const query = `${keywords} in:name,description,readme stars:>=50 archived:false fork:false pushed:>=${sixMonthsAgo()}`;
        const url = new URL("https://api.github.com/search/repositories");
        url.searchParams.set("q", query);
        url.searchParams.set("sort", sort);
        url.searchParams.set("order", "desc");
        url.searchParams.set("per_page", "50");

        const response = await fetch(url, {
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${token}`,
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "ai-workbench-discovery",
          },
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(`GitHub repository search failed with status ${response.status}.`);
        }

        const payload = (await response.json()) as GitHubSearchResponse;
        return (payload.items ?? []).map(toCandidate);
      }),
    );

    const candidateGroups = await Promise.all(requests);
    const uniqueCandidates = new Map<number, GitHubRepositoryCandidate>();

    for (const candidate of candidateGroups.flat()) {
      uniqueCandidates.set(candidate.repositoryId, candidate);
    }

    return [...uniqueCandidates.values()];
  }
}
