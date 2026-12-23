import "server-only";

import { cache } from "react";
import { getMemberPermissionCodes } from "@/lib/auth/access-data";
import type {
  DashboardNavigationItem,
  DashboardNavigationSection,
} from "@/lib/dashboard-navigation";
import { logServerError } from "@/lib/logger/logger.server.helpers";
import { getOrCreateCurrentAppUser } from "./server";

// cache: layout e pagina della stessa richiesta condividono un'unica query
export const getCurrentPermissionCodes = cache(
  async (): Promise<Set<string>> => {
    try {
      const currentUser = await getOrCreateCurrentAppUser();

      if (!currentUser) {
        return new Set();
      }

      return await getMemberPermissionCodes(Number(currentUser.user.id));
    } catch (error) {
      logServerError(error, "getCurrentPermissionCodes - database error");
      throw error;
    }
  },
);

export async function hasCurrentPermission(
  permissionCode: string,
): Promise<boolean> {
  const permissionCodes = await getCurrentPermissionCodes();
  return permissionCodes.has(permissionCode);
}

function filterNavigationItems(
  items: DashboardNavigationItem[],
  permissionCodes: ReadonlySet<string>,
): DashboardNavigationItem[] {
  return items.flatMap((item) => {
    if (item.children) {
      const children = filterNavigationItems(item.children, permissionCodes);
      return children.length > 0 ? [{ ...item, children }] : [];
    }

    if (!item.permission || permissionCodes.has(item.permission)) {
      return [item];
    }

    return [];
  });
}

export function filterDashboardNavigation(
  sections: DashboardNavigationSection[],
  permissionCodes: ReadonlySet<string>,
): DashboardNavigationSection[] {
  return sections.flatMap((section) => {
    const items = filterNavigationItems(section.items, permissionCodes);
    return items.length > 0 ? [{ ...section, items }] : [];
  });
}
