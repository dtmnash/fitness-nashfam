import { redirect } from "next/navigation";
import { SignInCard } from "@/components/auth/sign-in-card";
import { getAuthConfigStatus, isDemoMode } from "@/lib/config";
import { getAuthorizedSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getAuthorizedSession();
  if (session && !session.isDemo) {
    redirect("/");
  }

  const params = await searchParams;
  const authStatus = getAuthConfigStatus();
  const demo = isDemoMode();

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-10">
      <SignInCard
        errorCode={params.error ?? null}
        authConfigured={authStatus.configured}
        missingEnvVars={authStatus.missingEnvVars}
        isDemo={demo}
      />
    </main>
  );
}
