import "server-only";
import { randomBytes } from "node:crypto";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { haveIBeenPwned } from "better-auth/plugins";
import { prisma } from "@whoslooking/db";
import { sendEmail, verifyEmailMessage, resetPasswordMessage, passwordChangedMessage } from "./email";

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
    // Reset links last an hour, work once, and sign out every device.
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({ to: user.email, ...resetPasswordMessage({ name: user.name, url }) });
    },
    onPasswordReset: async ({ user }) => {
      const url = new URL("/forgot-password", process.env.BETTER_AUTH_URL || "http://localhost:3000").toString();
      await sendEmail({ to: user.email, ...passwordChangedMessage({ name: user.name, url }) }).catch((error) =>
        console.error("password-changed email failed", error)
      );
    },
  },
  // Soft verification: unverified accounts can sign in and look around, but
  // need a confirmed email to add a website (see lib/websites.js). GitHub and
  // Google accounts arrive verified.
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 24 * 60 * 60,
    sendVerificationEmail: async ({ user, url }, request) => {
      const send = sendEmail({ to: user.email, ...verifyEmailMessage({ name: user.name, url }) });
      // A failed email must not fail sign-up: the dashboard offers "Resend".
      if (request && new URL(request.url).pathname.endsWith("/sign-up/email")) {
        await send.catch((error) => console.error("verification email failed", error));
      } else {
        await send;
      }
    },
  },
  socialProviders,
  // Counters live in Postgres so limits hold across serverless instances.
  // Enabled in dev too, so we test the same behaviour we ship.
  // Per IP: 100 requests / 10s overall (Better Auth default). Sign-in and
  // sign-up get longer windows than the built-in 3 / 10s, because each
  // attempt takes seconds (password hashing) and a 10s window resets almost
  // immediately. The window slides from the last allowed attempt.
  rateLimit: {
    enabled: true,
    storage: "database",
    modelName: "rateLimit",
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 300, max: 5 },
      // Each sends an email: keep them rare per IP.
      "/request-password-reset": { window: 300, max: 3 },
      "/send-verification-email": { window: 300, max: 3 },
    },
  },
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
  plugins: [
    // Rejects passwords found in known breaches (NIST 800-63B). Only the first
    // 5 chars of the password's SHA-1 hash leave the server (k-anonymity).
    haveIBeenPwned({
      customPasswordCompromisedMessage:
        "This password has appeared in a data breach. Please choose a different one.",
    }),
    nextCookies(),
  ],
});
