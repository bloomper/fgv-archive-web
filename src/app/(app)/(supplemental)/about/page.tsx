import { connection } from "next/server";
import { AboutPage } from "@bloomper/fgv-web-ui/shell/about-page";

export default async function Page() {
  await connection();

  return <AboutPage feedbackEmail={process.env.FEEDBACK_EMAIL ?? ""} />;
}
