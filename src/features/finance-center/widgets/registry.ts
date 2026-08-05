import { UsdCnyWidget } from "@/features/finance-center/components/usd-cny-widget";
import type { FinanceWidgetDefinition } from "@/features/finance-center/types/widget";

/**
 * Finance Center's composition point. Future capabilities join the page by
 * registering a self-contained widget here, without changing the page shell.
 */
export const financeWidgets: readonly FinanceWidgetDefinition[] = [
  {
    id: "usd-cny-reference-rate",
    Component: UsdCnyWidget,
  },
];
