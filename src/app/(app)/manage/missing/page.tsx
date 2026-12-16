import { getTranslations } from "next-intl/server";
import {
  FilterBar,
  FilterChoice,
  FilterReset,
  FilterSearch,
  FilterSelect,
} from "@bloomper/fgv-web-ui/shell/url-filters";
import { getMissing } from "@/lib/archive/archive.server";
import { spexName } from "@/utils/links";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { MissingArrangementList, MissingManuscriptList } from "./missing-lists";
import { type MissingSearch, parseMissingSearch, SHOW_UNPUBLISHED } from "./missing";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";

/**
 * The material still to hunt down: original spex without a manuscript, and numbers without an arrangement grouped by
 * spex, newest spex first. Either what has none at all (the default) or, with `show=unpublished`, also what has only
 * unpublished versions, which links to it instead of offering to create it. Narrowed by category, spex and title.
 */
export default async function MissingPage({ searchParams }: { searchParams: Promise<MissingSearch> }) {
  return withPolicyPage(Policies.editor.requireEditor, async () => {
    const t = await getTranslations("Missing");
    const filter = parseMissingSearch(await searchParams);
    const data = await getMissing(filter);

    return (
      <Page variant="content">
        <PageHeader
          title={t("title")}
          description={t("text")}
        />
        <FilterBar
          label={t("filters")}
          values={{
            show: filter.unpublished ? SHOW_UNPUBLISHED : undefined,
            category: filter.categoryId ?? undefined,
            spex: filter.spexId ?? undefined,
            q: filter.q ?? undefined,
          }}
        >
          <FilterChoice
            name="show"
            label={t("show")}
            options={[
              { value: "none", label: t("showNone") },
              { value: SHOW_UNPUBLISHED, label: t("showUnpublished") },
            ]}
          />
          <FilterSelect
            name="category"
            label={t("category")}
            allLabel={t("allCategories")}
            options={data?.categories.map((item) => ({ value: item.id, label: item.name })) ?? []}
            clears={["spex"]}
          />
          <FilterSelect
            name="spex"
            label={t("spex")}
            allLabel={t("allSpex")}
            options={data?.spexOptions.map((spex) => ({ value: spex.id, label: spexName(spex) })) ?? []}
          />
          <FilterSearch
            name="q"
            label={t("search")}
          />
          <FilterReset
            names={["category", "spex", "q"]}
            label={t("reset")}
          />
        </FilterBar>
        <p className="text-muted-foreground text-sm">{filter.unpublished ? t("aboutUnpublished") : t("aboutNone")}</p>
        <div className="grid gap-6 lg:grid-cols-2">
          <section
            className="space-y-2"
            aria-labelledby="missing-manuscripts"
          >
            <h2
              id="missing-manuscripts"
              className="text-lg font-semibold"
            >
              {t("manuscripts", { count: data?.missingManuscripts.length ?? 0 })}
            </h2>
            <MissingManuscriptList spex={data?.missingManuscripts ?? []} />
          </section>
          <section
            className="space-y-2"
            aria-labelledby="missing-arrangements"
          >
            <h2
              id="missing-arrangements"
              className="text-lg font-semibold"
            >
              {t("arrangements", { count: data?.missingArrangements.length ?? 0 })}
            </h2>
            <MissingArrangementList numbers={data?.missingArrangements ?? []} />
          </section>
        </div>
      </Page>
    );
  });
}
