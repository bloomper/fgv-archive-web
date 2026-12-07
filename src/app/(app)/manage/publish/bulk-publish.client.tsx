"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Eye } from "lucide-react";
import { Badge } from "@bloomper/fgv-web-ui/ui/badge";
import { Button } from "@bloomper/fgv-web-ui/ui/button";
import { Checkbox } from "@bloomper/fgv-web-ui/ui/checkbox";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { useDialogs } from "@bloomper/fgv-web-ui/shell/dialogs";
import { publishVersionsAction } from "@/app/(app)/manage/actions.server";
import type { MaterialKind } from "@/gql/graphql";

export type PublishItem = { id: string; href: string; label: string; detail?: string | null; restricted: boolean };

/**
 * Unpublished versions of documents and of arrangements, each list with checkboxes to publish the selected ones, or
 * all of them, after a confirmation.
 */
export function BulkPublish({ documents, arrangements }: { documents: PublishItem[]; arrangements: PublishItem[] }) {
  const t = useTranslations("BulkPublish");

  if (documents.length === 0 && arrangements.length === 0) {
    return (
      <DataEmpty
        title={t("none")}
        description={null}
      />
    );
  }
  return (
    <div className="space-y-8">
      {documents.length > 0 && (
        <PublishList
          title={t("documents")}
          kind="MANUSCRIPT"
          items={documents}
        />
      )}
      {arrangements.length > 0 && (
        <PublishList
          title={t("arrangements")}
          kind="ARRANGEMENT"
          items={arrangements}
        />
      )}
    </div>
  );
}

function PublishList({ title, kind, items }: { title: string; kind: MaterialKind; items: PublishItem[] }) {
  const t = useTranslations("BulkPublish");
  const router = useRouter();
  const { confirm } = useDialogs();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Only what is still listed counts: a refresh leaves out what was published
  const chosen = items.filter((item) => selected.has(item.id)).map((item) => item.id);
  const allSelected = chosen.length === items.length;

  const run = async (ids: string[] | null, question: string) => {
    if (
      await confirm({
        title: question,
        description: t("confirmText"),
        confirmLabel: t("publish"),
      })
    ) {
      startTransition(async () => {
        const result = await publishVersionsAction(ids, kind);

        if (result.ok) {
          toast.success(t("published", { count: result.data }));
          setSelected(new Set());
          router.refresh();
        } else {
          toast.error(result.message);
        }
      });
    }
  };

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">
          {title} <span className="text-muted-foreground text-sm tabular-nums">{items.length}</span>
        </h2>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || chosen.length === 0}
          onClick={() => run(chosen, t("confirmSelected", { count: chosen.length }))}
        >
          <Eye aria-hidden /> {t("publishSelected", { count: chosen.length })}
        </Button>
        <Button
          size="sm"
          disabled={pending}
          onClick={() => run(null, t("confirmAll", { count: items.length }))}
        >
          <Eye aria-hidden /> {t("publishAll", { count: items.length })}
        </Button>
      </div>
      <ul className="bg-card max-h-[36rem] divide-y overflow-y-auto rounded-lg border text-sm">
        <li className="flex items-center gap-3 px-3 py-2">
          <label className="text-muted-foreground flex items-center gap-2">
            <Checkbox
              checked={allSelected}
              indeterminate={!allSelected && chosen.length > 0}
              onCheckedChange={(checked) => setSelected(new Set(checked ? items.map((item) => item.id) : []))}
            />
            {t("selectAll")}
          </label>
        </li>
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center gap-3 px-3 py-2"
          >
            <Checkbox
              aria-label={t("select", { label: item.label })}
              checked={selected.has(item.id)}
              onCheckedChange={(checked) =>
                setSelected((current) => {
                  const next = new Set(current);

                  if (checked) {
                    next.add(item.id);
                  } else {
                    next.delete(item.id);
                  }
                  return next;
                })
              }
            />
            <Link
              href={item.href}
              className="hover:text-link font-medium"
            >
              {item.label}
            </Link>
            {item.restricted && <Badge variant="outline">{t("restricted")}</Badge>}
            {item.detail && <span className="text-muted-foreground text-xs">{item.detail}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
