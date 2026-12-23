import type { Member } from "@/lib/types/member";

export const users = {
  admin: {
    id: "1",
    authSubject: "e2e-admin",
    email: "admin@example.com",
    name: "E2E Admin",
    team: { id: "11", name: "Administrators", slug: "administrators" },
    permissions: [
      "overview.read",
      "overview.write",
      "pnpg.read",
      "firma.io.read",
      "firma.ente.read",
      "firma.verifica.read",
      "wallet.read",
      "wallet.templates.read",
      "utenze.io.read",
      "certificati.read",
      "onboarding.read",
      "pda.read",
      "call.management.read",
      "portale.fatturazione.read",
      "teams.manage",
      "members.manage",
      "permissions.manage",
      "logs.read",
    ],
  },
  operator: {
    id: "2",
    authSubject: "e2e-operator",
    email: "operator@example.com",
    name: "E2E Operator",
    team: { id: "12", name: "Operators", slug: "operators" },
    permissions: ["overview.read", "onboarding.read", "firma.verifica.read"],
  },
  viewer: {
    id: "3",
    authSubject: "e2e-viewer",
    email: "viewer@example.com",
    name: "E2E Viewer",
    team: { id: "13", name: "Viewers", slug: "viewers" },
    permissions: ["overview.read"],
  },
  noPermissions: {
    id: "4",
    authSubject: "e2e-no-permissions",
    email: "no-permissions@example.com",
    name: "E2E User",
    team: null,
    permissions: [],
  },
} as const;

export type UserName = keyof typeof users;

export function getMemberships(user: (typeof users)[UserName]): Member[] {
  if (!user.team) return [];

  const createdAt = new Date("2025-01-01T00:00:00Z");
  return [
    {
      createdAt: createdAt.toISOString(),
      id: `${user.id}:${user.team.id}`,
      role: "member",
      team: { ...user.team, createdAt, updatedAt: createdAt },
      userId: user.id,
    },
  ];
}
