import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getTrash } from "@/lib/admin/admin.server";
import { isAdmin } from "@/utils/auth";
import { arrangementHref, manuscriptHref, spexName, versionEditHref } from "@/utils/links";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { EmptyTrashButton, TrashActions } from "./trash.client";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";

/**
 * What is in the trash: manuscripts and arrangements (with their versions), and versions and files trashed on their own.
 * Files stay until an admin empties the trash or deletes an item.
 */
export default async function TrashPage() {
  return withPolicyPage(Policies.editor.requireEditor, async (authz) => {
    const t = await getTranslations("Trash");
    const trash = await getTrash();
    const admin = isAdmin(authz.roles);
    const empty =
      !trash || trash.manuscripts.length + trash.arrangements.length + trash.versions.length + trash.files.length === 0;
    const list = "divide-y overflow-hidden rounded-lg border bg-card";
    const row = "link-row flex flex-wrap items-center justify-between gap-2 px-3 py-2";

    return (
      <Page variant="content">
        <PageHeader
          title={t("title")}
          actions={<>{admin && !empty && <EmptyTrashButton />}</>}
        />
        <p className="text-muted-foreground text-sm">{admin ? t("textAdmin") : t("text")}</p>
        {empty ? (
          <DataEmpty
            title={t("none")}
            description={null}
          />
        ) : (
          <>
            {trash.manuscripts.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-lg font-semibold">{t("manuscripts")}</h2>
                <ul className={list}>
                  {trash.manuscripts.map((manuscript) => (
                    <li
                      key={manuscript.id}
                      className={row}
                    >
                      <span>
                        <Link
                          href={manuscriptHref(manuscript.id)}
                          className="row-link font-medium"
                        >
                          {manuscript.title}
                        </Link>
                        <span className="text-muted-foreground text-sm">
                          {" "}
                          · {spexName(manuscript.spex)} · {t("versions", { count: manuscript.versions.length })}
                        </span>
                      </span>
                      <TrashActions
                        kind="MANUSCRIPT"
                        id={manuscript.id}
                        title={manuscript.title}
                        admin={admin}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {trash.arrangements.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-lg font-semibold">{t("arrangements")}</h2>
                <ul className={list}>
                  {trash.arrangements.map((arrangement) => (
                    <li
                      key={arrangement.id}
                      className={row}
                    >
                      <span>
                        <Link
                          href={arrangementHref(arrangement.id)}
                          className="row-link font-medium"
                        >
                          {arrangement.number.title}
                        </Link>
                        <span className="text-muted-foreground text-sm">
                          {" "}
                          · {spexName(arrangement.number.spex)} ·{" "}
                          {t("versions", { count: arrangement.versions.length })}
                        </span>
                      </span>
                      <TrashActions
                        kind="ARRANGEMENT"
                        id={arrangement.id}
                        title={arrangement.number.title}
                        admin={admin}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {trash.versions.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-lg font-semibold">{t("versionsHeading")}</h2>
                <ul className={list}>
                  {trash.versions.map((version) => {
                    const title = version.manuscript?.title ?? version.arrangement?.number.title ?? "";
                    const spex = version.manuscript?.spex ?? version.arrangement?.number.spex;

                    return (
                      <li
                        key={version.id}
                        className={row}
                      >
                        <span>
                          <Link
                            href={versionEditHref(version.id)}
                            className="row-link font-medium"
                          >
                            {title}, {version.label}
                          </Link>
                          <span className="text-muted-foreground text-sm"> · {spexName(spex)}</span>
                        </span>
                        <TrashActions
                          kind="VERSION"
                          id={version.id}
                          title={`${title}, ${version.label}`}
                          admin={admin}
                        />
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            {trash.files.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-lg font-semibold">{t("files")}</h2>
                <ul className={list}>
                  {trash.files.map(({ file, version }) => {
                    const parent = version.manuscript?.title ?? version.arrangement?.number.title ?? "";
                    const spex = version.manuscript?.spex ?? version.arrangement?.number.spex;

                    return (
                      <li
                        key={file.id}
                        className={row}
                      >
                        <span>
                          <Link
                            href={versionEditHref(version.id)}
                            className="row-link font-medium"
                          >
                            {file.title}
                          </Link>
                          <span className="text-muted-foreground text-sm">
                            {" "}
                            · {[`${parent}, ${version.label}`, spexName(spex)].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <TrashActions
                          kind="FILE"
                          id={file.id}
                          title={file.title}
                          admin={admin}
                        />
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </>
        )}
      </Page>
    );
  });
}
