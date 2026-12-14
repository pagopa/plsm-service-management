"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  type AggregatorFormValues,
  aggregatorFormSchema,
} from "@/lib/aggregators/schema";
import { hasCurrentPermission } from "@/lib/auth/dashboard-access";
import { logServerError } from "@/lib/logger/logger.server.helpers";
import {
  type AggregatorUniquenessErrorCode,
  type AggregatorUniquenessResult,
  checkAggregatorUniqueness,
  createAggregator,
  type SaveAggregatorErrorCode,
  updateAggregator,
} from "@/lib/services/aggregators.service";

const REQUIRED_PERMISSION = "onboarding.read";
// Pagina del flusso (selezione) e pagina dell'anagrafica (tabella)
const AGGREGATORS_PATHS = [
  "/dashboard/onboarding/enti-aggregatori",
  "/dashboard/onboarding/enti-aggregatori/anagrafica",
];

function revalidateAggregatorPages() {
  AGGREGATORS_PATHS.forEach((path) => revalidatePath(path));
}

const aggregatorIdSchema = z.number().int().positive();

type PermissionErrorCode = "operator_not_authorized" | "internal_error";

async function checkPermission(
  operation: string,
): Promise<PermissionErrorCode | null> {
  try {
    return (await hasCurrentPermission(REQUIRED_PERMISSION))
      ? null
      : "operator_not_authorized";
  } catch (error) {
    logServerError(error, `${operation} - permission check error`);
    return "internal_error";
  }
}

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

  const denied = await checkPermission("verifyAggregatorUniqueness");
  if (denied) {
    return { ok: false, error: denied };
  }

  return checkAggregatorUniqueness(parsedId.data);
}

export type SaveAggregatorActionErrorCode =
  | SaveAggregatorErrorCode
  | "operator_not_authorized"
  | "validation_error";

export type SaveAggregatorActionResult =
  | { ok: true; id: number }
  | { ok: false; error: SaveAggregatorActionErrorCode };

export async function createAggregatorAction(
  input: AggregatorFormValues,
): Promise<SaveAggregatorActionResult> {
  const parsed = aggregatorFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "validation_error" };
  }

  const denied = await checkPermission("createAggregatorAction");
  if (denied) {
    return { ok: false, error: denied };
  }

  const result = await createAggregator(parsed.data);
  if (result.ok) {
    revalidateAggregatorPages();
  }
  return result;
}

export async function updateAggregatorAction(
  aggregatorId: number,
  input: AggregatorFormValues,
): Promise<SaveAggregatorActionResult> {
  const parsedId = aggregatorIdSchema.safeParse(aggregatorId);
  const parsed = aggregatorFormSchema.safeParse(input);
  if (!parsedId.success || !parsed.success) {
    return { ok: false, error: "validation_error" };
  }

  const denied = await checkPermission("updateAggregatorAction");
  if (denied) {
    return { ok: false, error: denied };
  }

  const result = await updateAggregator(parsedId.data, parsed.data);
  if (result.ok) {
    revalidateAggregatorPages();
  }
  return result;
}
