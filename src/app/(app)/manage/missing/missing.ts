import { ID } from "@/utils/filters";

export type MissingSearch = { category?: string; spex?: string; q?: string; show?: string };

/** `show` in the address: what counts as missing. Without it, what has no manuscript or arrangement at all. */
export const SHOW_UNPUBLISHED = "unpublished";

/**
 * The page's filter from its address: a category, an original spex, text in the title, and whether what has only
 * unpublished versions counts as missing. Anything else is left out.
 */
export function parseMissingSearch(search: MissingSearch) {
  return {
    categoryId: search.category && ID.test(search.category) ? search.category : null,
    spexId: search.spex && ID.test(search.spex) ? search.spex : null,
    q: search.q?.trim().slice(0, 100) || null,
    unpublished: search.show === SHOW_UNPUBLISHED,
  };
}

/**
 * Numbers in groups by spex, in the order they come (the server's: newest spex first, in the order of the show).
 */
export function groupBySpex<N extends { spex: { id: string } }>(numbers: N[]) {
  const groups: { spex: N["spex"]; numbers: N[] }[] = [];
  const byId = new Map<string, N[]>();

  for (const number of numbers) {
    const group = byId.get(number.spex.id);

    if (group) {
      group.push(number);
    } else {
      const created = [number];

      byId.set(number.spex.id, created);
      groups.push({ spex: number.spex, numbers: created });
    }
  }
  return groups;
}
