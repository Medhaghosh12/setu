import type { Item } from "./enquiries";
export function followingEnquiry(items: Item[], current: string) {
  const completed = items.find((item) => item.id === current);
  if (completed?.browser?.state !== "done")
    return { status: "waiting" as const };
  const next = items.find((item) => item.id !== current && !item.browser);
  return next
    ? { status: "next" as const, id: next.id }
    : { status: "complete" as const };
}
