import { redirect } from "next/navigation";

export default function DashboardPlaybooksRedirectPage() {
  redirect("/dashboard/schedule");
}
