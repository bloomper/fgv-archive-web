import { getTranslations } from "next-intl/server";
import { getUnpublishedVersions } from "@/lib/archive/editing.server";
import { spexName, versionEditHref } from "@/utils/links";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { BulkPublish, type PublishItem } from "./bulk-publish.client";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";

/**
 * Unpublished versions of documents and arrangements outside the trash, with files or of a book (the server leaves the
 * others out), to publish several or all at once, e.g. after a migration. A document or an arrangement is shown once it has a published version, so versions are what is
 * published.
 */
export default async function BulkPublishPage() {
  return withPolicyPage(Policies.editor.requireEditor, async () => {
    const t = await getTranslations("BulkPublish");
    const versions = (await getUnpublishedVersions()) ?? [];
    const documents: PublishItem[] = [];
    const arrangements: PublishItem[] = [];

    for (const version of versions) {
      if (version.manuscript) {
        documents.push({
          id: version.id,
          href: versionEditHref(version.id),
          label: `${version.manuscript.title}, ${version.label}`,
          detail: [version.manuscript.kind.name, spexName(version.manuscript.spex)].filter(Boolean).join(" · "),
          restricted: version.restricted,
        });
      } else if (version.arrangement) {
        arrangements.push({
          id: version.id,
          href: versionEditHref(version.id),
          label: `${version.arrangement.number.title}, ${version.label}`,
          detail: spexName(version.arrangement.number.spex),
          restricted: version.restricted,
        });
      }
    }

    return (
      <Page
        variant="content"
        className="max-w-4xl"
      >
        <PageHeader
          title={t("title")}
          description={t("description")}
        />
        <BulkPublish
          documents={documents}
          arrangements={arrangements}
        />
      </Page>
    );
  });
}
