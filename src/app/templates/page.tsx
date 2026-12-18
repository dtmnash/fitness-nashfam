import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { TemplatesView } from "@/components/templates/templates-view";
import { getAuthorizedSession } from "@/lib/session";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  const session = await getAuthorizedSession();
  if (!session) {
    redirect("/sign-in");
  }

  const store = getStore();
  const [templates, workouts, suggestions, preferences] = await Promise.all([
    store.listTemplates(session.user.id),
    store.listWorkouts(session.user.id, 15),
    store.getExerciseSuggestions(session.user.id),
    store.getPreferences(session.user.id),
  ]);

  return (
    <AppShell
      userName={session.user.name}
      userEmail={session.user.email}
      isDemo={session.isDemo}
    >
      <TemplatesView
        initialTemplates={templates}
        initialWorkouts={workouts}
        suggestions={suggestions}
        weightUnit={preferences.weightUnit}
      />
    </AppShell>
  );
}
