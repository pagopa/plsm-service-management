import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { getJwtValidationConfig } from "@/lib/auth/config";

// Token di conferma dell'increment (SMION-932): /parse lo rilascia insieme
// all'anteprima, /submit accetta solo il payload e l'aggregatore che il server
// ha costruito e verificato nel parse. Così il browser non può inviare a
// Selfcare un payload alterato, un altro ente o un ente con doppio profilo.

export const INCREMENT_TOKEN_TTL_MS = 15 * 60 * 1000;

// Chiave derivata: AUTH_JWT_SECRET non firma mai direttamente questi token.
const KEY_LABEL = "sm-fe-smcr/aggregator-increment-token/v1";

type TokenClaims = {
  aggregatorId: string;
  payloadHash: string;
  exp: number;
};

export type IncrementTokenError = "INVALID_TOKEN" | "EXPIRED_TOKEN";

function signingKey(): Buffer {
  return createHmac("sha256", getJwtValidationConfig().secret)
    .update(KEY_LABEL)
    .digest();
}

function sign(data: string): string {
  return createHmac("sha256", signingKey()).update(data).digest("base64url");
}

/**
 * Hash SHA-256 (hex, 64 caratteri) del payload così come viaggia in JSON tra
 * function, FE e browser. Lo usano il token e la deduplica degli invii.
 */
export function hashPayload(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

export function createIncrementToken(
  aggregatorId: string,
  payload: unknown,
  now = Date.now(),
): string {
  const claims: TokenClaims = {
    aggregatorId,
    payloadHash: hashPayload(payload),
    exp: now + INCREMENT_TOKEN_TTL_MS,
  };
  const data = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${data}.${sign(data)}`;
}

export function verifyIncrementToken(
  token: string,
  aggregatorId: string,
  payload: unknown,
  now = Date.now(),
): { ok: true } | { ok: false; error: IncrementTokenError } {
  const [data, signature, ...rest] = token.split(".");
  if (!data || !signature || rest.length > 0) {
    return { ok: false, error: "INVALID_TOKEN" };
  }

  const expected = Buffer.from(sign(data));
  const received = Buffer.from(signature);
  if (
    expected.length !== received.length ||
    !timingSafeEqual(expected, received)
  ) {
    return { ok: false, error: "INVALID_TOKEN" };
  }

  let claims: TokenClaims;
  try {
    claims = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  } catch {
    return { ok: false, error: "INVALID_TOKEN" };
  }

  if (
    claims.aggregatorId !== aggregatorId ||
    claims.payloadHash !== hashPayload(payload)
  ) {
    return { ok: false, error: "INVALID_TOKEN" };
  }

  if (typeof claims.exp !== "number" || claims.exp <= now) {
    return { ok: false, error: "EXPIRED_TOKEN" };
  }

  return { ok: true };
}
