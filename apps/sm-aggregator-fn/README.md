# sm-aggregator-fn

Azure Function (Node 22, `@azure/functions` v4) per l'incremento degli enti aggregati verso Selfcare (API `onboarding/aggregation/increment`).
Epica SMION-781, storia SMION-923. Sostituisce lo script locale `increment_finale.py`.

## Endpoint

| Metodo | Route                      | Auth      | Descrizione                                            |
| ------ | -------------------------- | --------- | ------------------------------------------------------ |
| GET    | `/api/v1/health`           | anonymous | Health check (sempre 200, stato nel body)              |
| POST   | `/api/v1/increment/parse`  | function  | Anteprima del payload da aggregatore + CSV (SMION-928) |
| POST   | `/api/v1/increment/submit` | function  | Invio del payload confermato a Selfcare (SMION-928)    |

Contratto: [`openapi.yaml`](./openapi.yaml), schemi zod in [`_shared/contract.ts`](./_shared/contract.ts).

### Righe scartate da /parse

`/parse` non manda mai a Selfcare righe dubbie: le scarta e le elenca in `invalidRows` con numero di riga e motivo,
così l'operatore corregge il file e lo ricarica.

- `missingFields`: colonne obbligatorie vuote.
- `invalidFields`: `Codice Fiscale` non valido, cioè diverso da 11 cifre o 16 caratteri (`TAX_CODE_FORMAT`)
  oppure con carattere di controllo sbagliato (`TAX_CODE_CHECKSUM`). Il caso tipico è un CF di 10 cifre
  perché Excel ha tolto lo zero iniziale. Il valore non viene restituito.

## Configurazione

| Variabile                              | Descrizione                                                                             |
| -------------------------------------- | --------------------------------------------------------------------------------------- |
| `SELC_AGGREGATION_INCREMENT_URL`       | Endpoint Selfcare `onboarding/aggregation/increment`                                    |
| `SELC_AGGREGATION_INCREMENT_API_KEY`   | Da Key Vault (`fa-aggregator-api-key-aggregation-increment`)                            |
| `AGGREGATOR_INCREMENT_MODE`            | `mock` (default, dev e locale) o `live` (solo prod)                                     |
| `AGGREGATOR_MOCK_OUTCOME`              | Solo in mock: `success` (default), `failure` o `timeout`, per provare gli errori nel FE |
| `SELC_INCREMENT_TIMEOUT_MS`            | Timeout della chiamata a Selfcare in live (default 120000)                              |
| `DIAGNOSTIC_LOGGING_ENABLED`           | `true` per scrivere ogni operazione su Blob Storage (default spento)                    |
| `DIAGNOSTIC_STORAGE_CONNECTION_STRING` | Da Key Vault (`diagnostics-storage-connection-string`, storage `plsmpitdiagst001`)      |
| `DIAGNOSTIC_STORAGE_CONTAINER`         | `aggr-diagnostics`                                                                      |

## Log diagnostici

Stesso modello della CRM function (`crm-diagnostics`). Con `DIAGNOSTIC_LOGGING_ENABLED=true` ogni operazione
apre una sessione (`_shared/diagnosticLogger.ts`), accumula gli eventi (input, chiamate a Selfcare, esiti, errori)
e a fine operazione la scrive in `aggr-diagnostics/{YYYY}/{MM}/{DD}/{operazione}-{sessionId}.json`.

- La scrittura non blocca mai la risposta: se lo storage fallisce resta solo un errore nei log.
- Chiavi e token vengono oscurati; email, nomi e codici fiscali mascherati (primi caratteri visibili).
- Si accende e si spegne cambiando l'app setting, senza rideploy. L'health riporta `diagnosticLogging`.
- In dev lo storage diagnostico non c'è: il flag resta spento.

```ts
const session = createDiagnosticSession("submit", input, config.incrementMode);
addDiagnosticEvent(session, {
  step: "selfcareIncrement",
  status: "ok",
  data: { status: 200 },
  durationMs,
});
finishDiagnosticSession(session, result);
await writeDiagnosticSession(session); // no-op se il flag è spento
```

## Sviluppo locale

```bash
cp local.settings.json.example local.settings.json
yarn install
yarn build && yarn start
yarn test
```
