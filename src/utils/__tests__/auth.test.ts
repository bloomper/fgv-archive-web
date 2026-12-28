import { describe, expect, it } from "vitest";
import { extractRolesFromClaims, hasAccess, isAdmin, isEditor } from "@/utils/auth";

describe("extractRolesFromClaims", () => {
  it("reads the fgv-archive client roles only", () => {
    expect(
      extractRolesFromClaims({
        resource_access: {
          "fgv-archive": { roles: ["USER", "editor", "ADMIN", "USER", "SPEXFLIX"] },
          "fgv-spexregister": { roles: ["ADMIN"] },
        },
      })
    ).toEqual(["USER", "EDITOR", "ADMIN"]);
  });

  it("gives no roles without the claim", () => {
    expect(extractRolesFromClaims({})).toEqual([]);
    expect(extractRolesFromClaims({ resource_access: { "fgv-spexregister": { roles: ["USER"] } } })).toEqual([]);
  });
});

describe("role helpers", () => {
  it("tells access, editors and admins apart", () => {
    expect(hasAccess(["USER"])).toBe(true);
    expect(hasAccess(["ADMIN"])).toBe(false);
    expect(isEditor(["USER", "EDITOR"])).toBe(true);
    expect(isEditor(["USER", "ADMIN"])).toBe(true);
    expect(isEditor(["EDITOR"])).toBe(false);
    expect(isAdmin(["USER", "EDITOR"])).toBe(false);
    expect(isAdmin(["USER", "ADMIN"])).toBe(true);
  });
});
