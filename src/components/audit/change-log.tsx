import type { ComponentProps } from "react";
import { ChangeLog as FgvChangeLog, RecordHistory as FgvRecordHistory } from "@bloomper/fgv-web-ui/shell/change-log";
import { getAuditActors, getAuditLog } from "@/lib/admin/admin.server";

/** The events this application logs, for the filter. */
const AUDIT_ACTIONS = [
  "CREATE",
  "UPDATE",
  "PUBLISH",
  "UNPUBLISH",
  "TRASH",
  "RESTORE",
  "DELETE",
  "SHARE",
  "REVOKE",
] as const;

/** The change log of every FGV application, with this one's changes. */
export function ChangeLog(props: Omit<ComponentProps<typeof FgvChangeLog>, "getLog" | "getActors" | "actions">) {
  return (
    <FgvChangeLog
      getLog={getAuditLog}
      getActors={getAuditActors}
      actions={AUDIT_ACTIONS}
      {...props}
    />
  );
}

/** The latest changes of one record, for its edit page. */
export function RecordHistory(props: Omit<ComponentProps<typeof FgvRecordHistory>, "getLog">) {
  return (
    <FgvRecordHistory
      getLog={getAuditLog}
      {...props}
    />
  );
}
