import { uuidOf } from "./constants";
import { answerDialog, expect, hydrated, test } from "./fixtures";

const VERSION = uuidOf(511);
const TRUMPET = uuidOf(205);
const FLUTE = uuidOf(201);

test.describe("Editing", () => {
  test("an editor uploads a file and corrects its instruments and transposition", async ({ page, loginAs, mock }) => {
    await loginAs("editor");
    await page.goto(`/versions/${VERSION}/edit`);
    await hydrated(page, "[data-testid=file-input]");
    await page
      .getByTestId("file-input")
      .setInputFiles({ name: "Trumpet 2.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });

    const upload = page.getByTestId("pending-upload");
    await expect(upload.getByText("Uppladdad")).toBeVisible();
    // Guessed from the name: a part for trumpet, desk 2, in B♭ (Swedish B)
    await expect(upload.getByLabel("Roll")).toHaveValue(uuidOf(303));
    await expect(upload.getByRole("list", { name: "Valda instrument" })).toContainText("Trumpet");
    await expect(upload.getByLabel("Stämma/pult")).toHaveValue("2");
    await expect(upload.getByLabel("Stämning", { exact: true })).toHaveValue("B_FLAT");

    await upload.getByLabel("Lägg till fler instrument").selectOption({ label: "Flöjt" });
    await upload.getByLabel("Stämning", { exact: true }).selectOption("C");
    await upload.getByRole("button", { name: "Lägg till filen" }).click();
    await expect(page.getByText("Trumpet 2 är tillagd")).toBeVisible();
    await expect(page.getByTestId("managed-file").filter({ hasText: "Trumpet 2" })).toBeVisible();

    const { fileAdds } = await mock.state();
    expect(fileAdds).toEqual([
      expect.objectContaining({
        versionId: VERSION,
        title: "Trumpet 2",
        instrumentIds: [TRUMPET, FLUTE],
        desk: "2",
        transposition: { pitch: "C", octave: 0 },
      }),
    ]);
  });

  test("a new part's transposition follows its first instrument until the editor picks one", async ({
    page,
    loginAs,
  }) => {
    await loginAs("editor");
    await page.goto(`/versions/${VERSION}/edit`);
    await hydrated(page, "[data-testid=file-input]");
    await page
      .getByTestId("file-input")
      .setInputFiles({ name: "Okänd.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });

    const upload = page.getByTestId("pending-upload");
    await expect(upload.getByText("Uppladdad")).toBeVisible();
    await upload.getByLabel("Lägg till instrument", { exact: true }).selectOption({ label: "Valthorn" });
    await expect(upload.getByLabel("Stämning", { exact: true })).toHaveValue("F");
  });

  test("an editor changes a part's instruments and transposition", async ({ page, loginAs, mock }) => {
    await loginAs("editor");
    await page.goto(`/versions/${VERSION}/edit`);
    await page.getByRole("button", { name: "Redigera Trombon" }).click();

    const form = page.getByRole("form", { name: "Redigera Trombon" });
    await form.getByLabel("Lägg till fler instrument").selectOption({ label: "Valthorn" });
    await form.getByLabel("Stämning", { exact: true }).selectOption("B_FLAT");
    await form.getByLabel("Oktav").selectOption("-1");
    await form.getByRole("button", { name: "Spara" }).click();
    await expect(page.getByText("Sparat")).toBeVisible();

    const { fileUpdates } = await mock.state();
    expect(fileUpdates).toEqual([
      {
        id: uuidOf(614),
        input: expect.objectContaining({
          instrumentIds: [uuidOf(206), uuidOf(207)],
          transposition: { pitch: "B_FLAT", octave: -1 },
        }),
      },
    ]);
  });

  test("an editor moves a file to the trash and restores it; an admin deletes it for good", async ({
    page,
    loginAs,
  }) => {
    const edit = `/versions/${uuidOf(511)}/edit`;

    await loginAs("editor");
    await page.goto(edit);
    await page.getByRole("button", { name: "Lägg Trombon i papperskorgen" }).click();
    await answerDialog(page, "Lägg i papperskorgen");
    await expect(page.getByRole("button", { name: "Lägg Trombon i papperskorgen" })).toHaveCount(0);

    await page.goto("/manage/trash");
    const row = page.getByRole("listitem").filter({ hasText: "Trombon" });
    await expect(row).toContainText("Ouvertyr, Original");
    // Only an admin deletes for good
    await expect(row.getByRole("button", { name: "Radera Trombon för gott" })).toHaveCount(0);
    await row.getByRole("button", { name: "Återställ Trombon" }).click();
    await expect(page.getByText("Papperskorgen är tom.")).toBeVisible();
    await page.goto(edit);
    await page.getByRole("button", { name: "Lägg Trombon i papperskorgen" }).click();
    await answerDialog(page, "Lägg i papperskorgen");
    await expect(page.getByRole("button", { name: "Lägg Trombon i papperskorgen" })).toHaveCount(0);

    await loginAs("admin");
    await page.goto("/manage/trash");
    await page.getByRole("button", { name: "Radera Trombon för gott" }).click();
    await answerDialog(page, "Radera");
    await expect(page.getByText("Papperskorgen är tom.")).toBeVisible();
  });

  test("an editor sets a version's key with modulations", async ({ page, loginAs }) => {
    await loginAs("editor");
    await page.goto(`/versions/${uuidOf(512)}/edit`);

    await page.getByLabel("Grundton").first().selectOption("E_FLAT");
    await page.getByRole("button", { name: "Lägg till modulation" }).click();
    await page.getByRole("group", { name: "Modulation 1" }).getByLabel("Grundton").selectOption("F");
    await page.getByRole("button", { name: "Spara", exact: true }).click();
    await expect(page.getByText("Sparat")).toBeVisible();

    await page.goto(`/arrangements/${uuidOf(411)}`);
    await expect(page.getByTestId("version-card").filter({ hasText: "Transponerad till D" })).toContainText(
      "Ess-dur → F-dur"
    );
  });

  test("an editor shares a version and sees the address once", async ({ page, loginAs, mock }) => {
    await loginAs("editor");
    await page.goto(`/versions/${VERSION}/edit`);
    await page.getByRole("button", { name: "Dela versionen" }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Vem är den till?").fill("Ali Baba 2028, bleck");
    await dialog.getByRole("button", { name: "Skapa länken" }).click();
    await expect(dialog.getByText("Kopiera adressen nu: den visas bara den här gången.")).toBeVisible();
    await expect(dialog.getByLabel("Delningslänkens adress")).toHaveValue(/\/share\/e2e-[0-9a-f]{32}$/);
    await dialog.getByRole("button", { name: "Klar" }).click();

    const { shareLinks } = await mock.state();
    expect(shareLinks[0]).toEqual(expect.objectContaining({ name: "Ali Baba 2028, bleck", versionIds: [VERSION] }));

    await page.goto("/manage/share-links");
    await expect(page.getByTestId("share-link").filter({ hasText: "Ali Baba 2028, bleck" })).toContainText("Giltig");
  });

  test("an editor shares a spex' recommended versions", async ({ page, loginAs, mock }) => {
    await loginAs("editor");
    await page.goto(`/spex/${uuidOf(11)}`);
    await page.getByRole("button", { name: "Dela spexets material (3 versioner)" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Skapa länken" }).click();
    await expect(page.getByRole("dialog").getByLabel("Delningslänkens adress")).toHaveValue(/\/share\//);

    const { shareLinks } = await mock.state();
    expect(shareLinks[0].versionIds).toEqual([uuidOf(501), uuidOf(511), uuidOf(521)]);
  });

  test("an editor revokes a share link in the app's own dialog", async ({ page, loginAs }) => {
    await loginAs("editor");
    await page.goto("/manage/share-links");
    await page.getByRole("button", { name: "Återkalla Ali Baba 2028, band" }).click();
    await answerDialog(page, "Återkalla");
    await expect(page.getByTestId("share-link").filter({ hasText: "Ali Baba 2028, band" })).toContainText("Återkallad");
  });

  test("an editor renames a share link", async ({ page, loginAs }) => {
    await loginAs("editor");
    await page.goto("/manage/share-links");
    await page.getByRole("button", { name: "Byt namn på Ali Baba 2028, band" }).click();
    await answerDialog(page, "Byt namn", "Ali Baba 2028, hela bandet");
    await expect(page.getByTestId("share-link").filter({ hasText: "Ali Baba 2028, hela bandet" })).toBeVisible();
  });

  test("an editor marks an access request handled", async ({ page, loginAs }) => {
    await loginAs("user");
    await page.goto(`/arrangements/${uuidOf(412)}`);
    await page.getByRole("button", { name: "Be om åtkomst" }).click();
    await page.getByRole("dialog").getByLabel("Varför behöver du dem?").fill("Vi sätter upp spexet 2028.");
    await page.getByRole("dialog").getByRole("button", { name: "Skicka" }).click();
    await expect(page.getByText("Förfrågan är skickad till redaktörerna")).toBeVisible();

    await loginAs("editor");
    await page.goto("/manage/access-requests");
    const request = page.getByTestId("access-request").filter({ hasText: "Vi sätter upp spexet 2028." });
    await request.getByRole("button", { name: "Markera förfrågan från Ulla Användare som hanterad" }).click();
    await expect(page.getByText("Inga öppna förfrågningar.")).toBeVisible();

    await page.getByRole("link", { name: "Hanterade" }).click();
    await expect(request).toContainText("av Erik Redaktör");
    await request.getByRole("button", { name: "Öppna förfrågan från Ulla Användare igen" }).click();
    await expect(page.getByText("Inga hanterade förfrågningar.")).toBeVisible();
  });

  test("an editor answers an access request with a share link for the requested files", async ({
    page,
    loginAs,
    mock,
  }) => {
    await loginAs("user");
    await page.goto(`/arrangements/${uuidOf(412)}`);
    await page.getByRole("button", { name: "Be om åtkomst" }).click();
    await page.getByRole("dialog").getByLabel("Varför behöver du dem?").fill("Bandet behöver stämmorna.");
    await page.getByRole("dialog").getByRole("button", { name: "Skicka" }).click();
    await expect(page.getByText("Förfrågan är skickad till redaktörerna")).toBeVisible();

    await loginAs("editor");
    await page.goto("/manage/access-requests");
    const request = page.getByTestId("access-request").filter({ hasText: "Bandet behöver stämmorna." });
    await request.getByRole("button", { name: "Dela filerna" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Vem är den till?")).toHaveValue("Ulla Användare, åtkomstförfrågan");
    await dialog.getByRole("button", { name: "Skapa länken" }).click();
    await expect(dialog.getByLabel("Delningslänkens adress")).toHaveValue(/\/share\/e2e-/);
    await expect(dialog.getByRole("link", { name: "Mejla länken till Ulla Användare" })).toHaveAttribute(
      "href",
      /^mailto:/
    );
    await dialog.getByRole("button", { name: "Klar" }).click();
    await expect(page.getByText("Inga öppna förfrågningar.")).toBeVisible();

    const { shareLinks } = await mock.state();
    expect(shareLinks[0]).toMatchObject({ name: "Ulla Användare, åtkomstförfrågan", versionIds: [] });
    expect(shareLinks[0].fileIds.length).toBeGreaterThan(0);
  });

  test("an editor creates a manuscript and lands on its first version", async ({ page, loginAs }) => {
    await loginAs("editor");
    await page.goto(`/manage/manuscripts/new?spex=${uuidOf(13)}`);
    // The first kind by default
    await expect(page.getByLabel("Dokumenttyp")).toHaveValue(uuidOf(801));
    await page.getByLabel("Författare").fill("Nina Nobel");
    await page.getByRole("button", { name: "Skapa dokument" }).click();

    await expect(page.getByRole("heading", { level: 1, name: /Redigera Original/ })).toBeVisible();
    await expect(page.getByText("Opublicerad").first()).toBeVisible();
  });

  test("an editor creates a document of FGV's own, then changes its kind and files it under a spex", async ({
    page,
    loginAs,
  }) => {
    await loginAs("editor");
    await page.goto(`/manage/manuscripts/new?kind=${uuidOf(802)}`);
    await expect(page.getByLabel("Dokumenttyp")).toHaveValue(uuidOf(802));
    await expect(page.getByText("Inget spex: ett av FGV:s egna dokument.")).toBeVisible();
    await page.getByLabel("Titel").fill("Jubileumsskrift");
    await page.getByRole("button", { name: "Skapa dokument" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /Redigera Original/ })).toBeVisible();

    await page.getByRole("link", { name: "← Jubileumsskrift" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Jubileumsskrift" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Program", exact: true }).last()).toHaveAttribute(
      "href",
      `/documents/${uuidOf(802)}`
    );
    await expect(page.getByText("FGV:s eget dokument")).toBeVisible();

    await page.getByRole("button", { name: "Redigera dokument" }).click();
    await page.getByRole("combobox", { name: "Dokumenttyp" }).selectOption({ label: "Synopsis" });
    await page.getByRole("textbox", { name: "Spex", exact: true }).fill("Nobel");
    await page
      .getByRole("list", { name: "Sökträffar" })
      .getByRole("button", { name: /Nobel 1975/ })
      .click();
    await page.getByRole("button", { name: "Spara" }).click();

    await expect(page.getByRole("main").getByRole("link", { name: "Nobel 1975" })).toHaveAttribute(
      "href",
      `/spex/${uuidOf(13)}`
    );
    await expect(page.getByRole("main").getByRole("link", { name: "Synopsis", exact: true })).toBeVisible();
  });

  test("an editor publishes every unpublished document version at once, after a confirmation", async ({
    page,
    loginAs,
    mock,
  }) => {
    await loginAs("editor");
    await page.goto("/manage/publish");

    const documents = page.locator("section").filter({ hasText: "Ali Baba, Utkast 2028" });
    await expect(documents.getByRole("link", { name: "Ali Baba, Utkast 2028" })).toBeVisible();
    await documents.getByRole("button", { name: "Publicera alla opublicerade (1)" }).click();
    await answerDialog(page, "Publicera");
    await expect(page.getByText("1 version publicerad")).toBeVisible();
    await expect(page.getByText("Inget att publicera.")).toBeVisible();

    const { versionsPublished } = await mock.state();
    expect(versionsPublished).toEqual([{ ids: null, kind: "MANUSCRIPT" }]);
  });

  test("an editor narrows the missing material and chooses what counts as missing", async ({ page, loginAs }) => {
    await loginAs("editor");
    await page.goto("/manage/missing");

    await expect(page.getByRole("button", { name: "Saknas helt" })).toHaveAttribute("aria-pressed", "true");
    const arrangements = page.locator("section").filter({ hasText: "Nummer utan arrangemang" });
    await expect(arrangements.locator("summary")).toHaveText(/Ali Baba 1985\s*1 nummer/);
    await expect(arrangements.getByRole("button", { name: /Finalen/ })).toBeVisible();
    await expect(arrangements.getByText("Ouvertyr")).toHaveCount(0);
    await expect(
      page.locator("section").filter({ hasText: "Spex utan manus" }).getByRole("link", { name: "Nobel 1975" })
    ).toBeVisible();

    await page.getByRole("button", { name: "Saknar publicerat" }).click();
    await expect(page).toHaveURL(/show=unpublished/);
    await expect(page.getByRole("button", { name: "Saknar publicerat" })).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("searchbox", { name: "Sök på titel" }).fill("ouv");
    await expect(page).toHaveURL(/q=ouv/);
    await expect(arrangements.getByText("Inget saknas.")).toBeVisible();
  });
});
