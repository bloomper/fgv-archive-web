import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BulkPublish, type PublishItem } from "@/app/(app)/manage/publish/bulk-publish.client";
import { dialogs as makeDialogs } from "@/components/__tests__/fixtures";

const mocks = vi.hoisted(() => ({
  router: { refresh: vi.fn(), push: vi.fn() },
  toast: { success: vi.fn(), error: vi.fn() },
  actions: { publishVersionsAction: vi.fn() },
  dialogs: undefined as unknown as ReturnType<typeof makeDialogs>,
}));

vi.mock("next/navigation", () => ({ useRouter: () => mocks.router }));
vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("@/app/(app)/manage/actions.server", () => mocks.actions);
vi.mock("@bloomper/fgv-web-ui/shell/dialogs", () => ({ useDialogs: () => mocks.dialogs }));

const documents: PublishItem[] = [
  {
    id: "m1",
    href: "/versions/m1/edit",
    label: "Ali Baba, Original",
    detail: "Manus · Ali Baba 1985",
    restricted: false,
  },
  { id: "m2", href: "/versions/m2/edit", label: "Nobel, Original", detail: "Manus · Nobel 1975", restricted: false },
  { id: "m3", href: "/versions/m3/edit", label: "Sångboken, Skanning", detail: "Sångbok", restricted: false },
];
const arrangements: PublishItem[] = [
  { id: "a1", href: "/versions/a1/edit", label: "Ouvertyr, Original", detail: "Ali Baba 1985", restricted: true },
];

const list = (name: string) =>
  within(screen.getByRole("heading", { name: new RegExp(`^${name}`) }).closest("section")!);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.dialogs = makeDialogs();
  mocks.actions.publishVersionsAction.mockResolvedValue({ ok: true, data: 2 });
});

describe("BulkPublish", () => {
  it("publishes the selected document versions after a confirmation", async () => {
    render(
      <BulkPublish
        documents={documents}
        arrangements={arrangements}
      />
    );

    const docs = list("documents");

    expect(docs.getByRole("button", { name: /^publishSelected/ })).toBeDisabled();
    await userEvent.click(docs.getByRole("checkbox", { name: 'select:{"label":"Ali Baba, Original"}' }));
    await userEvent.click(docs.getByRole("checkbox", { name: 'select:{"label":"Sångboken, Skanning"}' }));
    await userEvent.click(docs.getByRole("button", { name: 'publishSelected:{"count":2}' }));

    await waitFor(() => expect(mocks.actions.publishVersionsAction).toHaveBeenCalledWith(["m1", "m3"], "MANUSCRIPT"));
    expect(mocks.dialogs.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'confirmSelected:{"count":2}' })
    );
    await waitFor(() => expect(mocks.toast.success).toHaveBeenCalledWith('published:{"count":2}'));
    expect(mocks.router.refresh).toHaveBeenCalled();
  });

  it("selects every item at once", async () => {
    render(
      <BulkPublish
        documents={documents}
        arrangements={arrangements}
      />
    );

    const docs = list("documents");

    await userEvent.click(docs.getByRole("checkbox", { name: "selectAll" }));
    expect(docs.getByRole("button", { name: 'publishSelected:{"count":3}' })).toBeEnabled();
  });

  it("publishes every unpublished arrangement version, and asks first", async () => {
    mocks.dialogs.confirm.mockResolvedValueOnce(false);
    render(
      <BulkPublish
        documents={documents}
        arrangements={arrangements}
      />
    );

    const arr = list("arrangements");

    expect(arr.getByText("restricted")).toBeInTheDocument();
    await userEvent.click(arr.getByRole("button", { name: 'publishAll:{"count":1}' }));
    expect(mocks.actions.publishVersionsAction).not.toHaveBeenCalled();

    await userEvent.click(arr.getByRole("button", { name: 'publishAll:{"count":1}' }));
    await waitFor(() => expect(mocks.actions.publishVersionsAction).toHaveBeenCalledWith(null, "ARRANGEMENT"));
  });

  it("shows an error from the server", async () => {
    mocks.actions.publishVersionsAction.mockResolvedValue({ ok: false, code: "FORBIDDEN", message: "Nej" });
    render(
      <BulkPublish
        documents={documents}
        arrangements={[]}
      />
    );

    await userEvent.click(list("documents").getByRole("button", { name: 'publishAll:{"count":3}' }));
    await waitFor(() => expect(mocks.toast.error).toHaveBeenCalledWith("Nej"));
    expect(screen.queryByRole("heading", { name: /^arrangements/ })).not.toBeInTheDocument();
  });

  it("says when there is nothing to publish", () => {
    render(
      <BulkPublish
        documents={[]}
        arrangements={[]}
      />
    );

    expect(screen.getByText("none")).toBeInTheDocument();
  });
});
