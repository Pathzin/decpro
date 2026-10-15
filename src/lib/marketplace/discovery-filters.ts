import type { Search } from "./data";

// A saved event date/budget provides context, not consent to exclude profiles.
// An explicitly empty region clears the default from the client's profile.
export function discoveryFilters(search: Search, profile: { city: string; state: string }, favorites = false) {
  const region = (key: "city" | "state") =>
    (typeof search[key] === "string" ? search[key] : favorites ? "" : profile[key])
      .normalize("NFC").trim().replace(/\s+/g, " ").slice(0, key === "state" ? 2 : 100);
  return {
    city: region("city"),
    state: region("state").toUpperCase(),
    budget: search.budget === "on",
    onlyAvailable: search.available === "on",
  };
}
