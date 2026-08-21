import "server-only";

import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("GitHub Dashboard read Repository boundary", () => {
  it("is an Owner-scoped, read-only query layer", () => {
    const source = readFileSync(
      new URL("./github-dashboard-read-repository.ts", import.meta.url),
      "utf8",
    );

    expect(source).toContain("requireOwner(authorizedOwnerId)");
    expect(source).toContain('.eq("owner_id", ownerId)');
    expect(source).not.toMatch(/\.insert\s*\(/);
    expect(source).not.toMatch(/\.update\s*\(/);
    expect(source).not.toMatch(/\.upsert\s*\(/);
    expect(source).not.toMatch(/\.delete\s*\(/);
    expect(source).not.toMatch(/\.rpc\s*\(/);
    expect(source).not.toContain('from("github_ai_rankings")');
    expect(source).not.toContain('from("ai_discovery_snapshots")');
  });

  it("validates Source attribution server-side without returning raw payload", () => {
    const source = readFileSync(
      new URL("./github-dashboard-read-repository.ts", import.meta.url),
      "utf8",
    );

    expect(source).toContain(
      '.select("payload_digest,collected_at,coverage_status,candidate_count,registry_version,artifact_payload")',
    );
    expect(source).toContain("readGithubDashboardSourceAttribution");
    expect(source).toContain("sourceCategoryAttributions");
    expect(source).not.toContain("acquisition_metadata");
    const publicEvidenceType = source.slice(
      source.indexOf("export type AiDiscoveryDashboardProjectionEvidence"),
      source.indexOf(
        "export type AiDiscoveryDashboardPublishedSnapshotSummary",
      ),
    );
    expect(publicEvidenceType).not.toContain("artifactPayload");
  });
});
