import "server-only";

import { users } from "../fixtures/users";

type AccessData = typeof import("@/lib/auth/access-data");
const members = Object.values(users);

export const getOrCreateAppUser: AccessData["getOrCreateAppUser"] = async (
  session,
) => {
  const member = members.find(
    (user) =>
      user.authSubject === session.userId && user.email === session.email,
  );
  if (!member) throw new Error("Unknown E2E identity");

  const { id, email, name } = member;
  return { created: false, user: { id, email, name } };
};

export const getMemberPermissionCodes: AccessData["getMemberPermissionCodes"] =
  async (memberId) => {
    const member = members.find((user) => user.id === String(memberId));
    if (!member) throw new Error("Unknown E2E member");

    return new Set<string>(member.permissions);
  };

export const hasMemberPermission: AccessData["hasMemberPermission"] = async (
  memberId,
  permissionCode,
) => {
  const codes = await getMemberPermissionCodes(memberId);
  return codes.has(permissionCode);
};
