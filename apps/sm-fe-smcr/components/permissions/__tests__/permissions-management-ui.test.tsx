/** @jest-environment jsdom */

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  type PermissionsListPermission,
  PermissionsListView,
} from "../permissions-management-ui";

const mockFetch = jest.fn();
const mockRefresh = jest.fn();
const originalFetch = globalThis.fetch;

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

const permission: PermissionsListPermission = {
  code: "overview.read",
  description: "View the overview dashboard",
  id: "1",
  name: "View overview",
  status: "active",
};

const createLabel = "Crea permesso";
const archiveLabel = `Archivia permesso ${permission.name}`;

describe("Permissions management UI", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    globalThis.fetch = mockFetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("shows the permissions list without management actions when access is denied", () => {
    render(<PermissionsListView canManage={false} permissions={[permission]} />);

    expect(screen.getByText(permission.name)).toBeTruthy();
    expect(screen.queryByRole("button", { name: createLabel })).toBeNull();
    expect(screen.queryByRole("button", { name: archiveLabel })).toBeNull();
  });

  it("shows a duplicate code error and keeps the create dialog open", async () => {
    const user = userEvent.setup();
    const error = "A permission with this code already exists.";
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({ error }),
    });
    render(<PermissionsListView canManage permissions={[permission]} />);

    await user.click(screen.getByRole("button", { name: createLabel }));
    const dialog = within(screen.getByRole("dialog", { name: createLabel }));
    await user.type(dialog.getByLabelText("Nome"), permission.name);
    await user.type(dialog.getByLabelText("Codice"), permission.code);
    await user.click(dialog.getByRole("button", { name: createLabel }));

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/permissions",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          code: permission.code,
          description: "",
          name: permission.name,
        }),
      }),
    );
    expect((await dialog.findByRole("alert")).textContent).toBe(error);
    expect(screen.getByRole("dialog", { name: createLabel })).toBeTruthy();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("closes the create dialog and refreshes the list after creating a permission", async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({ data: permission }),
    });
    render(<PermissionsListView canManage permissions={[]} />);

    await user.click(screen.getByRole("button", { name: createLabel }));
    const dialog = within(screen.getByRole("dialog", { name: createLabel }));
    await user.type(dialog.getByLabelText("Nome"), permission.name);
    await user.type(dialog.getByLabelText("Codice"), permission.code);
    await user.click(dialog.getByRole("button", { name: createLabel }));

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/permissions",
      expect.objectContaining({ method: "POST" }),
    );
    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog", { name: createLabel })).toBeNull();
  });

  it("does not send an archive request when the user cancels", async () => {
    const user = userEvent.setup();
    render(<PermissionsListView canManage permissions={[permission]} />);

    await user.click(screen.getByRole("button", { name: archiveLabel }));
    const dialog = within(screen.getByRole("alertdialog"));
    await user.click(dialog.getByRole("button", { name: "Annulla" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("archives the selected permission and refreshes the list after confirmation", async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ success: true }),
    });
    render(<PermissionsListView canManage permissions={[permission]} />);

    await user.click(screen.getByRole("button", { name: archiveLabel }));
    const dialog = within(screen.getByRole("alertdialog"));
    await user.click(dialog.getByRole("button", { name: "Archivia permesso" }));

    expect(mockFetch).toHaveBeenCalledWith(`/api/permissions/${permission.id}`, {
      method: "DELETE",
    });
    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
