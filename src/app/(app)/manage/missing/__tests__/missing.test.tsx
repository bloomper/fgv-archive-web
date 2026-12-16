import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FilterBar, FilterChoice } from "@bloomper/fgv-web-ui/shell/url-filters";
import { MissingArrangementList, MissingManuscriptList } from "@/app/(app)/manage/missing/missing-lists";
import { groupBySpex, parseMissingSearch } from "@/app/(app)/manage/missing/missing";

const mocks = vi.hoisted(() => ({
  router: { replace: vi.fn(), refresh: vi.fn(), push: vi.fn() },
}));

vi.mock("next/navigation", () => ({ useRouter: () => mocks.router, usePathname: () => "/manage/missing" }));
vi.mock("@/app/(app)/manage/actions.server", () => ({ createArrangementAction: vi.fn() }));

const ID = "00000000-0000-7000-8000-000000000001";
const cleopatra = {
  id: "00000000-0000-7000-8000-0000000000a1",
  title: "Cleopatra",
  year: 2024,
  revival: false,
  parentId: null,
  categoryId: null,
  categoryName: "Chalmersspexet",
};
const aliBaba = { ...cleopatra, id: "00000000-0000-7000-8000-0000000000a2", title: "Ali Baba", year: 2020 };
const number = (id: string, title: string, spex: typeof cleopatra, arrangement: { id: string } | null = null) => ({
  id,
  act: 1,
  position: Number(id),
  title,
  spex,
  arrangement,
});

beforeEach(() => vi.clearAllMocks());

describe("parseMissingSearch", () => {
  it("keeps valid ids, trimmed text and the choice of unpublished", () => {
    expect(parseMissingSearch({ category: ID, spex: ID, q: "  Ouv ", show: "unpublished" })).toEqual({
      categoryId: ID,
      spexId: ID,
      q: "Ouv",
      unpublished: true,
    });
  });

  it("drops what is not an id or empty, and defaults to what is missing altogether", () => {
    expect(parseMissingSearch({ category: "x", spex: "1; drop", q: "   ", show: "other" })).toEqual({
      categoryId: null,
      spexId: null,
      q: null,
      unpublished: false,
    });
  });
});

describe("groupBySpex", () => {
  it("groups the numbers by spex in the order they come", () => {
    const groups = groupBySpex([
      number("1", "Ouvertyr", cleopatra),
      number("2", "Final", cleopatra),
      number("3", "Prolog", aliBaba),
    ]);

    expect(groups.map((group) => [group.spex.title, group.numbers.map((item) => item.title)])).toEqual([
      ["Cleopatra", ["Ouvertyr", "Final"]],
      ["Ali Baba", ["Prolog"]],
    ]);
  });
});

describe("MissingArrangementList", () => {
  it("counts the numbers per spex and never offers to create an arrangement a number already has", () => {
    render(
      <MissingArrangementList
        numbers={[
          number("1", "Ouvertyr", cleopatra, { id: "arr-1" }),
          number("2", "Final", cleopatra),
          number("3", "Prolog", aliBaba),
        ]}
      />
    );

    expect(screen.getByText("Cleopatra 2024").closest("summary")).toHaveTextContent('numberCount:{"count":2}');
    expect(screen.getByText("Ali Baba 2020").closest("summary")).toHaveTextContent('numberCount:{"count":1}');

    const overture = within(screen.getByText("Ouvertyr").closest("li")!);

    expect(overture.getByRole("link", { name: /openArrangement/ })).toHaveAttribute("href", "/arrangements/arr-1");
    expect(overture.getByRole("img", { name: "unpublished" })).toBeInTheDocument();
    expect(overture.queryByRole("button")).not.toBeInTheDocument();
    expect(
      within(screen.getByText("Final").closest("li")!).getByRole("button", { name: /createArrangementOf/ })
    ).toBeInTheDocument();
  });

  it("folds the groups when there are many", () => {
    const many = Array.from({ length: 6 }, (_, index) =>
      number(String(index + 1), `Nummer ${index + 1}`, { ...cleopatra, id: `spex-${index}`, year: 2000 + index })
    );

    const { container } = render(<MissingArrangementList numbers={many} />);

    expect(container.querySelectorAll("details[open]")).toHaveLength(0);
  });

  it("says when nothing is missing", () => {
    render(<MissingArrangementList numbers={[]} />);

    expect(screen.getByText("none")).toBeInTheDocument();
  });
});

describe("MissingManuscriptList", () => {
  it("links to a spex' unpublished manuscripts, or to adding one", () => {
    render(
      <MissingManuscriptList
        spex={[
          { ...cleopatra, manuscripts: [{ id: "man-1", title: "Cleopatra" }] },
          { ...aliBaba, manuscripts: [] },
        ]}
      />
    );

    const withManuscript = within(screen.getByRole("link", { name: "Cleopatra 2024" }).closest("li")!);

    expect(withManuscript.getByRole("link", { name: /Cleopatra$/ })).toHaveAttribute("href", "/manuscripts/man-1");
    expect(withManuscript.queryByRole("link", { name: "add" })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("link", { name: "Ali Baba 2020" }).closest("li")!).getByRole("link", { name: "add" })
    ).toHaveAttribute("href", `/manage/manuscripts/new?spex=${aliBaba.id}`);
  });
});

describe("FilterChoice", () => {
  const choice = (values: Record<string, string | undefined>) =>
    render(
      <FilterBar
        label="filters"
        values={values}
      >
        <FilterChoice
          name="show"
          label="show"
          options={[
            { value: "none", label: "Saknas helt" },
            { value: "unpublished", label: "Saknar publicerat" },
          ]}
        />
      </FilterBar>
    );

  it("starts at the first choice and puts another in the address, keeping the other filters", async () => {
    choice({ category: ID });

    expect(screen.getByRole("button", { name: "Saknas helt" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Saknar publicerat" }));
    expect(mocks.router.replace).toHaveBeenCalledWith(`/manage/missing?category=${ID}&show=unpublished`, {
      scroll: false,
    });
  });

  it("leaves the first choice out of the address", async () => {
    choice({ show: "unpublished" });

    expect(screen.getByRole("button", { name: "Saknar publicerat" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Saknas helt" }));
    expect(mocks.router.replace).toHaveBeenCalledWith("/manage/missing", { scroll: false });
  });
});
