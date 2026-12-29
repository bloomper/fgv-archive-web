import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ListenInSpexify } from "@/components/archive/listen-in-spexify";

const mocks = vi.hoisted(() => ({ getSpexifyTracks: vi.fn(), getApplications: vi.fn() }));

vi.mock("@/lib/archive/archive.server", () => ({ getSpexifyTracks: mocks.getSpexifyTracks }));
vi.mock("@/utils/applications.server", () => ({ getApplications: mocks.getApplications }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string, values: { album: string }) => `${key}:${values.album}`,
}));

const show = async () => render(await ListenInSpexify({ numberId: "n1" }));

describe("Listen in Spexify", () => {
  beforeEach(() => {
    mocks.getSpexifyTracks.mockReset();
    mocks.getApplications.mockResolvedValue([
      { id: "spexify", url: "https://spexify.test", current: false },
      { id: "archive", url: "/", current: true },
    ]);
  });

  it("links to each album with a recording once", async () => {
    mocks.getSpexifyTracks.mockResolvedValue([
      { trackId: "t1", albumId: "a1", albumTitle: "Ali Baba 1985" },
      { trackId: "t2", albumId: "a1", albumTitle: "Ali Baba 1985" },
      { trackId: "t3", albumId: "a2", albumTitle: "Samling" },
    ]);
    await show();
    expect(screen.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["listenInSpexify:Ali Baba 1985", "https://spexify.test/albums/a1"],
      ["listenInSpexify:Samling", "https://spexify.test/albums/a2"],
    ]);
  });

  it("shows nothing without a recording", async () => {
    mocks.getSpexifyTracks.mockResolvedValue([]);
    const { container } = await show();

    expect(container).toBeEmptyDOMElement();
  });

  it("neither asks nor shows anything for a user without access to Spexify", async () => {
    mocks.getApplications.mockResolvedValue([{ id: "archive", url: "/", current: true }]);
    const { container } = await show();

    expect(container).toBeEmptyDOMElement();
    expect(mocks.getSpexifyTracks).not.toHaveBeenCalled();
  });
});
