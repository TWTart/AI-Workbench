import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AiDiscoveryDashboard } from "@/features/ai-discovery-center/components/ai-discovery-dashboard";
import { DashboardCategoryNavigation } from "@/features/ai-discovery-center/components/dashboard-category-navigation";
import { DashboardRankingList } from "@/features/ai-discovery-center/components/dashboard-ranking-list";
import { DashboardSnapshotSelector } from "@/features/ai-discovery-center/components/dashboard-snapshot-selector";

describe("AI Discovery Dashboard UI", () => {
  it("renders all eight fixed Category navigation entries", () => {
    const markup = renderToStaticMarkup(
      <DashboardCategoryNavigation
        activeCategory="agent"
        onChange={vi.fn()}
      />,
    );

    for (const label of [
      "AI Agent",
      "LLM",
      "Coding AI",
      "Image AI",
      "Video AI",
      "Audio AI",
      "AI Framework",
      "Developer Tools",
    ]) {
      expect(markup).toContain(label);
    }

    expect(markup).toContain('role="tablist"');
    expect(markup).toContain('aria-selected="true"');
  });

  it("renders every accepted Ranking DTO field without reordering", () => {
    const markup = renderToStaticMarkup(
      <DashboardRankingList
        rankings={[
          {
            rank: 1,
            repositoryName: "agent-runtime",
            repositoryUrl: "https://github.com/example/agent-runtime",
            description: "AI agent runtime",
            stars: 5000,
            forks: 400,
            language: "TypeScript",
            repositoryUpdatedAt: "2026-08-12T23:30:00.000Z",
            rankingChange: { status: "up", positions: 2 },
            category: "agent",
            score: 88.25,
            snapshotDate: "2026-08-13",
          },
          {
            rank: 2,
            repositoryName: "agent-tools",
            repositoryUrl: "https://github.com/example/agent-tools",
            description: null,
            stars: 3000,
            forks: 200,
            language: null,
            repositoryUpdatedAt: "2026-08-12T22:00:00.000Z",
            rankingChange: { status: "new", positions: null },
            category: "agent",
            score: 80,
            snapshotDate: "2026-08-13",
          },
        ]}
      />,
    );

    expect(markup.indexOf("agent-runtime")).toBeLessThan(
      markup.indexOf("agent-tools"),
    );
    expect(markup).toContain("AI agent runtime");
    expect(markup).toContain("88.25");
    expect(markup).toContain("TypeScript");
    expect(markup).toContain("↑2");
    expect(markup).toContain("New");
    expect(markup).toContain("2026-08-13");
    expect(markup).toContain("该项目暂未提供简介。");
    expect(markup).toContain("未标注");
  });

  it("renders latest and historical Snapshot selections", () => {
    const markup = renderToStaticMarkup(
      <DashboardSnapshotSelector
        history={{
          contractVersion: "ai-discovery-dashboard-v1",
          snapshots: [
            {
              snapshotDate: "2026-08-13",
              categoryAvailability: ["agent"],
            },
          ],
          nextBefore: null,
        }}
        isLoading={false}
        onChange={vi.fn()}
        value="latest"
      />,
    );

    expect(markup).toContain("最新发布");
    expect(markup).toContain("2026年8月13日");
    expect(markup).toContain('aria-label="选择榜单快照"');
  });

  it("starts with an accessible loading state", () => {
    const markup = renderToStaticMarkup(<AiDiscoveryDashboard />);

    expect(markup).toContain("正在读取榜单");
    expect(markup).toContain("AI Agent Top 10");
    expect(markup).toContain("READ ONLY");
  });
});
