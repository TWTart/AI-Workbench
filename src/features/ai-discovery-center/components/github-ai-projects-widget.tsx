"use client";

import { useCallback, useEffect, useState } from "react";

import { GitHubProjectCard } from "@/features/ai-discovery-center/components/github-project-card";
import type {
  AiDiscoveryApiResponse,
  AiDiscoveryRankingData,
} from "@/features/ai-discovery-center/types/github-project";

const endpoint = "/api/ai-discovery/github-trending";

async function requestRanking(signal?: AbortSignal) {
  const response = await fetch(endpoint, { cache: "no-store", signal });
  const payload = (await response.json()) as AiDiscoveryApiResponse;

  if (!response.ok || !payload.data) {
    throw new Error(payload.error ?? "AI 项目发现服务暂时不可用，请稍后重试。");
  }

  return payload.data;
}

export function GitHubAiProjectsWidget() {
  const [ranking, setRanking] = useState<AiDiscoveryRankingData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRanking = useCallback(async (signal?: AbortSignal) => {
    try {
      setRanking(await requestRanking(signal));
      setError(null);
    } catch (loadError) {
      if (loadError instanceof DOMException && loadError.name === "AbortError") return;
      setError("AI 项目发现服务暂时不可用，请稍后重试。");
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, []);

  const retry = useCallback(() => {
    setIsLoading(true);
    setError(null);
    void loadRanking();
  }, [loadRanking]);

  useEffect(() => {
    const controller = new AbortController();
    void requestRanking(controller.signal)
      .then((data) => {
        setRanking(data);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (loadError instanceof DOMException && loadError.name === "AbortError") return;
        setError("AI 项目发现服务暂时不可用，请稍后重试。");
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <article className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-violet-400/[0.09] via-white/[0.04] to-cyan-400/[0.07] p-5 shadow-2xl shadow-black/20 sm:p-7" aria-labelledby="github-ai-ranking-title">
      <div className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-violet-400/10 blur-3xl" />

      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-violet-300/10 px-2.5 py-1 text-xs font-medium text-violet-200 ring-1 ring-violet-300/20">每日 Top 10</span>
            <span className="text-xs text-zinc-500">AI Discovery Ranking</span>
          </div>
          <h2 className="mt-5 text-xl font-semibold text-white sm:text-2xl" id="github-ai-ranking-title">GitHub AI 项目发现榜</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">综合项目规模、Star 增长、近期活跃度与 AI 相关度生成。</p>
        </div>

        {ranking?.snapshotDate ? (
          <span className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs text-zinc-400">
            快照 {ranking.snapshotDate}
          </span>
        ) : null}
      </div>

      <div className="relative mt-7" aria-live="polite">
        {isLoading && !ranking ? (
          <div className="grid gap-3 md:grid-cols-2" role="status">
            <p className="col-span-full text-sm text-zinc-400">正在读取最新 AI 项目榜单…</p>
            {Array.from({ length: 4 }, (_, index) => (
              <div className="h-40 animate-pulse rounded-2xl bg-white/[0.05]" key={index} />
            ))}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-2xl border border-rose-300/15 bg-rose-300/[0.06] p-5 text-sm text-rose-200" role="alert">
            <p>{error}</p>
            <button className="mt-3 text-xs font-medium underline decoration-rose-200/40 underline-offset-4" type="button" onClick={retry}>再试一次</button>
          </div>
        ) : null}

        {!isLoading && !error && ranking?.projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-black/15 px-5 py-12 text-center">
            <p className="text-sm font-medium text-zinc-300">暂无榜单数据</p>
            <p className="mt-2 text-xs leading-5 text-zinc-500">首次定时采集完成后，这里将展示每日 AI 项目 Top 10。</p>
          </div>
        ) : null}

        {ranking && ranking.projects.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {ranking.projects.map((project) => (
              <GitHubProjectCard key={project.repositoryId} project={project} />
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}
