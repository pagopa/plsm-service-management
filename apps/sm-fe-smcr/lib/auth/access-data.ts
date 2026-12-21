import "server-only";

import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  memberTeams,
  members,
  permissions,
  teamPermissions,
  teams,
} from "@/db/schema";
import type { AuthSession } from "./jwt";

export type CurrentAppUser = {
  email: string;
  id: string;
  name: string;
};

export type CurrentAppUserResult = {
  created: boolean;
  user: CurrentAppUser;
};

export async function getOrCreateAppUser(
  session: AuthSession,
): Promise<CurrentAppUserResult> {
  const db = getDb();
  const memberSelection = {
    authSubject: members.authSubject,
    email: members.email,
    firstname: members.firstname,
    id: members.id,
    lastname: members.lastname,
  };

  const [memberBySubject] = await db
    .select(memberSelection)
    .from(members)
    .where(eq(members.authSubject, session.userId))
    .limit(1);

  const [memberByEmail] = memberBySubject
    ? [undefined]
    : await db
        .select(memberSelection)
        .from(members)
        .where(eq(members.email, session.email))
        .limit(1);

  if (
    memberByEmail?.authSubject &&
    memberByEmail.authSubject !== session.userId
  ) {
    throw new Error("The authenticated identity does not match this member");
  }

  const existingMember = memberBySubject ?? memberByEmail;

  if (existingMember && !existingMember.authSubject) {
    await db
      .update(members)
      .set({ authSubject: session.userId, updatedAt: new Date() })
      .where(eq(members.id, existingMember.id));
  }

  if (existingMember) {
    return {
      created: false,
      user: {
        email: existingMember.email,
        id: String(existingMember.id),
        name: `${existingMember.firstname} ${existingMember.lastname}`.trim(),
      },
    };
  }

  const [firstname = "Unknown", ...lastnameParts] = session.name
    .trim()
    .split(/\s+/);
  const [createdMember] = await db
    .insert(members)
    .values({
      authSubject: session.userId,
      email: session.email,
      firstname,
      lastname: lastnameParts.join(" ") || "User",
    })
    .onConflictDoNothing()
    .returning(memberSelection);

  if (!createdMember) {
    const [concurrentMemberBySubject] = await db
      .select(memberSelection)
      .from(members)
      .where(eq(members.authSubject, session.userId))
      .limit(1);
    const [concurrentMemberByEmail] = concurrentMemberBySubject
      ? [undefined]
      : await db
          .select(memberSelection)
          .from(members)
          .where(eq(members.email, session.email))
          .limit(1);
    const concurrentMember =
      concurrentMemberBySubject ?? concurrentMemberByEmail;

    if (!concurrentMember) {
      throw new Error("Unable to create the current application member");
    }

    if (
      concurrentMember.authSubject &&
      concurrentMember.authSubject !== session.userId
    ) {
      throw new Error("The authenticated identity does not match this member");
    }

    return {
      created: false,
      user: {
        email: concurrentMember.email,
        id: String(concurrentMember.id),
        name: `${concurrentMember.firstname} ${concurrentMember.lastname}`.trim(),
      },
    };
  }

  return {
    created: true,
    user: {
      email: createdMember.email,
      id: String(createdMember.id),
      name: `${createdMember.firstname} ${createdMember.lastname}`.trim(),
    },
  };
}

export async function getMemberPermissionCodes(memberId: number) {
  const rows = await getDb()
    .selectDistinct({ code: permissions.code })
    .from(members)
    .innerJoin(memberTeams, eq(members.id, memberTeams.memberId))
    .innerJoin(teams, eq(memberTeams.teamId, teams.id))
    .innerJoin(teamPermissions, eq(teams.id, teamPermissions.teamId))
    .innerJoin(permissions, eq(teamPermissions.permissionId, permissions.id))
    .where(
      and(
        eq(members.id, memberId),
        eq(members.status, "active"),
        eq(teams.status, "active"),
        eq(permissions.status, "active"),
      ),
    );

  return new Set(rows.map(({ code }) => code));
}

export async function hasMemberPermission(
  memberId: number,
  permissionCode: string,
) {
  const [matchingPermission] = await getDb()
    .select({ id: permissions.id })
    .from(members)
    .innerJoin(memberTeams, eq(members.id, memberTeams.memberId))
    .innerJoin(teams, eq(memberTeams.teamId, teams.id))
    .innerJoin(teamPermissions, eq(teams.id, teamPermissions.teamId))
    .innerJoin(permissions, eq(teamPermissions.permissionId, permissions.id))
    .where(
      and(
        eq(members.id, memberId),
        eq(members.status, "active"),
        eq(teams.status, "active"),
        eq(permissions.code, permissionCode),
        eq(permissions.status, "active"),
      ),
    )
    .limit(1);

  return Boolean(matchingPermission);
}
