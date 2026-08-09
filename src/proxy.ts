import type { NextRequest, ProxyConfig } from "next/server";

import { refreshSupabaseSession } from "@/lib/supabase/proxy";

export function proxy(request: NextRequest) {
  return refreshSupabaseSession(request);
}

export const config = {
  matcher: [
    "/((?!api(?:/|$)|_next(?:/|$)|favicon\\.ico$|sitemap\\.xml$|robots\\.txt$|.*\\.(?:avif|css|eot|gif|ico|jpeg|jpg|js|json|map|png|svg|ttf|txt|webmanifest|webp|woff|woff2)$).*)",
  ],
} satisfies ProxyConfig;
