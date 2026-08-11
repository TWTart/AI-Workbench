import "server-only";

export const GITHUB_AI_SNAPSHOT_PAYLOAD_MAX_BYTES = 32 * 1024 * 1024;
export const GITHUB_AI_MANIFEST_PAYLOAD_MAX_BYTES = 16 * 1024;

export class GithubAiArtifactCapacityError extends Error {
  readonly code = "GITHUB_AI_ARTIFACT_PAYLOAD_TOO_LARGE" as const;

  constructor() {
    super("GitHub AI artifact payload exceeds the persistence limit.");
    this.name = "GithubAiArtifactCapacityError";
  }
}

export function serializedGithubAiArtifactBytes(value: unknown) {
  try {
    const serialized = JSON.stringify(value);

    if (serialized === undefined) {
      throw new GithubAiArtifactCapacityError();
    }

    return Buffer.byteLength(serialized, "utf8");
  } catch (error) {
    if (error instanceof GithubAiArtifactCapacityError) {
      throw error;
    }

    throw new GithubAiArtifactCapacityError();
  }
}

export function assertGithubAiSnapshotPayloadCapacity(value: unknown) {
  if (
    serializedGithubAiArtifactBytes(value) >
    GITHUB_AI_SNAPSHOT_PAYLOAD_MAX_BYTES
  ) {
    throw new GithubAiArtifactCapacityError();
  }
}

export function assertGithubAiManifestPayloadCapacity(value: unknown) {
  if (
    serializedGithubAiArtifactBytes(value) >
    GITHUB_AI_MANIFEST_PAYLOAD_MAX_BYTES
  ) {
    throw new GithubAiArtifactCapacityError();
  }
}
