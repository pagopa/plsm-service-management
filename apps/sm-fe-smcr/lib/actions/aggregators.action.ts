"use server";

import { z } from "zod";

import { hasCurrentPermission } from "@/lib/auth/dashboard-access";
import { logServerError } from "@/lib/logger/logger.server.helpers";
import {
  type AggregatorUniquenessErrorCode,
  type AggregatorUniquenessResult,
  checkAggregatorUniqueness,
} from "@/lib/services/aggregators.service";

const REQUIRED_PERMISSION = "onboarding.read";

const aggregatorIdSchema = z.number().int().positive();

export type VerifyAggregatorErrorCode =
  | AggregatorUniquenessErrorCode
  | "operator_not_authorized"
  | "bad_request";

export type VerifyAggregatorResult =
  | Extract<AggregatorUniquenessResult, { ok: true }>
  | { ok: false; error: VerifyAggregatorErrorCode };

export async function verifyAggregatorUniqueness(
  aggregatorId: number,
): Promise<VerifyAggregatorResult> {
  const parsedId = aggregatorIdSchema.safeParse(aggregatorId);

  if (!parsedId.success) {
    return { ok: false, error: "bad_request" };
  }

  try {
    if (!(await hasCurrentPermission(REQUIRED_PERMISSION))) {
      return { ok: false, error: "operator_not_authorized" };
    }
  } catch (error) {
    logServerError(error, "verifyAggregatorUniqueness - permission check error");
    return { ok: false, error: "internal_error" };
  }

  return checkAggregatorUniqueness(parsedId.data);
}
