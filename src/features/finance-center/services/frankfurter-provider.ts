import "server-only";

import type { ExchangeRateProvider } from "@/features/finance-center/services/exchange-rate-provider";
import type { ExchangeRateQuote } from "@/features/finance-center/types/exchange-rate";

const endpoint = "https://api.frankfurter.app/latest";

type FrankfurterResponse = {
  base?: string;
  date?: string;
  rates?: Record<string, number>;
};

export const frankfurterProvider: ExchangeRateProvider = {
  async getLatestRate(baseCurrency, quoteCurrency): Promise<ExchangeRateQuote> {
    const url = new URL(endpoint);
    url.searchParams.set("from", baseCurrency);
    url.searchParams.set("to", quoteCurrency);

    const response = await fetch(url, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) {
      throw new Error(`Reference rate provider returned ${response.status}`);
    }

    const payload = (await response.json()) as FrankfurterResponse;
    const rate = payload.rates?.[quoteCurrency];

    if (
      payload.base !== baseCurrency ||
      typeof payload.date !== "string" ||
      typeof rate !== "number" ||
      !Number.isFinite(rate) ||
      rate <= 0
    ) {
      throw new Error("Reference rate provider returned an invalid payload");
    }

    return {
      baseCurrency,
      quoteCurrency,
      rate,
      source: "Frankfurter / ECB reference rate",
      sourceDate: payload.date,
      fetchedAt: new Date().toISOString(),
    };
  },
};
