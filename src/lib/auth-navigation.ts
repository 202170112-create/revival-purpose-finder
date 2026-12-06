const AUTH_DESTINATION_KEY = "nukhba_auth_destination";

export function safeAuthDestination(value: unknown): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/records";
}

export function rememberAuthDestination(destination: string) {
  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(AUTH_DESTINATION_KEY, safeAuthDestination(destination));
  }
}

export function consumeAuthDestination(): string {
  if (typeof window === "undefined") return "/records";
  const destination = safeAuthDestination(window.sessionStorage.getItem(AUTH_DESTINATION_KEY));
  window.sessionStorage.removeItem(AUTH_DESTINATION_KEY);
  return destination;
}
