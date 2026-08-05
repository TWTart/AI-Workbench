import type { ExchangeRateQuote } from "@/features/finance-center/types/exchange-rate";

export type ExchangeRateProvider = {
  getLatestRate(baseCurrency: string, quoteCurrency: string): Promise<ExchangeRateQuote>;
};
