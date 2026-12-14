import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { FilterBar, FilterReset, FilterSearch, FilterSelect, FilterToggle } from "@/components/url-filters.client";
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
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {list.map((spex) => (
              <li
                key={spex.id}
                className="min-w-0 space-y-1.5"
              >
                <SpexTile
                  spex={spex}
                  t={t}
                />
                {spex.revivals.length > 0 && (
                  <ul
                    className="flex flex-wrap gap-1"
                    aria-label={t("revivals")}
                  >
                    {spex.revivals.map((revival) => (
                      <li key={revival.id}>
                        <Link
                          href={spexHref(revival.id)}
                          title={counts(revival, t)}
                          className="hover:bg-accent focus-visible:ring-ring inline-flex rounded-full border px-2 py-0.5 text-xs tabular-nums focus-visible:ring-2 focus-visible:outline-none"
                        >
                          {t("revivalYear", { year: revival.year ?? "" })}
                        </Link>
                      </li>
                    ))}
                  </ul>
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

/**
 * An original as a tile: its poster from Spexipedia (its title in place of one without), title and year, category and
 * what the archive has of it and its revivals.
 */
function SpexTile({
  spex,
  t,
}: {
  spex: Counted & {
    id: string;
    title?: string | null;
    year?: number | null;
    categoryName?: string | null;
    posterUrl?: string | null;
  };
  t: Translate;
}) {
  const empty = spex.manuscriptCount + spex.arrangementCount === 0;

  return (
    <Link
      href={spexHref(spex.id)}
      className="group block space-y-1 focus-visible:outline-none"
    >
      <span className="bg-muted group-focus-visible:ring-ring block aspect-[3/4] overflow-hidden rounded-lg border group-focus-visible:ring-2">
        {spex.posterUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- a public poster in Spexipedia
          <img
            src={spex.posterUrl}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform group-hover:scale-105"
          />
        ) : (
          <span
            aria-hidden
            className="text-muted-foreground flex h-full items-center justify-center p-2 text-center text-sm font-semibold"
          >
            {spex.title}
          </span>
        )}
      </span>
      <span className="line-clamp-2 block text-sm leading-tight font-medium group-hover:underline">
        {spex.title} <span className="text-muted-foreground font-normal tabular-nums">{spex.year}</span>
      </span>
      {spex.categoryName && <span className="text-muted-foreground block text-xs">{spex.categoryName}</span>}
      <span className={empty ? "text-muted-foreground block text-xs italic" : "text-muted-foreground block text-xs"}>
        {counts(spex, t)}
      </span>
    </Link>
  );
}
