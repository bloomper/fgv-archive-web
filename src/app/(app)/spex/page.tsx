import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Badge } from "@bloomper/fgv-web-ui/ui/badge";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { SpexTile } from "@/components/archive/spex-tile";
import {
  FilterBar,
  FilterReset,
  FilterSearch,
  FilterSelect,
  FilterToggle,
} from "@bloomper/fgv-web-ui/shell/url-filters";
import { getBrowse, getSpexList } from "@/lib/archive/archive.server";
import { ID } from "@/utils/filters";
import { spexHref } from "@/utils/links";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";

type Search = { category?: string; year?: string; q?: string; material?: string };

/**
 * The spex, newest first, each original with its revivals, narrowed by category, year, text, or to those with material.
 */
export default async function SpexListPage({ searchParams }: { searchParams: Promise<Search> }) {
  return withPolicyPage(Policies.app.requireAccess, async () => {
    const t = await getTranslations("SpexList");
    const search = await searchParams;
    const categoryId = search.category && ID.test(search.category) ? search.category : null;
    const year = /^\d{4}$/.test(search.year ?? "") ? Number(search.year) : null;
    const q = search.q?.trim().slice(0, 100) || null;
    const withMaterial = search.material === "1";
    const [browse, list] = await Promise.all([
      getBrowse(),
      getSpexList({ categoryId, year, q, withMaterial: withMaterial || null }),
    ]);

    return (
      <Page variant="content">
        <PageHeader title={t("title")} />
        <FilterBar
          label={t("filters")}
          values={{
            q: q ?? undefined,
            category: categoryId ?? undefined,
            year: year ? String(year) : undefined,
            material: withMaterial ? "1" : undefined,
          }}
        >
          <FilterSearch
            name="q"
            label={t("search")}
          />
          <FilterSelect
            name="category"
            label={t("category")}
            allLabel={t("allCategories")}
            options={browse?.categories.map((category) => ({ value: category.id, label: category.name })) ?? []}
          />
          <FilterSelect
            name="year"
            label={t("year")}
            allLabel={t("allYears")}
            options={browse?.years.map((value) => ({ value: String(value), label: String(value) })) ?? []}
          />
          <FilterToggle
            name="material"
            label={t("withMaterial")}
          />
          <FilterReset
            names={["q", "category", "year", "material"]}
            label={t("reset")}
          />
        </FilterBar>

        {list.length === 0 ? (
          <DataEmpty
            title={t("none")}
            description={t("noneText")}
          />
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6">
            {list.map((spex) => (
              <li
                key={spex.id}
                className="min-w-0 space-y-1.5"
              >
                <SpexTile
                  href={spexHref(spex.id)}
                  title={spex.title ?? ""}
                  year={spex.year}
                  posterUrl={spex.posterUrl}
                >
                  {spex.categoryName && (
                    <span className="text-muted-foreground block text-xs">{spex.categoryName}</span>
                  )}
                  <Counts
                    spex={spex}
                    t={t}
                  />
                </SpexTile>
                {spex.revivals.length > 0 && (
                  // The rule at the side holds the heading and the years together, apart from the original's own lines
                  <div className="border-primary/50 mt-2 space-y-1 border-l-2 pl-2">
                    <p
                      aria-hidden
                      className="text-xs font-medium"
                    >
                      {t("revivals")}
                    </p>
                    <ul
                      className="flex flex-wrap gap-1"
                      aria-label={t("revivals")}
                    >
                      {spex.revivals.map((revival) => (
                        <li key={revival.id}>
                          <Badge
                            variant="outline"
                            className="tabular-nums"
                            render={
                              <Link
                                href={spexHref(revival.id)}
                                title={counts(revival, t)}
                                aria-label={t("revivalYear", { year: revival.year ?? "" })}
                              />
                            }
                          >
                            {revival.year}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Page>
    );
  });
}

type Translate = Awaited<ReturnType<typeof getTranslations<"SpexList">>>;
type Counted = { manuscriptCount: number; arrangementCount: number };

/** What the archive has of the spex, or that it has nothing. */
const counts = (spex: Counted, t: Translate) =>
  spex.manuscriptCount + spex.arrangementCount === 0
    ? t("noMaterial")
    : t("counts", { manuscripts: spex.manuscriptCount, arrangements: spex.arrangementCount });

/** What the archive has of the spex, or, in italics, that it has nothing. */
function Counts({ spex, t }: { spex: Counted; t: Translate }) {
  const empty = spex.manuscriptCount + spex.arrangementCount === 0;

  return (
    <span className={empty ? "text-muted-foreground block text-xs italic" : "text-muted-foreground block text-xs"}>
      {counts(spex, t)}
    </span>
  );
}
