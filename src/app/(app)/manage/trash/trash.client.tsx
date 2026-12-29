"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Trash2, Undo2 } from "lucide-react";
import { Button } from "@bloomper/fgv-web-ui/ui/button";
import { useDialogs } from "@bloomper/fgv-web-ui/shell/dialogs";
import type { ActionResult } from "@/lib/graphql.server";
import {
  deleteFileAction,
  deleteParentAction,
  deleteVersionAction,
  emptyTrashAction,
  trashFileAction,
  trashParentAction,
  trashVersionAction,
} from "@/app/(app)/manage/actions.server";

type Kind = "MANUSCRIPT" | "ARRANGEMENT" | "VERSION" | "FILE";

function restore(kind: Kind, id: string) {
  switch (kind) {
    case "VERSION":
      return trashVersionAction(id, false);
    case "FILE":
      return trashFileAction(id, false);
    default:
      return trashParentAction(kind, id, false);
  }
}

function deleteForGood(kind: Kind, id: string) {
  switch (kind) {
    case "VERSION":
      return deleteVersionAction(id);
    case "FILE":
      return deleteFileAction(id);
    default:
      return deleteParentAction(kind, id);
  }
}

/**
 * Restores an item from the trash; admins also delete it for good, with its files.
 */
export function TrashActions({ kind, id, title, admin }: { kind: Kind; id: string; title: string; admin: boolean }) {
  const t = useTranslations("Trash");
  const router = useRouter();
  const dialogs = useDialogs();
  const [pending, startTransition] = useTransition();
  const run = (work: () => Promise<ActionResult<unknown>>, done: string) =>
    startTransition(async () => {
      const result = await work();

      if (result.ok) {
        toast.success(done);
        router.refresh();
      } else {
        toast.error(result.message);
      }
    });

  return (
    <span className="flex gap-1">
      <Button
        size="xs"
        variant="outline"
        disabled={pending}
        aria-label={t("restoreOf", { title })}
        onClick={() => run(() => restore(kind, id), t("restored"))}
      >
        <Undo2 /> {t("restore")}
      </Button>
      {admin && (
        <Button
          size="xs"
          variant="destructive"
          disabled={pending}
          aria-label={t("deleteOf", { title })}
          onClick={async () => {
            if (
              await dialogs.confirm({
                title: t("deleteTitle", { title }),
                description: t(kind === "FILE" ? "deleteFileText" : "deleteText"),
                confirmLabel: t("delete"),
                destructive: true,
              })
            ) {
              run(() => deleteForGood(kind, id), t("deleted"));
            }
          }}
        >
          <Trash2 /> {t("delete")}
        </Button>
      )}
    </span>
  );
}

export function EmptyTrashButton() {
  const t = useTranslations("Trash");
  const router = useRouter();
  const dialogs = useDialogs();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="destructive"
      disabled={pending}
      onClick={async () => {
        if (
          await dialogs.confirm({
            title: t("emptyTitle"),
            description: t("emptyText"),
            confirmLabel: t("empty"),
            destructive: true,
          })
        ) {
          startTransition(async () => {
            const result = await emptyTrashAction();

            if (result.ok) {
              toast.success(t("emptied"));
              router.refresh();
            } else {
              toast.error(result.message);
            }
          });
        }
      }}
    >
      <Trash2 /> {t("empty")}
    </Button>
  );
}
