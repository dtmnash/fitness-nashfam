import { betterAuth, APIError } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { getPostgresStore } from "@/lib/store/postgres-store";

function createAuth() {
  const baseURL = process.env.BETTER_AUTH_URL?.trim() || undefined;
  const trustedOrigins = [
    "https://fitness.nashfam.app",
    "http://localhost:3000",
    "https://*.vercel.app",
  ];
  if (baseURL && !trustedOrigins.includes(baseURL)) {
    trustedOrigins.push(baseURL);
  }

  return betterAuth({
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema,
    }),
    secret: process.env.BETTER_AUTH_SECRET,
    ...(baseURL ? { baseURL } : {}),
    trustedOrigins,
    onAPIError: {
      errorURL: "/sign-in",
    },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      },
    },
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60,
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (userRecord) => {
            const allowed = await getPostgresStore().isEmailAllowed(
              userRecord.email,
            );
            if (!allowed) {
              throw new APIError("FORBIDDEN", {
                code: "EMAIL_NOT_ALLOWED",
                message: "EMAIL_NOT_ALLOWED",
              });
            }
          },
        },
      },
      session: {
        create: {
          before: async (sessionRecord) => {
            const db = getDb();
            const [matchedUser] = await db
              .select({ email: schema.user.email })
              .from(schema.user)
              .where(eq(schema.user.id, sessionRecord.userId))
              .limit(1);

            if (
              !matchedUser ||
              !(await getPostgresStore().isEmailAllowed(matchedUser.email))
            ) {
              throw new APIError("FORBIDDEN", {
                code: "EMAIL_NOT_ALLOWED",
                message: "EMAIL_NOT_ALLOWED",
              });
            }
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

type AuthInstance = ReturnType<typeof createAuth>;
let _auth: AuthInstance | null = null;

export function getAuth(): AuthInstance {
  if (!_auth) {
    _auth = createAuth();
  }
  return _auth;
}
