import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { SettingsView } from "@/components/settings/settings-view";
import { getAuthorizedSession } from "@/lib/session";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getAuthorizedSession();
  if (!session) {
    redirect("/sign-in");
  }

  const store = getStore();
  const [preferences, goals, allowedEmails] = await Promise.all([
    store.getPreferences(session.user.id),
    store.listGoals(session.user.id),
    session.isAdmin ? store.listAllowedEmails() : Promise.resolve([]),
  ]);

  return (
    <AppShell
      userName={session.user.name}
      userEmail={session.user.email}
      isDemo={session.isDemo}
    >
      <SettingsView
        userName={session.user.name}
        userEmail={session.user.email}
        isAdmin={session.isAdmin}
        isDemo={session.isDemo}
        initialPreferences={preferences}
        initialGoals={goals}
        initialAllowedEmails={allowedEmails}
      />
    </AppShell>
  );
}
