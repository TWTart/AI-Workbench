"use client";

import { useCallback, useEffect, useState } from "react";

import { DashboardCategoryNavigation } from "@/features/ai-discovery-center/components/dashboard-category-navigation";
import { DashboardRankingList } from "@/features/ai-discovery-center/components/dashboard-ranking-list";
import { DashboardSnapshotSelector } from "@/features/ai-discovery-center/components/dashboard-snapshot-selector";
import {
  DashboardApiClientError,
  fetchDashboardRankings,
  fetchDashboardSnapshots,
} from "@/features/ai-discovery-center/services/dashboard-api-client";
import {
  getDashboardCategory,
  type DashboardCategoryId,
  type DashboardRankingResponse,
  type DashboardSnapshotHistoryResponse,
} from "@/features/ai-discovery-center/types/dashboard";

type LoadState = "loading" | "ready" | "error";

function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

function DashboardLoadingState() {
  return (
    <div aria-label="正在读取榜单" className="space-y-3 px-1 py-2 sm:px-4" role="status">
      {Array.from({ length: 7 }, (_, index) => (
        <div
          className="grid animate-pulse grid-cols-[2.5rem_1fr] items-center gap-4 rounded-sm py-3 2xl:grid-cols-[2.5rem_2fr_repeat(5,1fr)]"
          key={index}
        >
          <div className="size-9 rounded-sm bg-soft" />
          <div>
            <div className="h-3 w-32 rounded bg-soft" />
            <div className="mt-2 h-2.5 max-w-80 rounded bg-soft" />
          </div>
          {Array.from({ length: 5 }, (_, cell) => (
            <div className="hidden h-3 rounded bg-soft 2xl:block" key={cell} />
          ))}
        </div>
      ))}
      <span className="sr-only">正在读取已发布的 AI 项目排名。</span>
    </div>
  );
}

function DashboardErrorState({ onRetry }: Readonly<{ onRetry(): void }>) {
  return (
    <div className="mx-1 my-4 rounded-md border border-negative/30 bg-negative/10 px-5 py-10 text-center sm:mx-4" role="alert">
      <span className="mx-auto grid size-10 place-items-center rounded-full border border-negative/30 bg-negative/10 text-sm text-negative">!</span>
      <h3 className="mt-4 text-sm font-semibold text-negative">榜单暂时无法读取</h3>
      <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-negative">
        请稍后重试。已发布的快照不会因此被修改。
      </p>
      <button
        className="mt-5 rounded-sm bg-negative-soft px-4 py-2 text-xs font-semibold text-negative transition hover:bg-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-negative/30"
        onClick={onRetry}
        type="button"
      >
        重新读取
      </button>
    </div>
  );
}

function DashboardEmptyState({ categoryLabel }: Readonly<{ categoryLabel: string }>) {
  return (
    <div className="mx-1 my-4 rounded-md border border-dashed border-line bg-soft px-5 py-14 text-center sm:mx-4">
      <span className="mx-auto block size-2 rounded-full bg-gold shadow-sm" />
      <h3 className="mt-5 text-sm font-semibold text-ink">{categoryLabel} 暂无项目</h3>
      <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-muted">
        当前已发布快照中没有达到分类阈值的仓库。
      </p>
    </div>
  );
}

export function AiDiscoveryDashboard() {
  const [category, setCategory] = useState<DashboardCategoryId>("agent");
  const [snapshot, setSnapshot] = useState<"latest" | string>("latest");
  const [ranking, setRanking] = useState<DashboardRankingResponse | null>(null);
  const [history, setHistory] = useState<DashboardSnapshotHistoryResponse | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [historyUnavailable, setHistoryUnavailable] = useState(false);
  const [reloadVersion, setReloadVersion] = useState(0);

  const retry = useCallback(() => {
    setState("loading");
    setRanking(null);
    setReloadVersion((version) => version + 1);
  }, []);

  const selectCategory = useCallback((nextCategory: DashboardCategoryId) => {
    setState("loading");
    setRanking(null);
    setCategory(nextCategory);
  }, []);

  const selectSnapshot = useCallback((nextSnapshot: "latest" | string) => {
    setState("loading");
    setRanking(null);
    setSnapshot(nextSnapshot);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    void fetchDashboardSnapshots(controller.signal)
      .then((data) => {
        setHistory(data);
        setHistoryUnavailable(false);
      })
      .catch((error: unknown) => {
        if (!isAbort(error)) {
          setHistoryUnavailable(true);
        }
      });

    return () => controller.abort();
  }, [reloadVersion]);

  useEffect(() => {
    const controller = new AbortController();

    void fetchDashboardRankings({
      category,
      snapshot,
      signal: controller.signal,
    })
      .then((data) => {
        setRanking(data);
        setState("ready");
      })
      .catch((error: unknown) => {
        if (isAbort(error)) {
          return;
        }

        if (error instanceof DashboardApiClientError) {
          setState("error");
          return;
        }

        setState("error");
      });

    return () => controller.abort();
  }, [category, snapshot, reloadVersion]);

  const activeCategory = getDashboardCategory(category);
  const snapshotDate = ranking?.snapshot.date ?? null;
  const resultCount = ranking?.rankings.length ?? 0;

  return (
    <section aria-labelledby="ai-ranking-dashboard-title" className="relative mt-8">

      <div className="relative rounded-md border border-line bg-soft p-3 shadow-sm backdrop-blur-xl sm:p-5">
        <DashboardCategoryNavigation
          activeCategory={category}
          disabled={state === "loading"}
          onChange={selectCategory}
        />

        <div className="mt-3 overflow-hidden rounded-md border border-line bg-panel">
          <div className="flex flex-col gap-4 border-b border-line px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-md border border-accent/30 bg-accent/10 font-mono text-xs font-bold text-accent">
                {activeCategory.mark}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold text-ink" id="ai-ranking-dashboard-title">
                    {activeCategory.label} Top 10
                  </h2>
                  <span className="rounded-full border border-positive/30 bg-positive/10 px-2 py-0.5 text-[10px] font-medium text-positive">
                    每日榜单
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  发现值得关注的开源项目
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <DashboardSnapshotSelector
                history={history}
                isLoading={state === "loading"}
                onChange={selectSnapshot}
                value={snapshot}
              />
              <button
                aria-label="重新读取榜单"
                className="grid size-10 place-items-center rounded-sm border border-line bg-soft text-sm text-muted transition hover:border-accent/30 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 disabled:cursor-wait disabled:opacity-50"
                disabled={state === "loading"}
                onClick={retry}
                type="button"
              >
                ↻
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-soft px-4 py-3 text-[11px] text-muted sm:px-6">
            <span>
              分类 <strong className="font-medium text-ink">{activeCategory.caption}</strong>
            </span>
            <span>
              快照 <strong className="font-mono font-medium text-ink">{snapshotDate ?? "读取中"}</strong>
            </span>
            <span>
              结果 <strong className="font-medium text-ink">{state === "ready" ? resultCount : "—"}</strong>
            </span>
            {historyUnavailable ? (
              <span className="text-warning">历史快照列表暂不可用</span>
            ) : null}
          </div>

          <div aria-live="polite" className="min-h-[470px] p-3 sm:p-4">
            {state === "loading" ? <DashboardLoadingState /> : null}
            {state === "error" ? <DashboardErrorState onRetry={retry} /> : null}
            {state === "ready" && ranking?.rankings.length === 0 ? (
              <DashboardEmptyState categoryLabel={activeCategory.label} />
            ) : null}
            {state === "ready" && ranking && ranking.rankings.length > 0 ? (
              <DashboardRankingList rankings={ranking.rankings} />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
