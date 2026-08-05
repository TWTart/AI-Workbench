import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

function getSupabaseUrl() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!url) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is not configured.");
  }

  return url;
}

const serverAuthOptions = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false,
};

/** Read-only server client. RLS still applies to this anonymous client. */
export function createSupabaseServerClient() {
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!anonKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY is not configured.");
  }

  return createClient<Database>(getSupabaseUrl(), anonKey, {
    auth: serverAuthOptions,
  });
}

/** Privileged client for trusted server jobs only. Never import this in client components. */
export function createSupabaseAdminClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured.");
  }

  return createClient<Database>(getSupabaseUrl(), serviceRoleKey, {
    auth: serverAuthOptions,
  });
}
