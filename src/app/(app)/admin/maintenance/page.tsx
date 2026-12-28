import { getTranslations } from "next-intl/server";
import { Badge } from "@bloomper/fgv-web-ui/ui/badge";
import { getMaintenanceJobs, getSpexipediaSync } from "@/lib/admin/admin.server";
import { formatInstant } from "@/utils/format";
import { Policies } from "@/utils/policy.server";
import { withPolicyPage } from "@/utils/route.server";
import { runMaintenanceJobAction } from "../actions.server";
import { RefreshWhileRunning } from "./refresh-while-running.client";
import { RunJobButton } from "@bloomper/fgv-web-ui/shell/run-job-button";
import { SpexipediaSyncStatus } from "@bloomper/fgv-web-ui/shell/spexipedia-sync-status";
import { Page, PageHeader } from "@bloomper/fgv-web-ui/shell/page-header";

/**
 * The scheduled maintenance jobs, with their schedules and latest runs, and a button to run each now.
 */
export default async function MaintenancePage() {
  return withPolicyPage(Policies.admin.requireAdmin, async () => {
    const t = await getTranslations("AdminMaintenance");
    const [jobs, sync] = await Promise.all([getMaintenanceJobs(), getSpexipediaSync()]);

    return (
      <Page variant="content">
        <PageHeader
          title={t("title")}
          description={t("text")}
        />
        <RefreshWhileRunning running={jobs.some((job) => job.running)} />
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {jobs.map((job) => (
            <li
              key={job.job}
              className="flex flex-col gap-3 rounded-lg border p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-medium">{t(`jobs.${job.job}.title`)}</h2>
                {job.running && <Badge variant="secondary">{t("running")}</Badge>}
              </div>
              <p className="text-muted-foreground text-sm">{t(`jobs.${job.job}.description`)}</p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
                <dt className="text-muted-foreground">{t("schedule")}</dt>
                <dd>{job.schedule ? <code className="text-xs">{job.schedule}</code> : t("notScheduled")}</dd>
                <dt className="text-muted-foreground">{t("lastRun")}</dt>
                <dd className={job.lastSucceeded === false ? "text-destructive" : undefined}>
                  {!job.lastStartedAt
                    ? t("neverRun")
                    : job.lastSucceeded === false
                      ? t("failed", { at: formatInstant(job.lastStartedAt) ?? "" })
                      : job.lastSucceeded
                        ? t("succeeded", { at: formatInstant(job.lastFinishedAt ?? job.lastStartedAt) ?? "" })
                        : t("startedAt", { at: formatInstant(job.lastStartedAt) ?? "" })}
                </dd>
              </dl>
              <div className="mt-auto">
                <RunJobButton
                  job={job.job}
                  title={t(`jobs.${job.job}.title`)}
                  run={runMaintenanceJobAction}
                  running={job.running}
                />
              </div>
            </li>
          ))}
        </ul>
        <SpexipediaSyncStatus sync={sync} />
      </Page>
    );
  });
}
