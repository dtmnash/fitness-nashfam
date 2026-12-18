import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { TodayDashboard } from "@/components/dashboard/today-dashboard";
import { formatLocalDate } from "@/lib/fitness-utils";
import { getAuthorizedSession } from "@/lib/session";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getAuthorizedSession();
  if (!session) {
    redirect("/sign-in");
  }

  const today = formatLocalDate();
  const dashboard = await getStore().getDashboard(session.user.id, today);

  return (
    <AppShell
      userName={session.user.name}
      userEmail={session.user.email}
      isDemo={session.isDemo}
    >
      <TodayDashboard initialData={dashboard} />
    </AppShell>
  );
}
