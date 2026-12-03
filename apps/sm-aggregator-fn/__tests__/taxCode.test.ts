import { validateTaxCode } from "../_shared/taxCode";

// CF finti costruiti con il solo carattere di controllo giusto

describe("validateTaxCode", () => {
  it.each([
    ["numerico", "11111111115"],
    ["numerico con zeri", "00000000000"],
    // Regressione: raddoppiate le cifre in 2ª, 4ª, ... posizione (indici dispari)
    ["numerico non simmetrico", "12345678903"],
    ["persona fisica", "TSTPRV80A01H501A"],
    ["persona fisica con omocodia", "TSTPRV80A01H50MS"],
  ])("accetta un CF %s", (_name, value) => {
    expect(validateTaxCode(value)).toBeNull();
  });

  it.each([
    ["10 cifre", "1111111115"],
    ["12 cifre", "111111111150"],
    ["con lettere nel numerico", "1111111111A"],
    ["persona fisica corto", "TSTPRV80A01H501"],
    ["mese inesistente", "TSTPRV80Z01H501A"],
    ["minuscolo (va normalizzato prima)", "tstprv80a01h501a"],
  ])("rifiuta il formato %s", (_name, value) => {
    expect(validateTaxCode(value)).toBe("TAX_CODE_FORMAT");
  });

  it.each([
    ["numerico", "11111111111"],
    ["numerico con la parità invertita", "12345678907"],
    ["persona fisica", "TSTPRV80A01H501B"],
  ])("rifiuta il carattere di controllo sbagliato %s", (_name, value) => {
    expect(validateTaxCode(value)).toBe("TAX_CODE_CHECKSUM");
  });
});
