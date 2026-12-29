import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TrashActions } from "@/app/(app)/manage/trash/trash.client";

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  actions: {
    deleteFileAction: vi.fn(),
    deleteParentAction: vi.fn(),
    deleteVersionAction: vi.fn(),
    emptyTrashAction: vi.fn(),
    trashFileAction: vi.fn(),
    trashParentAction: vi.fn(),
    trashVersionAction: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/(app)/manage/actions.server", () => mocks.actions);
vi.mock("@bloomper/fgv-web-ui/shell/dialogs", () => ({ useDialogs: () => ({ confirm: mocks.confirm }) }));

const button = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });

describe("an item in the trash", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.confirm.mockResolvedValue(true);
    Object.values(mocks.actions).forEach((action) => action.mockResolvedValue({ ok: true, data: null }));
  });

  it.each([
    ["FILE", mocks.actions.trashFileAction, ["x", false], mocks.actions.deleteFileAction, ["x"]],
    ["VERSION", mocks.actions.trashVersionAction, ["x", false], mocks.actions.deleteVersionAction, ["x"]],
    [
      "MANUSCRIPT",
      mocks.actions.trashParentAction,
      ["MANUSCRIPT", "x", false],
      mocks.actions.deleteParentAction,
      ["MANUSCRIPT", "x"],
    ],
  ] as const)("a %s is restored, and deleted by an admin", async (kind, restore, restored, remove, removed) => {
    render(
      <TrashActions
        kind={kind}
        id="x"
        title="Trombon"
        admin
      />
    );
    await userEvent.click(button("restoreOf"));
    await waitFor(() => expect(restore).toHaveBeenCalledWith(...restored));
    await userEvent.click(button("deleteOf"));
    await waitFor(() => expect(remove).toHaveBeenCalledWith(...removed));
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ description: kind === "FILE" ? "deleteFileText" : "deleteText" })
    );
  });

  it("an editor only restores", () => {
    render(
      <TrashActions
        kind="FILE"
        id="x"
        title="Trombon"
        admin={false}
      />
    );
    expect(screen.queryByRole("button", { name: /^deleteOf/ })).not.toBeInTheDocument();
  });
});
