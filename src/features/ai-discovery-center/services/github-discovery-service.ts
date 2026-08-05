import { rankGitHubCandidates } from "@/features/ai-discovery-center/services/discovery-ranking";
import {
  getLatestDiscoveryRanking,
  getPreviousSnapshotStars,
  replaceDailyDiscoverySnapshots,
} from "@/features/ai-discovery-center/services/discovery-snapshot-repository";
import {
  GitHubRestDiscoveryProvider,
  type GitHubDiscoveryProvider,
} from "@/features/ai-discovery-center/services/github-discovery-provider";
import type { AiDiscoveryRankingData } from "@/features/ai-discovery-center/types/github-project";

function utcDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function toListItem(project: ReturnType<typeof rankGitHubCandidates>[number]) {
  return {
    repositoryId: project.repositoryId,
    name: project.name,
    url: project.url,
    stars: project.stars,
    forks: project.forks,
    language: project.language,
    description: project.description,
    pushedAt: project.pushedAt,
    starGrowth: project.starGrowth,
    score: project.score,
    rank: project.rank,
  };
}

export async function readGitHubDiscoveryRanking() {
  return getLatestDiscoveryRanking();
}

export async function refreshGitHubDiscoveryRanking(
  provider: GitHubDiscoveryProvider = new GitHubRestDiscoveryProvider(),
  now = new Date(),
): Promise<AiDiscoveryRankingData> {
  const snapshotDate = utcDate(now);
  const [candidates, previousStars] = await Promise.all([
    provider.searchCandidates(),
    getPreviousSnapshotStars(snapshotDate),
  ]);
  const rankedProjects = rankGitHubCandidates(candidates, previousStars, now);

  if (rankedProjects.length === 0) {
    throw new Error("GitHub returned no AI discovery candidates.");
  }

  await replaceDailyDiscoverySnapshots(snapshotDate, rankedProjects);

  return {
    label: "AI Discovery Ranking",
    snapshotDate,
    projects: rankedProjects.slice(0, 10).map(toListItem),
  };
}
