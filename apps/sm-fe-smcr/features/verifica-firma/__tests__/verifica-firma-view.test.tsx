/** @jest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { validateSignature } from "@/lib/services/verifica-firma.service";
import type { SignatureResult, ValidationResult } from "../types";
import { VerificaFirmaView } from "../verifica-firma-view";

jest.mock("@/lib/services/verifica-firma.service", () => ({
  validateSignature: jest.fn(),
}));

const mockValidateSignature = jest.mocked(validateSignature);
const verifyLabel = "Verifica firma";
const resultLabel = "Esito verifica";
const uploadAreaLabel = /trascina il file qui/i;
const pdf = new File(["Sample document"], "signed-agreement.pdf", {
  type: "application/pdf",
});
const signature = {
  signerName: "Alex Morgan",
  qtsp: "Example Trust Services",
  country: "GB",
  indication: "TOTAL_PASSED",
  signatureLevel: "PAdES-BASELINE-B",
  signingTime: "2026-01-15T10:00:00.000Z",
} satisfies SignatureResult;
const issue = "The signing certificate could not be verified.";
const incompleteSignature = {
  ...signature,
  signerName: "Sam Carter",
  indication: "INDETERMINATE",
  issues: [issue],
} satisfies SignatureResult;
const result = {
  data: {
    fileName: pdf.name,
    fileType: "pdf",
    signatures: [signature, incompleteSignature],
    totalSignatures: 2,
    validSignatures: 1,
  },
  error: null,
} satisfies ValidationResult;

async function selectPdf(user: ReturnType<typeof userEvent.setup>) {
  const uploadArea = screen.getByRole("button", { name: uploadAreaLabel });
  const fileInput =
    uploadArea.querySelector<HTMLInputElement>("input[type=file]");
  if (!fileInput) throw new Error("File input not found.");

  await user.upload(fileInput, pdf);
}

describe("Signature verification view", () => {
  beforeEach(() => {
    mockValidateSignature.mockReset();
  });

  it("enables verification for a dropped file and disables it after removal", async () => {
    const user = userEvent.setup();
    render(<VerificaFirmaView />);

    const verifyButton = screen.getByRole("button", { name: verifyLabel });
    expect(verifyButton).toHaveProperty("disabled", true);

    fireEvent.drop(screen.getByRole("button", { name: uploadAreaLabel }), {
      dataTransfer: { files: [pdf] },
    });

    expect(screen.getByText(pdf.name)).toBeTruthy();
    expect(verifyButton).toHaveProperty("disabled", false);
    await user.click(screen.getByRole("button", { name: "Rimuovi file" }));

    expect(screen.queryByText(pdf.name)).toBeNull();
    expect(verifyButton).toHaveProperty("disabled", true);
    expect(mockValidateSignature).not.toHaveBeenCalled();
  });

  it("verifies the selected PDF, shows signature details, and resets for another file", async () => {
    const user = userEvent.setup();
    mockValidateSignature.mockResolvedValueOnce(result);
    render(<VerificaFirmaView />);

    await selectPdf(user);
    await user.click(screen.getByRole("button", { name: verifyLabel }));

    expect(
      await screen.findByRole("heading", { name: resultLabel }),
    ).toBeTruthy();
    expect(mockValidateSignature).toHaveBeenCalledTimes(1);
    expect(mockValidateSignature.mock.calls[0]?.[0]).toBe(pdf);
    expect(screen.getByText(pdf.name)).toBeTruthy();
    expect(screen.getByText("1/2 firme valide")).toBeTruthy();
    expect(screen.getByText(signature.signerName)).toBeTruthy();
    expect(screen.getByText(incompleteSignature.signerName)).toBeTruthy();
    expect(screen.getByText(issue)).toBeTruthy();

    await user.click(
      screen.getByRole("button", { name: "Verifica un altro file" }),
    );

    expect(screen.queryByRole("heading", { name: resultLabel })).toBeNull();
    expect(screen.queryByText(pdf.name)).toBeNull();
    expect(screen.getByRole("button", { name: verifyLabel })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("shows a verification error and lets the user retry with the same file", async () => {
    const user = userEvent.setup();
    const error = "The verification service is temporarily unavailable.";
    mockValidateSignature
      .mockResolvedValueOnce({ data: null, error })
      .mockResolvedValueOnce(result);
    render(<VerificaFirmaView />);

    await selectPdf(user);
    await user.click(screen.getByRole("button", { name: verifyLabel }));

    expect((await screen.findByRole("alert")).textContent).toBe(error);
    expect(screen.getByText(pdf.name)).toBeTruthy();
    expect(screen.queryByRole("heading", { name: resultLabel })).toBeNull();

    await user.click(await screen.findByRole("button", { name: verifyLabel }));

    expect(
      await screen.findByRole("heading", { name: resultLabel }),
    ).toBeTruthy();
    expect(mockValidateSignature).toHaveBeenCalledTimes(2);
    expect(mockValidateSignature.mock.calls[1]?.[0]).toBe(pdf);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
