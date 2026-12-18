import { headers } from "next/headers";
import { ensureSchema } from "@/db/ensure-schema";
import { getAuth } from "@/lib/auth";
import {
  getAuthConfigStatus,
  isAdminEmail,
  isDemoMode,
  normalizeEmail,
} from "@/lib/config";
import { getPostgresStore } from "@/lib/store/postgres-store";

export interface AuthorizedUser {
  id: string;
  email: string;
  name: string;
  image: string | null;
}

export interface AuthorizedSession {
  user: AuthorizedUser;
  isAdmin: boolean;
  isDemo: boolean;
}

export async function getAuthorizedSession(): Promise<AuthorizedSession | null> {
  if (isDemoMode()) {
    return {
      user: {
        id: "demo-user",
        email: "dtmnash@gmail.com",
        name: "Dan (Demo)",
        image: null,
      },
      isAdmin: true,
      isDemo: true,
    };
  }

  const configStatus = getAuthConfigStatus();
  if (!configStatus.configured) {
    return null;
  }

  await ensureSchema();
  const session = await getAuth().api.getSession({
    headers: await headers(),
  });
  if (!session?.user?.email) {
    return null;
  }

  const email = normalizeEmail(session.user.email);
  const allowed = await getPostgresStore().isEmailAllowed(email);
  if (!allowed) {
    return null;
  }

  return {
    user: {
      id: session.user.id,
      email,
      name: session.user.name || email,
      image: session.user.image ?? null,
    },
    isAdmin: isAdminEmail(email),
    isDemo: false,
  };
}

export async function requireAuthorizedSession(): Promise<
  | { ok: true; session: AuthorizedSession }
  | { ok: false; status: 401 | 403 | 503; error: string; missingEnvVars?: string[] }
> {
  if (isDemoMode()) {
    const demo = await getAuthorizedSession();
    return { ok: true, session: demo! };
  }

  const configStatus = getAuthConfigStatus();
  if (!configStatus.configured) {
    return {
      ok: false,
      status: 503,
      error: "Authentication environment variables are missing.",
      missingEnvVars: configStatus.missingEnvVars,
    };
  }

  await ensureSchema();
  const session = await getAuth().api.getSession({
    headers: await headers(),
  });
  if (!session?.user?.email) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const email = normalizeEmail(session.user.email);
  const allowed = await getPostgresStore().isEmailAllowed(email);
  if (!allowed) {
    return {
      ok: false,
      status: 403,
      error: "This email address is not on the authorized allowlist.",
    };
  }

  return {
    ok: true,
    session: {
      user: {
        id: session.user.id,
        email,
        name: session.user.name || email,
        image: session.user.image ?? null,
      },
      isAdmin: isAdminEmail(email),
      isDemo: false,
    },
  };
}
