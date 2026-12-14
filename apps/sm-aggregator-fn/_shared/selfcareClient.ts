// =============================================================================
// Client dell'API Selfcare onboarding/aggregation/increment (SMION-928).
//
// - live: POST con header Ocp-Apim-Subscription-Key e timeout esplicito.
//   Successo su 200/201, come increment_finale.py. Nessun retry: un secondo
//   invio rischia un doppio increment.
// - mock: nessuna chiamata esterna. AGGREGATOR_MOCK_OUTCOME (success | failure |
//   timeout, default success) simula l'esito per provare il FE.
// =============================================================================

import type { IncrementPayload } from "./contract";

export const DEFAULT_TIMEOUT_MS = 120_000;

export type IncrementResult =
  | { outcome: "sent"; selfcareStatus: number; responseBody: string }
  | { outcome: "mocked" }
  | { outcome: "failed"; selfcareStatus: number; responseBody: string }
  | { outcome: "timeout"; timeoutMs: number };

export type SelfcareClientConfig = {
  incrementUrl: string;
  incrementApiKey: string;
  incrementMode: "mock" | "live";
  timeoutMs?: number;
  mockOutcome?: string;
};

export async function sendIncrement(
  payload: IncrementPayload,
  config: SelfcareClientConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<IncrementResult> {
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (config.incrementMode === "mock") {
    switch (config.mockOutcome) {
      case "failure":
        return {
          outcome: "failed",
          selfcareStatus: 400,
          responseBody: '{"detail":"Errore simulato (mock)"}',
        };
      case "timeout":
        return { outcome: "timeout", timeoutMs };
      default:
        return { outcome: "mocked" };
    }
  }

  try {
    const response = await fetchImpl(config.incrementUrl, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": config.incrementApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const responseBody = await response.text();
    return response.status === 200 || response.status === 201
      ? { outcome: "sent", selfcareStatus: response.status, responseBody }
      : { outcome: "failed", selfcareStatus: response.status, responseBody };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      return { outcome: "timeout", timeoutMs };
    }
    throw error;
  }
}
