const errors: Record<string, string> = {
  care: "Check the profile details and use a different nickname for each family member.",
  conflict:
    "Your saved profiles changed in another tab. Reload the latest version before saving.",
  signin: "Sign in again to open your saved enquiries.",
  disabled: "Phone calls are switched off.",
  forbidden:
    "You don’t have permission for this action or the search has expired.",
  member: "That member hasn’t opened their account yet.",
  expired: "This shortlist has expired. Run a new search.",
  shortlist: "Sign in and run a fresh search to save this shortlist.",
  preferences: "Use a listed plan or skip insurance before saving.",
  case: "We couldn’t verify the branch and enquiry details. No call was made.",
  duplicate: "This enquiry already has a call attempt.",
  active: "Another call may still be active. Please wait.",
  limit: "The daily demo call limit has been reached.",
  failed: "The provider declined this request.",
  uncertain:
    "Call status is unknown. Check Exotel before starting another call.",
};
export async function api<T>(
  body?: Record<string, unknown>,
  focus?: string,
  page = 0,
  favourites = false,
): Promise<T> {
  const query = new URLSearchParams();
  if (focus) query.set("request", focus);
  if (page) query.set("page", String(page));
  if (favourites) query.set("favourites", "1");
  let r;
  try {
    r = await fetch(
      "/api/enquiries" + (query.size ? "?" + query.toString() : ""),
      {
        method: body ? "POST" : "GET",
        cache: "no-store",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(15000),
      },
    );
  } catch {
    throw new Error(
      body?.action === "call"
        ? errors.uncertain
        : "Connection interrupted. Refresh to check the latest status.",
    );
  }
  const data = await r.json().catch(() => null);
  if (!r.ok || !data)
    throw new Error(
      errors[data?.error] ??
        (body?.action === "call"
          ? errors.uncertain
          : "Account service unavailable. Try again later."),
    );
  return data;
}
