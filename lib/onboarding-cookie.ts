export const ONBOARDED_COOKIE_NAME = "fey_onboarded";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Mirrors Zustand's `isOnboarded` flag into a lightweight first-party cookie
 * so Next.js SSR knows whether to render the app shell or the public landing
 * page on `/` without a post-hydration flash.
 */
export function setOnboardedCookie(onboarded: boolean): void {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";

  if (onboarded) {
    document.cookie = `${ONBOARDED_COOKIE_NAME}=1; path=/; max-age=${ONE_YEAR_SECONDS}; SameSite=Lax${secure}`;
  } else {
    document.cookie = `${ONBOARDED_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax${secure}`;
  }
}
