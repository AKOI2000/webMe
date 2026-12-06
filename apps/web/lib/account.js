import "server-only";
import { prisma } from "@whoslooking/db";

// The signed-in person's account: profile and deletion.

export class AccountError extends Error {
  constructor(message, field = "form") {
    super(message);
    this.field = field;
  }
}

/** Profile, sign-in methods and workspaces for the Account page. */
export async function getAccount(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      emailVerified: true,
      createdAt: true,
      accounts: { select: { providerId: true } },
      memberships: {
        select: {
          role: true,
          workspace: { select: { id: true, name: true, _count: { select: { websites: true, memberships: true } } } },
        },
      },
    },
  });
  if (!user) return null;
  return {
    ...user,
    methods: [...new Set(user.accounts.map((a) => a.providerId))],
    workspaces: user.memberships.map((m) => ({ ...m.workspace, role: m.role })),
  };
}

/**
 * Delete the account: every workspace where this person is the only member
 * (with its websites, events, aggregates and keys), then the user (sessions,
 * sign-in methods and memberships cascade). Workspaces shared with others are
 * kept; owning one blocks deletion, so nobody's data disappears with you.
 * @param {string} userId
 * @param {string} confirmation  the account's email, typed
 */
export async function deleteAccount(userId, confirmation) {
  const account = await getAccount(userId);
  if (!account) throw new AccountError("That account no longer exists.");
  if (String(confirmation ?? "").trim().toLowerCase() !== account.email.toLowerCase()) {
    throw new AccountError(`Type ${account.email} to confirm.`, "confirm");
  }
  const shared = account.workspaces.filter((w) => w._count.memberships > 1);
  const ownedShared = shared.find((w) => w.role === "owner");
  if (ownedShared) {
    throw new AccountError(`You own ${ownedShared.name}, which other people use. Ask another member to take it over first.`);
  }
  const solo = account.workspaces.filter((w) => w._count.memberships === 1).map((w) => w.id);
  await prisma.$transaction([
    prisma.workspace.deleteMany({ where: { id: { in: solo } } }),
    prisma.user.delete({ where: { id: userId } }),
  ]);
  return { workspaces: solo.length };
}
