import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, FilePlus } from "lucide-react";
import { Badge } from "@bloomper/fgv-web-ui/ui/badge";
import { buttonVariants } from "@bloomper/fgv-web-ui/ui/button";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { FilterBar, FilterReset, FilterSearch, FilterSelect } from "@bloomper/fgv-web-ui/shell/url-filters";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";
import { SpexTile } from "@/components/archive/spex-tile";
import { getDocumentKinds, getKindDocuments } from "@/lib/archive/archive.server";
import { isEditor } from "@/utils/auth";
import { documentFilterOptions, filterDocumentGroups, groupBySpex, kindIcon } from "@/utils/document-kinds";
import { ID } from "@/utils/filters";
import { documentsHref, manuscriptHref, newDocumentHref, spexHref, spexName } from "@/utils/links";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";

/** The address' value of `spex` for FGV's own documents, of no spex. */
const OWN = "own";

type Search = { spex?: string; q?: string; category?: string; year?: string };

/**
 * The documents of a kind. First the spex that have any, as their posters with how many each has, newest spex first
 * and FGV's own, of no spex, last; the filters narrow them by the spex' category and year, and a search by the spex' or
 * the documents' titles and authors, as on the spex list. Choosing
 * one (`?spex=<id>`, or `?spex=own`) shows its documents; with a search, a spex with a single hit leads straight to it.
 */
export default async function DocumentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ kindId: string }>;
  searchParams: Promise<Search>;
}) {
  return withPolicyPage(Policies.app.requireAccess, async (authz) => {
    const { kindId } = await params;
    const search = await searchParams;
    const [kinds, documents] = ID.test(kindId)
      ? await Promise.all([getDocumentKinds(true), getKindDocuments(kindId)])
      : [[], []];
    const kind = kinds.find((candidate) => candidate.id === kindId);

    if (!kind) {
      notFound();
    }

    const t = await getTranslations("DocumentsPage");
    const editor = isEditor(authz.roles);
    const groups = groupBySpex(documents);
    const Icon = kindIcon(kind);
    const chosen = search.spex ? groups.find((group) => (group.spex?.id ?? OWN) === search.spex) : undefined;
    const newDocument =
      editor && !kind.retired ? (
        <Link
          href={newDocumentHref({ kindId: kind.id, spexId: chosen?.spex?.id })}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <FilePlus /> {t("new")}
        </Link>
      ) : null;
    const retired = kind.retired && <Badge variant="secondary">{t("retired")}</Badge>;

    if (chosen) {
      return (
        <Page variant="content">
          <PageHeader
            eyebrow={
              <Link
                href={documentsHref(kind.id)}
                className="hover:text-link inline-flex items-center gap-1"
              >
                <ArrowLeft className="size-4" /> {t("back", { kind: kind.name })}
              </Link>
            }
            title={chosen.spex ? spexName(chosen.spex) : t("own")}
            badges={retired}
            description={t("count", { count: chosen.documents.length })}
            actions={
              <>
                {chosen.spex && (
                  <Link
                    href={spexHref(chosen.spex.id)}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    {t("toSpex")}
                  </Link>
                )}
                {newDocument}
              </>
            }
          />
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            {chosen.spex?.posterUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- a public poster in Spexipedia
              <img
                src={chosen.spex.posterUrl}
                alt=""
                className="w-24 shrink-0 rounded-lg border shadow-sm sm:w-32"
              />
            )}
            <ul
              aria-label={kind.name}
              className="bg-card min-w-0 flex-1 divide-y overflow-hidden rounded-lg border"
            >
              {chosen.documents.map((document) => (
                <li
                  key={document.id}
                  className="link-row px-3 py-2"
                >
                  <Link
                    href={manuscriptHref(document.id)}
                    className="row-link flex items-center gap-2 font-medium"
                  >
                    <Icon
                      className="text-link size-4 shrink-0"
                      aria-hidden
                    />{" "}
                    {document.title}
                    {document.trashed && <Badge variant="destructive">{t("trashed")}</Badge>}
                  </Link>
                  {document.authors && <p className="text-muted-foreground text-sm">{document.authors}</p>}
                </li>
              ))}
            </ul>
          </div>
        </Page>
      );
    }

    const q = search.q?.trim().slice(0, 100) || null;
    const categoryId = search.category && ID.test(search.category) ? search.category : null;
    const year = /^\d{4}$/.test(search.year ?? "") ? Number(search.year) : null;
    const options = documentFilterOptions(groups);
    const shown = filterDocumentGroups(groups, { q, categoryId, year });

    return (
      <Page variant="content">
        <PageHeader
          title={kind.name}
          badges={retired}
          description={t("count", { count: documents.length })}
          actions={newDocument}
        />
        {groups.length > 0 && (
          <FilterBar
            label={t("filters")}
            values={{
              q: q ?? undefined,
              category: categoryId ?? undefined,
              year: year ? String(year) : undefined,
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
              options={options.categories}
            />
            <FilterSelect
              name="year"
              label={t("year")}
              allLabel={t("allYears")}
              options={options.years}
            />
            <FilterReset
              names={["q", "category", "year"]}
              label={t("reset")}
            />
          </FilterBar>
        )}
        {shown.length === 0 ? (
          <DataEmpty
            title={groups.length === 0 ? t("none") : t("noMatches")}
            description={null}
            icon={Icon}
          />
        ) : (
          <ul
            aria-label={t("spex")}
            className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6"
          >
            {shown.map((group) => {
              const single = q && group.documents.length === 1 ? group.documents[0] : null;

              return (
                <li
                  key={group.spex?.id ?? OWN}
                  className="min-w-0"
                >
                  <SpexTile
                    href={
                      single
                        ? manuscriptHref(single.id)
                        : `${documentsHref(kind.id)}?spex=${encodeURIComponent(group.spex?.id ?? OWN)}`
                    }
                    title={group.spex?.title ?? t("own")}
                    year={group.spex?.year}
                    posterUrl={group.spex?.posterUrl}
                    icon={group.spex ? undefined : Icon}
                    count={group.documents.length}
                    countLabel={t("count", { count: group.documents.length })}
                  >
                    {group.spex?.categoryName && (
                      <span className="text-muted-foreground block text-xs">
                        {group.spex.revival
                          ? t("revival", { category: group.spex.categoryName })
                          : group.spex.categoryName}
                      </span>
                    )}
                    {q && (
                      <span className="text-muted-foreground line-clamp-2 block text-xs">
                        {group.documents.map((document) => document.title).join(" · ")}
                      </span>
                    )}
                  </SpexTile>
                </li>
              );
            })}
          </ul>
        )}
      </Page>
    );
  });
}
