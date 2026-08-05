import {
  AI_DISCOVERY_KEYWORDS,
  type AiDiscoveryKeyword,
  type GitHubRepositoryCandidate,
  type RankedGitHubProject,
} from "@/features/ai-discovery-center/types/github-project";

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

function searchableText(candidate: GitHubRepositoryCandidate) {
  return [candidate.name, candidate.description ?? "", ...candidate.topics]
    .join(" ")
    .toLowerCase()
    .replaceAll(/[-_/]+/g, " ");
}

function matchesKeyword(text: string, keyword: AiDiscoveryKeyword) {
  const normalizedKeyword = keyword.toLowerCase();

  if (normalizedKeyword === "ai") {
    return /(^|[^a-z0-9])ai([^a-z0-9]|$)/i.test(text) || text.includes("artificial intelligence");
  }

  if (normalizedKeyword === "llm") {
    return /(^|[^a-z0-9])llm([^a-z0-9]|$)/i.test(text) || text.includes("large language model");
  }

  if (normalizedKeyword === "mcp") {
    return /(^|[^a-z0-9])mcp([^a-z0-9]|$)/i.test(text) || text.includes("model context protocol");
  }

  if (normalizedKeyword === "rag") {
    return /(^|[^a-z0-9])rag([^a-z0-9]|$)/i.test(text) || text.includes("retrieval augmented generation");
  }

  return text.includes(normalizedKeyword);
}

function getMatchedKeywords(candidate: GitHubRepositoryCandidate) {
  const text = searchableText(candidate);
  return AI_DISCOVERY_KEYWORDS.filter((keyword) => matchesKeyword(text, keyword));
}

function roundScore(value: number) {
  return Math.round(value * 10_000) / 10_000;
}

export function rankGitHubCandidates(
  candidates: GitHubRepositoryCandidate[],
  previousStars: ReadonlyMap<number, number>,
  now = new Date(),
): RankedGitHubProject[] {
  if (candidates.length === 0) {
    return [];
  }

  const prepared = candidates
    .map((candidate) => {
      const historicalStars = previousStars.get(candidate.repositoryId);
      const starGrowth =
        historicalStars === undefined ? null : Math.max(0, candidate.stars - historicalStars);
      const matchedKeywords = getMatchedKeywords(candidate);

      return { candidate, starGrowth, matchedKeywords };
    })
    .filter(({ matchedKeywords }) => matchedKeywords.length > 0);

  const maxLogStars = Math.max(...prepared.map(({ candidate }) => Math.log1p(candidate.stars)), 1);
  const maxLogGrowth = Math.max(
    ...prepared.map(({ starGrowth }) => Math.log1p(starGrowth ?? 0)),
    1,
  );

  const scored = prepared.map(({ candidate, starGrowth, matchedKeywords }) => {
    const starScore = Math.log1p(candidate.stars) / maxLogStars;
    const growthScore = Math.log1p(starGrowth ?? 0) / maxLogGrowth;
    const ageInDays = Math.max(
      0,
      (now.getTime() - new Date(candidate.pushedAt).getTime()) / DAY_IN_MILLISECONDS,
    );
    const activityScore = Math.exp(-ageInDays / 30);
    const keywordScore = Math.min(matchedKeywords.length / 3, 1);
    const score = 100 * (
      starScore * 0.4 +
      growthScore * 0.3 +
      activityScore * 0.2 +
      keywordScore * 0.1
    );

    return {
      ...candidate,
      starGrowth,
      matchedKeywords,
      score: roundScore(score),
      rank: 0,
    };
  });

  scored.sort((left, right) =>
    right.score - left.score ||
    (right.starGrowth ?? -1) - (left.starGrowth ?? -1) ||
    right.stars - left.stars ||
    left.repositoryId - right.repositoryId,
  );

  return scored.map((project, index) => ({ ...project, rank: index + 1 }));
}
