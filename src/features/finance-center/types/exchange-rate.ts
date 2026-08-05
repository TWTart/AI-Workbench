export type ExchangeRateQuote = {
  baseCurrency: string;
  quoteCurrency: string;
  rate: number;
  source: string;
  sourceDate: string;
  fetchedAt: string;
};

export type ExchangeRateApiResponse =
  | { data: ExchangeRateQuote }
  | { error: string };
