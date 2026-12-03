// Validazione del Codice Fiscale di un aggregato (SMION-928).
// Accettati:
// - 11 cifre (persone giuridiche, enti) con cifra di controllo corretta
// - 16 caratteri (persone fisiche, es. ditte individuali) con carattere di controllo
//   corretto, omocodie comprese
// Un CF di 10 cifre (zero iniziale perso da Excel) o con un errore di battitura
// viene rifiutato: l'operatore corregge il file e lo ricarica.

export type TaxCodeError = "TAX_CODE_FORMAT" | "TAX_CODE_CHECKSUM";

const NUMERIC = /^\d{11}$/;
// Nelle posizioni numeriche sono ammesse le lettere delle omocodie (LMNPQRSTUV)
const PERSONAL =
  /^[A-Z]{6}[\dLMNP-V]{2}[A-EHLMPR-T][\dLMNP-V]{2}[A-Z][\dLMNP-V]{3}[A-Z]$/;

function numericCheckDigit(value: string): number {
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    let digit = Number(value[i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return (10 - (sum % 10)) % 10;
}

// Valori dei caratteri in posizione dispari (1ª, 3ª, ...) per cifre e lettere
const ODD = [
  1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 2, 4, 18, 20, 11, 3, 6, 8, 12, 14, 16, 10,
  22, 25, 24, 23,
];

function personalCheckChar(value: string): string {
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    const ch = value.charCodeAt(i);
    // cifra → 0-9, lettera → 0-25 (A=0)
    const n = ch >= 48 && ch <= 57 ? ch - 48 : ch - 65;
    sum += i % 2 === 0 ? (ODD[n] as number) : n;
  }
  return String.fromCharCode(65 + (sum % 26));
}

/** null se il CF è valido, altrimenti il motivo. Va passato già in maiuscolo. */
export function validateTaxCode(value: string): TaxCodeError | null {
  if (NUMERIC.test(value)) {
    return numericCheckDigit(value) === Number(value[10])
      ? null
      : "TAX_CODE_CHECKSUM";
  }
  if (PERSONAL.test(value)) {
    return personalCheckChar(value) === value[15] ? null : "TAX_CODE_CHECKSUM";
  }
  return "TAX_CODE_FORMAT";
}

export const isValidTaxCode = (value: string) =>
  validateTaxCode(value) === null;
