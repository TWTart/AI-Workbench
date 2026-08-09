import "server-only";

import { requireOwner } from "@/lib/auth/owner";

export type AiIntelligenceReadSourceName = "legacy" | "new";

export type AiIntelligenceCompatibilityRepository = {
  githubRepositoryId: number;
  fullName: string;
  htmlUrl: string;
  stars: number | null;
  forks: number | null;
  language: string | null;
  description: string | null;
  githubPushedAt: string | null;
  starGrowth: number | null;
  score: number | null;
  rank: number | null;
  category: string | null;
};

export type AiIntelligenceCompatibilitySnapshot<
  TSource extends AiIntelligenceReadSourceName = AiIntelligenceReadSourceName,
> = {
  source: TSource;
  dataDate: string | null;
  repositories: readonly AiIntelligenceCompatibilityRepository[];
};

export type AiIntelligenceReadSource<
  TSource extends AiIntelligenceReadSourceName = AiIntelligenceReadSourceName,
> = {
  name: TSource;
  read: () => Promise<AiIntelligenceCompatibilitySnapshot<TSource> | null>;
};

export type AiIntelligenceReadSources = {
  legacy: AiIntelligenceReadSource<"legacy">;
  new: AiIntelligenceReadSource<"new">;
};

export type AiIntelligenceCompatibilityComparison = {
  defaultSource: "legacy";
  selectedSnapshot: AiIntelligenceCompatibilitySnapshot<"legacy"> | null;
  legacySnapshot: AiIntelligenceCompatibilitySnapshot<"legacy"> | null;
  newSnapshot: AiIntelligenceCompatibilitySnapshot<"new"> | null;
  availability: {
    legacy: boolean;
    new: boolean;
  };
};

export class AiIntelligenceCompatibilityReadError extends Error {
  constructor() {
    super("AI Intelligence compatibility read failed.");
    this.name = "AiIntelligenceCompatibilityReadError";
  }
}

export const defaultAiIntelligenceReadSource = "legacy";

async function readSource<TSource extends AiIntelligenceReadSourceName>(
  source: AiIntelligenceReadSource<TSource>,
): Promise<AiIntelligenceCompatibilitySnapshot<TSource> | null> {
  try {
    const snapshot = await source.read();

    if (snapshot && snapshot.source !== source.name) {
      throw new AiIntelligenceCompatibilityReadError();
    }

    return snapshot;
  } catch (error) {
    if (error instanceof AiIntelligenceCompatibilityReadError) {
      throw error;
    }

    throw new AiIntelligenceCompatibilityReadError();
  }
}

export async function readDefaultAiIntelligenceSnapshot(
  sources: AiIntelligenceReadSources,
): Promise<AiIntelligenceCompatibilitySnapshot<"legacy"> | null> {
  await requireOwner();
  return readSource(sources.legacy);
}

export async function compareAiIntelligenceReadSources(
  sources: AiIntelligenceReadSources,
): Promise<AiIntelligenceCompatibilityComparison> {
  await requireOwner();
  const [legacySnapshot, newSnapshot] = await Promise.all([
    readSource(sources.legacy),
    readSource(sources.new),
  ]);

  return {
    defaultSource: defaultAiIntelligenceReadSource,
    selectedSnapshot: legacySnapshot,
    legacySnapshot,
    newSnapshot,
    availability: {
      legacy: legacySnapshot !== null,
      new: newSnapshot !== null,
    },
  };
}
