/** @jest-environment jsdom */

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { AddTeamPermissionDialog } from "../add-team-permission-dialog";

const mockFetch = jest.fn();
const mockRefresh = jest.fn();
const originalFetch = globalThis.fetch;

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

const teamId = 7;
const dialogLabel = "Aggiungi permesso";
const availablePermission = {
  code: "overview.read",
  description: null,
  id: "12",
  name: "View overview",
  status: "active",
};
const assignedPermission = {
  code: "overview.search",
  description: null,
  id: "23",
  name: "Search the overview",
  status: "active",
} as const;
const archivedPermission = {
  code: "overview.manage",
  description: null,
  id: "34",
  name: "Manage the overview",
  status: "archived",
};
const unrelatedPermission = {
  code: "logs.read",
  description: null,
  id: "45",
  name: "View logs",
  status: "active",
};
const availableResultName = `${availablePermission.name} ${availablePermission.code}`;

async function searchPermissions(
  assignedPermissions: ComponentProps<
    typeof AddTeamPermissionDialog
  >["permissions"] = [],
) {
  const user = userEvent.setup();
  render(
    <AddTeamPermissionDialog
      permissions={assignedPermissions}
      teamId={teamId}
      teamName="Operations"
    />,
  );

  await user.click(screen.getByRole("button", { name: dialogLabel }));
  const dialog = within(screen.getByRole("dialog", { name: dialogLabel }));
  await user.type(
    dialog.getByRole("textbox", { name: "Cerca tramite codice" }),
    "overview",
  );

  return { dialog, user };
}

describe("Add team permission dialog", () => {
  beforeEach(() => {
    mockFetch.mockReset().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: [
          availablePermission,
          assignedPermission,
          archivedPermission,
          unrelatedPermission,
        ],
      }),
    });
    globalThis.fetch = mockFetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("shows only active, unassigned permissions matching the search code", async () => {
    const { dialog } = await searchPermissions([
      { ...assignedPermission, id: Number(assignedPermission.id) },
    ]);

    expect(mockFetch).toHaveBeenCalledWith("/api/permissions");
    expect(
      await dialog.findByRole("button", { name: availableResultName }),
    ).toBeTruthy();
    for (const permission of [
      assignedPermission,
      archivedPermission,
      unrelatedPermission,
    ]) {
      expect(
        dialog.queryByRole("button", {
          name: `${permission.name} ${permission.code}`,
        }),
      ).toBeNull();
    }
  });

  it("assigns the selected permission, closes the dialog, and refreshes the team", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({ success: true }),
    });
    const { dialog, user } = await searchPermissions();

    await user.click(
      await dialog.findByRole("button", { name: availableResultName }),
    );

    expect(mockFetch).toHaveBeenNthCalledWith(
      2,
      `/api/teams/${teamId}/permissions`,
      {
        body: JSON.stringify({ permissionId: Number(availablePermission.id) }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    );
    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog", { name: dialogLabel })).toBeNull();
  });

  it("shows the assignment error and keeps the dialog open", async () => {
    const error = "The selected permission is no longer available.";
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({ error }),
    });
    const { dialog, user } = await searchPermissions();

    await user.click(
      await dialog.findByRole("button", { name: availableResultName }),
    );

    expect((await dialog.findByRole("alert")).textContent).toBe(error);
    expect(screen.queryByRole("dialog", { name: dialogLabel })).not.toBeNull();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
