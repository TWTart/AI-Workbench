export function hasRecoveryAuthenticationMethod(authenticationMethods: unknown) {
  if (!Array.isArray(authenticationMethods)) {
    return false;
  }

  return authenticationMethods.some((entry: unknown) => {
    if (entry === "recovery") {
      return true;
    }

    if (typeof entry !== "object" || entry === null || !("method" in entry)) {
      return false;
    }

    return entry.method === "recovery";
  });
}
