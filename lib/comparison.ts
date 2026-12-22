import type { Answers, Item, Preferences } from "./enquiries";

// Only requested, explicitly confirmed criteria earn points.
export function requirementMatches(item: Item, p: Preferences) {
  const a: Answers = item.browser
    ? item.browser.answers || {}
    : item.answers || {};
  const checks: (keyof Answers)[] = ["emergency"];
  if (p.specialty && !["Not sure", "Other"].includes(p.specialty))
    checks.push("capability");
  if (p.bed && !["Not sure", "ANY"].includes(p.bed)) checks.push("bed");
  for (const [support, key] of [
    ["Ventilator support", "ventilator"],
    ["Oxygen support", "oxygen"],
    ["Blood availability", "blood"],
  ] as const)
    if (p.support?.includes(support)) checks.push(key);
  const clinical = [...checks];
  if (p.coverage && !["No health insurance", "Not sure"].includes(p.coverage))
    checks.push("scheme", "cashless");
  let matched = checks.filter((k) => a[k] === "yes").length;
  let unknown = checks.filter((k) => a[k] !== "yes" && a[k] !== "no").length;
  const budget =
    p.budget && p.budget !== "unlimited" ? Number(p.budget) : undefined;
  const budgetApplies =
    budget !== undefined &&
    Number.isFinite(budget) &&
    item.hospitalType !== "Government";
  if (budgetApplies) {
    const range = item.browser?.range;
    if (typeof a.deposit === "number") matched += Number(a.deposit <= budget);
    else if (range && range.max <= budget) matched++;
    else if (!range || range.min <= budget) unknown++;
  }
  return {
    matched,
    total: checks.length + Number(budgetApplies),
    unknown,
    unavailable: clinical.some((k) => a[k] === "no"),
    finished: item.browser ? item.browser.state === "done" : !!item.answers,
  };
}

export function leadingMatch(items: Item[], p: Preferences) {
  const scores = items.map((item) => ({
    id: item.id,
    ...requirementMatches(item, p),
  }));
  if (scores.length < 2 || scores.some((s) => !s.finished)) return undefined;
  const eligible = scores
    .filter((s) => s.matched > 0)
    .sort((a, b) => b.matched - a.matched);
  if (!eligible.length || eligible[0].matched === eligible[1]?.matched)
    return undefined;
  if (eligible[0].unavailable) return undefined;
  return eligible[0].id;
}

// Completed replies only. Keep existing ranks visible while a newly added
// branch is being contacted; never rank a missing/failed answer as a match.
export function rankedMatches(items: Item[], p: Preferences) {
  const completed = items
    .map((item) => ({ id: item.id, ...requirementMatches(item, p) }))
    .filter((s) => s.finished);
  if (completed.length < 2)
    return new Map<string, { rank: number; tied: boolean }>();
  const eligible = completed
    .filter((s) => s.matched > 0 && !s.unavailable)
    .sort((a, b) => b.matched - a.matched);
  const result = new Map<string, { rank: number; tied: boolean }>();
  let rank = 0,
    previous = -1;
  for (const score of eligible) {
    if (score.matched !== previous) {
      rank++;
      previous = score.matched;
    }
    result.set(score.id, {
      rank,
      tied: eligible.filter((s) => s.matched === score.matched).length > 1,
    });
  }
  return result;
}
