import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ActiveWorkoutView } from "@/components/workout/active-workout-view";
import { getAuthorizedSession } from "@/lib/session";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function WorkoutPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getAuthorizedSession();
  if (!session) {
    redirect("/sign-in");
  }

  const { id } = await params;
  const store = getStore();
  const [workoutData, preferences] = await Promise.all([
    store.getWorkoutWithHistory(session.user.id, id),
    store.getPreferences(session.user.id),
  ]);

  if (!workoutData) {
    notFound();
  }

  return (
    <AppShell
      userName={session.user.name}
      userEmail={session.user.email}
      isDemo={session.isDemo}
    >
      <ActiveWorkoutView
        initialData={workoutData}
        weightUnit={preferences.weightUnit}
        defaultRestSeconds={preferences.defaultRestSeconds}
      />
    </AppShell>
  );
}
