import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  getOrCreateAppUser,
  type CurrentAppUserResult,
} from "@/lib/auth/access-data";
import { AUTH_COOKIE_NAME } from "./constants";
import type { AuthSession } from "./jwt";
import { verifyAuthToken } from "./jwt";
import { sanitizeReturnUrl } from "./proxy";

export type { CurrentAppUser } from "@/lib/auth/access-data";

export async function getServerSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;

  return verifyAuthToken(token);
}

export async function requireServerSession(
  returnUrl = "/dashboard",
): Promise<AuthSession> {
  const session = await getServerSession();

  if (!session) {
    redirect(
      `/api/auth/login?returnUrl=${encodeURIComponent(sanitizeReturnUrl(returnUrl))}`,
    );
  }

  return session;
}

export async function getOrCreateCurrentAppUser(): Promise<CurrentAppUserResult | null> {
  const session = await getServerSession();

  if (!session?.email) {
    return null;
  }

  return getOrCreateAppUser(session);
}
