import { NextRequest, NextResponse } from "next/server";

import { getLatestExchangeRate } from "@/features/finance-center/services/exchange-rate-service";
import type { ExchangeRateApiResponse } from "@/features/finance-center/types/exchange-rate";
import { authorizeOwnerApi } from "@/lib/auth/api";

export const dynamic = "force-dynamic";

const currencyCodePattern = /^[A-Z]{3}$/;

export async function GET(request: NextRequest) {
  const authorization = await authorizeOwnerApi();

  if (!authorization.ok) {
    return authorization.response;
  }

  const baseCurrency = (request.nextUrl.searchParams.get("base") ?? "USD").toUpperCase();
  const quoteCurrency = (request.nextUrl.searchParams.get("quote") ?? "CNY").toUpperCase();

  if (!currencyCodePattern.test(baseCurrency) || !currencyCodePattern.test(quoteCurrency)) {
    return NextResponse.json<ExchangeRateApiResponse>(
      { error: "货币代码格式不正确。" },
      { status: 400 },
    );
  }

  try {
    const data = await getLatestExchangeRate(baseCurrency, quoteCurrency);
    return NextResponse.json<ExchangeRateApiResponse>(
      { data },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json<ExchangeRateApiResponse>(
      { error: "汇率服务暂时不可用，请稍后重试。" },
      { status: 502 },
    );
  }
}
