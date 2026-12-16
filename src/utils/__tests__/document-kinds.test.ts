import { describe, expect, it } from "vitest";
import { Book, FileText, ScrollText } from "lucide-react";
import {
  documentFilterOptions,
  filterDocumentGroups,
  groupBySpex,
  kindIcon,
  menuKinds,
  parseAliases,
} from "@/utils/document-kinds";
import { documentsHref, newDocumentHref } from "@/utils/links";

const kind = (id: string, documentCount: number, retired = false) => ({
  id,
  name: id,
  nameSv: id,
  nameEn: id,
  retired,
  documentCount,
});

describe("document kinds", () => {
  it("shows users the kinds with documents, and editors every kind in use too", () => {
    const kinds = [kind("Manus", 2), kind("Program", 0), kind("Gammal", 1, true), kind("Borta", 0, true)];

    expect(menuKinds(kinds, ["USER"]).map((k) => k.id)).toEqual(["Manus", "Gammal"]);
    expect(menuKinds(kinds, ["USER", "EDITOR"]).map((k) => k.id)).toEqual(["Manus", "Program", "Gammal"]);
  });

  it("guesses an icon from the names and aliases, else a plain document", () => {
    expect(kindIcon({ nameSv: "Manus", nameEn: "Manuscript" })).toBe(ScrollText);
    expect(kindIcon({ nameSv: "Häfte", nameEn: "Booklet", aliases: ["Sångbok"] })).toBe(Book);
    expect(kindIcon({ nameSv: "Affisch", nameEn: "Poster" })).toBe(FileText);
  });

  it("reads aliases one per line", () => {
    expect(parseAliases(" manuskript \r\n\nmanus\nmanuskript\n")).toEqual(["manuskript", "manus"]);
  });

  it("groups documents by spex, newest first, FGV's own last", () => {
    const old = { id: "s1", title: "Nobel", year: 1975 };
    const recent = { id: "s2", title: "Ali Baba", year: 1985 };
    const groups = groupBySpex([
      { id: "d1", spex: old },
      { id: "d2", spex: null },
      { id: "d3", spex: recent },
      { id: "d4", spex: old },
    ]);

    expect(groups.map((group) => [group.spex?.id ?? null, group.documents.map((d) => d.id)])).toEqual([
      ["s2", ["d3"]],
      ["s1", ["d1", "d4"]],
      [null, ["d2"]],
    ]);
  });

  it("links to a kind's documents and a new document", () => {
    expect(documentsHref("k1")).toBe("/documents/k1");
    expect(newDocumentHref()).toBe("/manage/manuscripts/new");
    expect(newDocumentHref({ kindId: "k1", spexId: "s1" })).toBe("/manage/manuscripts/new?kind=k1&spex=s1");
  });

  describe("filtering documents", () => {
    const gamla = { id: "s1", title: "Napoleon", year: 1990, categoryId: "c1", categoryName: "Gamla" };
    const klassiska = { id: "s2", title: "Caesar", year: 2001, categoryId: "c2", categoryName: "Chalmersspexet" };
    const groups = [
      { spex: klassiska, documents: [{ title: "Manus", authors: "Anna" }] },
      {
        spex: gamla,
        documents: [
          { title: "Manus", authors: "Bertil" },
          { title: "Utkast", authors: "Cecilia" },
        ],
      },
      { spex: null, documents: [{ title: "Napoleons testamente", authors: null }] },
    ];
    const spexIds = (shown: typeof groups) => shown.map((group) => group.spex?.id ?? null);

    it("keeps everything without a filter", () => {
      expect(filterDocumentGroups(groups, {})).toEqual(groups);
    });

    it("narrows by category and year, leaving out FGV's own", () => {
      expect(spexIds(filterDocumentGroups(groups, { categoryId: "c1" }))).toEqual(["s1"]);
      expect(spexIds(filterDocumentGroups(groups, { year: 2001 }))).toEqual(["s2"]);
      expect(spexIds(filterDocumentGroups(groups, { categoryId: "c1", year: 2001 }))).toEqual([]);
    });

    it("keeps a matching spex whole, else only the matching documents", () => {
      const shown = filterDocumentGroups(groups, { q: " napoleon " });

      expect(spexIds(shown)).toEqual(["s1", null]);
      expect(shown[0].documents).toHaveLength(2);
      expect(filterDocumentGroups(groups, { q: "cecilia" })[0].documents.map((d) => d.title)).toEqual(["Utkast"]);
    });

    it("offers the categories by name and the years newest first", () => {
      expect(documentFilterOptions(groups)).toEqual({
        categories: [
          { value: "c2", label: "Chalmersspexet" },
          { value: "c1", label: "Gamla" },
        ],
        years: [
          { value: "2001", label: "2001" },
          { value: "1990", label: "1990" },
        ],
      });
    });
  });
});
