import "server-only";

const redactedValue = "[REDACTED]";

const credentialAssignmentPattern =
  /\b([A-Z0-9_.-]*(?:AUTHORIZATION|COOKIE|TOKEN|SECRET|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|SERVICE_ROLE_KEY)[A-Z0-9_.-]*)\b(\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|Bearer\s+[^\s,;]+|[^\s,;]+)/gi;
const bearerCredentialPattern = /\bBearer\s+[^\s,;]+/gi;
const githubCredentialPattern =
  /\b(?:github_pat_[A-Z0-9_]+|gh[pousr]_[A-Z0-9_]+)\b/gi;
const supabaseSecretPattern = /\bsb_secret_[A-Z0-9_-]+\b/gi;
const jwtCredentialPattern =
  /\beyJ[A-Z0-9_-]{5,}\.[A-Z0-9_-]{8,}\.[A-Z0-9_-]{8,}\b/gi;
const embeddedUrlCredentialPattern =
  /\b([A-Z][A-Z0-9+.-]*:\/\/)[^:\s/@]+:[^@\s/]+@/gi;

function extractSafeText(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value === "string") {
    return value;
  }

  if (value instanceof Error) {
    return value.message;
  }

  return null;
}

function redactCredentials(value: string) {
  return value
    .replace(embeddedUrlCredentialPattern, `$1${redactedValue}@`)
    .replace(credentialAssignmentPattern, `$1$2${redactedValue}`)
    .replace(bearerCredentialPattern, redactedValue)
    .replace(githubCredentialPattern, redactedValue)
    .replace(supabaseSecretPattern, redactedValue)
    .replace(jwtCredentialPattern, redactedValue);
}

/**
 * Converts an untrusted failure value into bounded, credential-safe text.
 * Error stacks and arbitrary object serialization are intentionally excluded.
 */
export function sanitizeFailureText(
  value: unknown,
  maxLength: number,
): string | null {
  const extracted = extractSafeText(value);

  if (extracted === null) {
    return null;
  }

  const sanitized = redactCredentials(extracted).trim().slice(0, maxLength);
  return sanitized.length === 0 ? null : sanitized;
}
