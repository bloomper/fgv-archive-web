import { connection } from "next/server";
import { SupportPage } from "@bloomper/fgv-web-ui/shell/support-page";

export default async function Page() {
  await connection();

  return <SupportPage supportEmail={process.env.SUPPORT_EMAIL ?? ""} />;
}
