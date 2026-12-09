import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronRight, EyeOff } from "lucide-react";
import { CreateArrangementButton } from "@/components/archive/create-buttons.client";
import type { MissingQuery } from "@/gql/graphql";
import { arrangementHref, manuscriptHref, spexHref, spexName } from "@/utils/links";
import { groupBySpex } from "./missing";

/** More groups than this start folded, so that the spex and their counts are seen first. */
const OPEN_GROUPS = 5;

/** Marks what has a manuscript or an arrangement, but no published version of it. */
function UnpublishedMark({ label }: { label: string }) {
  return (
    <EyeOff
      className="text-muted-foreground size-3.5 shrink-0"
      role="img"
      aria-label={label}
    >
      <title>{label}</title>
    </EyeOff>
  );
}

/**
 * Original spex without a manuscript: a link to add one, or, for a spex whose manuscripts are all unpublished, links to
 * them.
 */
export function MissingManuscriptList({ spex }: { spex: MissingQuery["missingManuscripts"] }) {
  const t = useTranslations("Missing");

  return (
    <ul className="bg-card divide-y overflow-hidden rounded-lg border">
      {spex.map((item) => (
        <li
          key={item.id}
          className="link-row flex flex-wrap items-center justify-between gap-2 px-3 py-2"
        >
          <Link
            href={spexHref(item.id)}
            className="row-link"
          >
            {spexName(item)}
          </Link>
          <span className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
            {item.categoryName}
            {item.manuscripts.length > 0 ? (
              item.manuscripts.map((manuscript) => (
                <Link
                  key={manuscript.id}
                  href={manuscriptHref(manuscript.id)}
                  className="text-link hover:text-link/80 inline-flex items-center gap-1"
                >
                  <UnpublishedMark label={t("unpublished")} />
                  {manuscript.title}
                </Link>
              ))
            ) : (
              <Link
                href={`/manage/manuscripts/new?spex=${item.id}`}
                className="text-link hover:text-link/80"
              >
                {t("add")}
              </Link>
            )}
          </span>
        </li>
      ))}
      {spex.length === 0 && <li className="text-muted-foreground px-3 py-2 text-sm">{t("none")}</li>}
    </ul>
  );
}

/**
 * Numbers without an arrangement, by spex with a count each: a button to create one, or, for a number whose arrangement
 * is unpublished, a link to it. A number never has more than one arrangement.
 */
export function MissingArrangementList({ numbers }: { numbers: MissingQuery["missingArrangements"] }) {
  const t = useTranslations("Missing");
  const groups = groupBySpex(numbers);

  if (groups.length === 0) {
    return <p className="bg-card text-muted-foreground rounded-lg border px-3 py-2 text-sm">{t("none")}</p>;
  }
  return (
    <div className="bg-card divide-y overflow-hidden rounded-lg border">
      {groups.map(({ spex, numbers: items }) => (
        <details
          key={spex.id}
          open={groups.length <= OPEN_GROUPS}
          className="group"
        >
          <summary className="hover:bg-muted/50 flex cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
            <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-90" />
            <span className="font-medium">{spexName(spex)}</span>
            <span className="text-muted-foreground ml-auto text-xs tabular-nums">
              {t("numberCount", { count: items.length })}
            </span>
          </summary>
          <ul className="divide-y border-t">
            {items.map((number) => (
              <li
                key={number.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 pr-3 pl-9"
              >
                <span>
                  <span className="text-muted-foreground tabular-nums">{number.position}. </span>
                  {number.title}
                </span>
                {number.arrangement ? (
                  <Link
                    href={arrangementHref(number.arrangement.id)}
                    className="text-link hover:text-link/80 inline-flex items-center gap-1 text-xs"
                  >
                    <UnpublishedMark label={t("unpublished")} />
                    {t("openArrangement")}
                  </Link>
                ) : (
                  <CreateArrangementButton
                    numberId={number.id}
                    title={number.title}
                  />
                )}
              </li>
            ))}
            <li className="py-1.5 pr-3 pl-9 text-xs">
              <Link
                href={spexHref(spex.id)}
                className="text-link hover:text-link/80"
              >
                {t("openSpex")}
              </Link>
            </li>
          </ul>
        </details>
      ))}
    </div>
  );
}
