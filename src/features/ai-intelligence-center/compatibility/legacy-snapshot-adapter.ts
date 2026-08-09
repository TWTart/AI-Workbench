import "server-only";

import { readGitHubDiscoveryRanking } from "@/features/ai-discovery-center/services/github-discovery-service";
import type { AiDiscoveryRankingData } from "@/features/ai-discovery-center/types/github-project";
import type {
  AiIntelligenceCompatibilitySnapshot,
  AiIntelligenceReadSource,
} from "@/features/ai-intelligence-center/compatibility/read-source";

export function mapLegacyDiscoveryRanking(
  ranking: AiDiscoveryRankingData,
): AiIntelligenceCompatibilitySnapshot<"legacy"> | null {
  if (ranking.snapshotDate === null && ranking.projects.length === 0) {
    return null;
  }

  return {
    source: "legacy",
    dataDate: ranking.snapshotDate,
    repositories: ranking.projects.map((project) => ({
      githubRepositoryId: project.repositoryId,
      fullName: project.name,
      htmlUrl: project.url,
      stars: project.stars,
      forks: project.forks,
      language: project.language,
      description: project.description,
      githubPushedAt: project.pushedAt,
      starGrowth: project.starGrowth,
      score: project.score,
      rank: project.rank,
      category: null,
    })),
  };
}

export const legacyAiDiscoveryReadSource: AiIntelligenceReadSource<"legacy"> = {
  name: "legacy",
  async read() {
    return mapLegacyDiscoveryRanking(await readGitHubDiscoveryRanking());
  },
};
