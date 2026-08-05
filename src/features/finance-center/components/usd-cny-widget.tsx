"use client";

import { useCallback, useEffect, useState } from "react";

import type {
  ExchangeRateApiResponse,
  ExchangeRateQuote,
} from "@/features/finance-center/types/exchange-rate";

const baseAmount = 20;
const endpoint = "/api/finance/exchange-rate?base=USD&quote=CNY";

const rateFormatter = new Intl.NumberFormat("zh-CN", {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});

const cnyFormatter = new Intl.NumberFormat("zh-CN", {
  style: "currency",
  currency: "CNY",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const timeFormatter = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

async function requestRate(signal?: AbortSignal): Promise<ExchangeRateQuote> {
  const response = await fetch(endpoint, { cache: "no-store", signal });
  const payload = (await response.json()) as ExchangeRateApiResponse;

  if (!response.ok || !("data" in payload)) {
    throw new Error("error" in payload ? payload.error : "汇率服务暂时不可用，请稍后重试。");
  }

  return payload.data;
}

function getErrorMessage() {
  return "汇率服务暂时不可用，请稍后重试。";
}

export function UsdCnyWidget() {
  const [quote, setQuote] = useState<ExchangeRateQuote | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRate = useCallback(async (signal?: AbortSignal) => {
    try {
      setQuote(await requestRate(signal));
    } catch (loadError) {
      if (loadError instanceof DOMException && loadError.name === "AbortError") return;
      setError(getErrorMessage());
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, []);

  const refreshRate = useCallback(() => {
    setIsLoading(true);
    setError(null);
    void loadRate();
  }, [loadRate]);

  useEffect(() => {
    const controller = new AbortController();
    void requestRate(controller.signal)
      .then((data) => setQuote(data))
      .catch((loadError: unknown) => {
        if (loadError instanceof DOMException && loadError.name === "AbortError") return;
        setError(getErrorMessage());
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <article className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-cyan-300/[0.09] via-white/[0.045] to-blue-500/[0.08] p-5 shadow-2xl shadow-black/20 sm:p-7" aria-labelledby="usd-cny-title">
      <div className="pointer-events-none absolute -right-16 -top-20 size-48 rounded-full bg-cyan-300/10 blur-3xl" />

      <div className="relative flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-cyan-300/10 px-2.5 py-1 text-xs font-medium text-cyan-200 ring-1 ring-cyan-300/20">参考汇率</span>
            <span className="text-xs text-zinc-500">USD / CNY</span>
          </div>
          <h2 className="mt-5 text-xl font-semibold text-white" id="usd-cny-title">美元兑人民币</h2>
        </div>

        <button
          className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-lg text-zinc-300 transition hover:border-cyan-300/30 hover:bg-white/[0.08] hover:text-cyan-200 disabled:cursor-wait disabled:opacity-60"
          type="button"
          onClick={refreshRate}
          disabled={isLoading}
          aria-label={isLoading ? "正在刷新汇率" : "刷新汇率"}
        >
          <span className={isLoading ? "animate-spin" : ""} aria-hidden="true">↻</span>
        </button>
      </div>

      <div className="relative mt-8" aria-live="polite">
        {quote ? (
          <>
            <p className="font-mono text-sm tracking-wide text-zinc-400">
              1 USD = <span className="text-zinc-100">{rateFormatter.format(quote.rate)} CNY</span>
            </p>

            <div className="mt-5 rounded-2xl border border-cyan-300/15 bg-black/20 p-5 sm:p-6">
              <p className="text-sm text-zinc-500">{baseAmount} USD</p>
              <p className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                <span className="mr-2 text-xl font-normal text-cyan-300">≈</span>
                {cnyFormatter.format(baseAmount * quote.rate)}
              </p>
            </div>

            <div className="mt-5 space-y-1 text-xs leading-5 text-zinc-500">
              <p>更新时间：{timeFormatter.format(new Date(quote.fetchedAt))}</p>
              <p>参考汇率日期：{quote.sourceDate}</p>
            </div>
          </>
        ) : null}

        {isLoading && !quote ? (
          <div className="space-y-4" role="status">
            <p className="text-sm text-zinc-400">正在获取最新参考汇率…</p>
            <div className="h-28 animate-pulse rounded-2xl bg-white/[0.05]" />
          </div>
        ) : null}

        {isLoading && quote ? <p className="mt-4 text-xs text-cyan-200">正在刷新最新参考汇率…</p> : null}

        {error ? (
          <div className="rounded-2xl border border-rose-300/15 bg-rose-300/[0.06] p-4 text-sm text-rose-200" role="alert">
            <p>{error}</p>
            <button className="mt-3 text-xs font-medium text-rose-100 underline decoration-rose-200/40 underline-offset-4" type="button" onClick={refreshRate}>
              再试一次
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}
