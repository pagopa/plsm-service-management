/** @jest-environment jsdom */

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ListCallsResult } from "@/lib/services/calls.schema";
import { listCalls } from "@/lib/services/calls.service";
import { CallsView } from "../calls-view";

jest.mock("@/lib/services/calls.service", () => ({
  listCalls: jest.fn(),
}));

const mockListCalls = jest.mocked(listCalls);
const firstPageQuery = { page: 1, size: 10 };
const callTitle = "Quarterly service review";
const callDate = "2026-01-15T10:00:00.000Z";
const institutionId = "fb17b746-6db3-4f2c-8e4f-43da8a78ae76";
const firstPage = {
  success: true,
  data: [
    {
      id: "1",
      crmActivityId: "4b4c28e9-fdc5-4666-96c8-3d8a21ad0c67",
      title: callTitle,
      institutionId,
      institutionName: "Example Council",
      productId: "prod-io",
      callDate,
      createdAt: callDate,
      updatedAt: callDate,
    },
  ],
  pagination: { ...firstPageQuery, total: 1, totalPages: 1 },
} satisfies ListCallsResult;
const emptyPage = {
  success: true,
  data: [],
  pagination: { ...firstPageQuery, total: 0, totalPages: 0 },
} satisfies ListCallsResult;

const searchLabel = "Cerca";
const institutionLabel = "ID ente";

describe("Calls view", () => {
  beforeEach(() => {
    mockListCalls.mockReset().mockResolvedValue(firstPage);
  });

  it("loads the first page without filters and displays the returned call", async () => {
    render(<CallsView />);

    const table = await screen.findByRole("table");
    expect(within(table).getByRole("cell", { name: callTitle })).toBeTruthy();
    expect(mockListCalls).toHaveBeenCalledTimes(1);
    expect(mockListCalls).toHaveBeenCalledWith(firstPageQuery);
  });

  it("submits the trimmed institution ID and reloads unfiltered results on reset", async () => {
    const user = userEvent.setup();
    mockListCalls
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce(emptyPage);
    render(<CallsView />);
    await screen.findByRole("cell", { name: callTitle });

    const institution = screen.getByRole<HTMLInputElement>("textbox", {
      name: institutionLabel,
    });
    await waitFor(() => expect(institution.disabled).toBe(false));
    await user.type(institution, `  ${institutionId}  `);
    expect(mockListCalls).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: searchLabel }));

    expect(
      await screen.findByText("Nessuna call corrisponde ai filtri impostati."),
    ).toBeTruthy();
    expect(mockListCalls).toHaveBeenNthCalledWith(2, {
      ...firstPageQuery,
      institutionId,
    });
    expect(screen.queryByRole("cell", { name: callTitle })).toBeNull();

    const resetButton = screen.getByRole("button", { name: "Azzera filtri" });
    await waitFor(() => expect(resetButton).toHaveProperty("disabled", false));
    await user.click(resetButton);

    expect(await screen.findByRole("cell", { name: callTitle })).toBeTruthy();
    expect(mockListCalls).toHaveBeenNthCalledWith(3, firstPageQuery);
    expect(institution.value).toBe("");
  });

  it("marks an invalid institution field and clears the error when edited", async () => {
    const user = userEvent.setup();
    const fieldError = "Enter a valid institution ID.";
    mockListCalls.mockResolvedValueOnce(firstPage).mockResolvedValueOnce({
      success: false,
      message: "Validation failed.",
      fields: [{ field: "institutionId", message: fieldError }],
    });
    render(<CallsView />);
    await screen.findByRole("cell", { name: callTitle });

    const institution = screen.getByRole<HTMLInputElement>("textbox", {
      name: institutionLabel,
    });
    await waitFor(() => expect(institution.disabled).toBe(false));
    await user.type(institution, "invalid-id");
    await user.click(screen.getByRole("button", { name: searchLabel }));

    expect((await screen.findByRole("alert")).textContent).toBe(fieldError);
    expect(institution.getAttribute("aria-invalid")).toBe("true");

    await waitFor(() => expect(institution.disabled).toBe(false));
    await user.clear(institution);

    expect(screen.queryByRole("alert")).toBeNull();
    expect(institution.hasAttribute("aria-invalid")).toBe(false);
    expect(mockListCalls).toHaveBeenCalledTimes(2);
  });

  it("shows a general load error and displays results after retrying", async () => {
    const user = userEvent.setup();
    const error = "The call log is temporarily unavailable.";
    mockListCalls.mockResolvedValueOnce({ success: false, message: error });
    render(<CallsView />);

    expect((await screen.findByRole("alert")).textContent).toBe(error);
    expect(screen.queryByRole("table")).toBeNull();

    await user.click(await screen.findByRole("button", { name: searchLabel }));

    expect(await screen.findByRole("cell", { name: callTitle })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(mockListCalls).toHaveBeenNthCalledWith(2, firstPageQuery);
  });
});
