import "server-only";
import { randomBytes } from "node:crypto";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@repo/db";

/** Enable a social provider only when both of its env vars are set. */
function provider(idVar, secretVar) {
  const clientId = process.env[idVar];
  const clientSecret = process.env[secretVar];
  return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}

const socialProviders = Object.fromEntries(
  Object.entries({
    github: provider("GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"),
    google: provider("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"),
  }).filter(([, config]) => config)
);

/** Names of the social providers that are configured (for the sign-in UI). */
export const enabledSocialProviders = Object.keys(socialProviders);

function workspaceSlug(user) {
  const base = (user.name || user.email.split("@")[0])
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32) || "workspace";
  return `${base}-${randomBytes(3).toString("hex")}`;
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
  },
  socialProviders,
  account: {
    accountLinking: {
      enabled: true,
      // Only link providers that verify email addresses.
      trustedProviders: ["github", "google"],
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Every new user gets a personal workspace, so they can add a website right away.
        after: async (user) => {
          const firstName = (user.name || "").trim().split(/\s+/)[0];
          await prisma.workspace.create({
            data: {
              name: firstName ? `${firstName}'s workspace` : "My workspace",
              slug: workspaceSlug(user),
              memberships: { create: { userId: user.id, role: "owner" } },
            },
          });
        },
      },
    },
  },
  // Must be last: lets server actions set auth cookies.
  plugins: [nextCookies()],
});
