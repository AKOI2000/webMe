// Who may open the operator (admin) dashboard. Kept free of server-only and
// Next imports so proxy.js can use it before anything is rendered.

function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Listed in ADMIN_EMAILS (server env only) and confirmed.
 * @param {{ email: string, emailVerified?: boolean } | null | undefined} user
 */
export function isAdmin(user) {
  return Boolean(user?.emailVerified) && adminEmails().includes(user.email.toLowerCase());
}
