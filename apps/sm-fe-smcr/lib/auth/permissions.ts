import "server-only";

import { hasMemberPermission } from "@/lib/auth/access-data";
import { logServerError } from "@/lib/logger/logger.server.helpers";
import { getOrCreateCurrentAppUser, requireServerSession } from "./server";

export async function hasPermission(permissionCode: string): Promise<boolean> {
  try {
    const currentUser = await getOrCreateCurrentAppUser();

    if (!currentUser) {
      return false;
    }

    const memberId = Number(currentUser.user.id);
    return await hasMemberPermission(memberId, permissionCode);
  } catch (error) {
    logServerError(error, "hasPermission - database error");
    throw error;
  }
}

export async function checkPermission(
  permissionCode: string,
  returnUrl: string,
): Promise<boolean> {
  await requireServerSession(returnUrl);

  return hasPermission(permissionCode);
}
