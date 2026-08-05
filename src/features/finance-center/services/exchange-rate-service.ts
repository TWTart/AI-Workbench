import "server-only";

import { frankfurterProvider } from "@/features/finance-center/services/frankfurter-provider";
import type { ExchangeRateQuote } from "@/features/finance-center/types/exchange-rate";

const provider = frankfurterProvider;

export async function getLatestExchangeRate(
  baseCurrency: string,
  quoteCurrency: string,
): Promise<ExchangeRateQuote> {
  return provider.getLatestRate(baseCurrency, quoteCurrency);
}
