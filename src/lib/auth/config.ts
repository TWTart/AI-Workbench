import "server-only";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class OwnerConfigurationError extends Error {
  constructor() {
    super("OWNER_USER_ID is missing or invalid.");
    this.name = "OwnerConfigurationError";
  }
}

/** Returns the single allowed Supabase user ID or fails closed. */
export function getOwnerUserId() {
  const ownerUserId = process.env.OWNER_USER_ID?.trim();

  if (!ownerUserId || !uuidPattern.test(ownerUserId)) {
    throw new OwnerConfigurationError();
  }

  return ownerUserId.toLowerCase();
}
