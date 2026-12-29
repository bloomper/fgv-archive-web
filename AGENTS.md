<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Spexarkiv Web — project notes

Next.js 16 App Router + React 19 frontend for Spexarkiv, FGV's archive of the spex' manuscripts and arrangements. It
is backed by `fgv-archive-server`'s GraphQL API and its plain HTTP endpoints for files, previews, zips, share links and
tus uploads. Stack and setup: `README.md`. Product spec: `fgv-archive-spec`. The scaffolding (auth, layout, i18n,
shadcn, dialogs, change log, CI) comes from `fgv-spexify-web`; keep them alike.

## Commands

- `npm run dev` (port 3005) / `build` / `start` — `dev` and `build` first copy pdf.js's assets to `public/pdfjs`
- `npm run lint`, `npm run typecheck` (covers `src/**` only)
- `npm run test` (Vitest), `npm run test:e2e` (Playwright on ports 3105/4105, `e2e/mock-backend.mjs` stands in for the
  server and Keycloak)
- `npm run gql-codegen` — regenerate `src/gql/` from a sibling `fgv-archive-server` checkout. Commit the result.

**Don't run `npm run format`**: `.prettierrc` uses 2 spaces and the code base 4.

## Conventions

- `"use client"` ⇔ `*.client.ts(x)`; `import "server-only"` and `"use server"` ⇔ `*.server.ts`. Exceptions:
  `src/auth.ts` and Next.js reserved file names.
- Cache Components is on. A page that fetches at the top needs a `loading.tsx`, and `(app)/layout.tsx` keeps
  `export const instant = false`. The root layout's metadata stays static.
- Cache Components keeps visited pages alive, so a client component that copies a server prop into state uses
  `useServerState` (`@bloomper/fgv-web-ui/hooks/use-server-state`), never `useState(prop)`; a form whose fields start from the
  server's values is keyed by the record's `lastModifiedAt` (`VersionForm`) or its content (`SettingsForm`).
- Locale is a cookie (`sv` default); messages in `messages/{sv,en}.json`, kept in step by `src/__tests__/messages.test.ts`.
- Auth: Better Auth + Keycloak, stateless. Its `/get-access-token`, `/refresh-token` and `/account-info` routes are
  disabled (`disabledPaths` in `src/auth.ts`), so browsers never see the tokens; the server calls `auth.api` directly. `getSessionContext()` in `src/utils/auth.server.ts` is the single entry
  point; roles come from `resource_access["fgv-archive"].roles`: `USER` (access), `EDITOR`, `ADMIN`. Gate pages with
  `withPolicyPage(Policies.<area>.require…)`; `Policies` are `app.requireAccess`, `editor.requireEditor`,
  `admin.requireAdmin`. The server enforces every rule anyway.
- No `NEXT_PUBLIC_*` variables: read config on the server at request time and pass it as props.
- Mutations are server actions in `src/app/(app)/manage/actions.server.ts` (editors) and
  `src/app/(app)/admin/actions.server.ts` (admins); they check ids, return `ActionResult` and revalidate the whole app
  (`revalidatePath("/", "layout")`), since material shows on many pages.

## Shared FGV UI

The theme, the shadcn components and the application shell come from `@bloomper/fgv-web-ui` (repo
`bloomper/fgv-web-ui`, published to GitHub Packages), shared by all eight FGV web applications:

- `@bloomper/fgv-web-ui/ui/<name>` for every shadcn component (`button`, `sidebar`, `dialog`, …). Don't add a local
  copy with `shadcn add`: the shell and the application must share one `SidebarProvider`, and a change that belongs in
  every application goes into the package.
- `shell/*`: `SiteHeader` (wrapped in `src/components/site-header.client.tsx` with Spexarkiv's own controls),
  `AppSwitcher`, `resolveApplications`, `SidebarBrand`, `NavMain`, `NavSecondary`, the toggles, `DataEmpty`, the
  status pages and the logos.
- **Pages** are a `Page` (`variant="content"` for articles and records, the default for lists and forms) with a
  `PageHeader` first (`title`, `description`, `actions`, `eyebrow`, `badges`), both from `shell/page-header`; a page's
  `loading.tsx` uses the same `Page`.
- **Confirmations** always ask in an alert dialog: `ConfirmButton` (`shell/confirm-button`), or
  `useDialogs().confirm` / `prompt` / `choose` (`shell/dialogs`, `DialogsProvider` in the `(app)` layout) inside a
  handler. Never `window.confirm` or `window.prompt`.
- `src/app/globals.css` imports `tailwindcss` and the package's `styles.css`, then only what is Spexarkiv's own. The brand
  colour on the page background (links, labels, active icons) is `text-link`; `primary` is for fills.
- The favicons in `src/app/` (`icon.svg`, `favicon.ico`, `apple-icon.png`) are Spexarkiv's switcher icon on the brand
  blue, generated in the package (`scripts/app-icons.mjs`).
- The shell's texts live in the package under `FgvUi`; `withFgvMessages` adds them wherever messages are loaded
  (`src/i18n/request.ts`, `src/app/layout.tsx`, `changeLocale` in `src/app/provider.client.tsx`), and
  `FgvShellProvider` there hands the shell `changeLocale` and Umami's `track`.
- What every application does alike is the package's too, never a local copy: `AppProvider` (wrapped in
  `src/app/provider.client.tsx`), `NavUser`, `LogoutButton`, the About, Support and error pages, `FormValidation`,
  `DatePicker`, `FileInput`, `SubmitButton`, `PeriodFilter`, `ChangeLog` (bound to this application's log in
  `src/components/audit/change-log.tsx`), `RunJobButton`, and in `server/` Umami, Gravatar and the login-error
  route. The package's README lists them. Roles, sessions and the GraphQL client are the application's own.
- Installing needs a token, even locally: `.npmrc` reads `NODE_AUTH_TOKEN` (a token with `read:packages`). CI uses
  `GITHUB_TOKEN`, and the image build gets it as the `npm_token` build secret.
- Vitest inlines the package (`server.deps.inline`) so the mocks in the setup file reach it.

## How Spexarkiv works in the web

- **Notes and keys** (`src/utils/music.ts`): the server's enums are ASCII (`C_SHARP`, `B_FLAT`); show them with
  `noteName`, `formatKey`, `formatKeys` (with modulations, "F-dur → G-dur") and `formatTransposition` ("B 8vb"). Swedish
  uses Swedish names (B♭ is B, B is H, E♭ is Ess, C♯ is Ciss …; minor keys in lower case, "h-moll"), English ♯ and ♭.
  `parseTonic`/`parseKey` accept what people type (`Bb`, `F#m`, `Ess-dur`, `h-moll`; B is B♭ in Swedish only).
- **Part filters** (`src/utils/filters.ts`): a page's filter is `?instruments=<ids>&pitches=<Pitch>`, comma separated;
  the API's zips take `instrumentIds` and `transpositions`. `PartFilterControls` toggles chips and replaces the address.
  A part matches when it carries any chosen instrument and is written in any chosen pitch.
  Instruments with the same name (Spexipedia has a task per category, e.g. several "Trumpet") are one chip that
  chooses all their ids (`instrumentChoices`). The search page passes `collapsible`: folded to one line showing only
  what is chosen, since the filter there only narrows the text hits to parts. It offers only instruments some part
  carries (`Instrument.partCount`, counted over the versions the caller sees; `getFilterInstruments`), plus any chosen.
- **Files** never go to the browser from the API directly: `/api/files/[id]` (`?download=true`), `/api/files/[id]/preview`,
  `/api/versions/[id]/zip`, `/api/versions/[id]/parts/zip`, `/api/spex/[id]/parts/zip` stream the server's answer with
  the user's token (`streamFromApi`, passing `Range`, `Content-Range`, `Accept-Ranges`, `Content-Disposition` and the
  server's `Content-Security-Policy`). Every such answer also gets `Content-Security-Policy: sandbox; default-src
'none'` and `nosniff` from the web (`FILE_CSP`): files are served on the web's origin, and the page CSP in `proxy.ts`
  does not cover `/api/*`. The server serves only PDFs and images inline.
  Addresses are built in `src/utils/links.ts`.
- **The reader** (`src/components/reader/`) is pdf.js (`pdfjs-dist`), loaded only in the browser, with its worker, fonts,
  CMaps and decoders from `public/pdfjs` (the CSP allows nothing else; `'wasm-unsafe-eval'`, for its decoders, only on
  the reader's pages, `isReaderPath`; elsewhere pdf.js uses its JavaScript fallbacks). Scripts keep `'unsafe-inline'`:
  a nonce needs every page rendered per request, which Cache Components' static shells rule out. It
  loads byte ranges (`disableAutoFetch`, `disableStream`), renders pages as they come into view with a text layer
  and gives back the canvas, text and pdf.js objects of pages that scroll far away (`useNear`), caps each canvas at
  pdf.js's own pixel limits (`outputRatio`: pdf.js draws on the CPU, on the main thread) and redraws only once a zoom
  or resize has settled; without these a long score crashed Chrome's tab. It has
  thumbnails, zoom (fit width / fit page), full screen, a page view for a music stand (tap the left or right quarter,
  arrow keys or a page-turner pedal) and keeps `?page=` in the address. Shortcuts: arrows, PageUp/PageDown, space,
  Home/End, `+`/`-`/`0`, `f`, `t`, `p`.
- **Restricted versions** list their files with a lock for users; `AccessRequest` asks the editors with a reason.
  Editors see the requests at `/manage/access-requests` (open first; `?show=handled|all`) and answer one with
  `ShareRequestButton`: a share link for exactly the requested files, named after the person, with a `mailto:` carrying
  the address, marking the request handled when the dialog closes (`ShareLinkButton`'s `afterCreate` and `onDone`).
  They can also mark requests handled, or open them again, by hand (`accessRequestHandle`).
  `/versions/[id]` (linked from the access request emails) redirects to the version in its parent's page; logging in
  from there comes back to it (`/api/auth/login?returnTo=`).
- **Numbers** are the archive's own until Spexipedia (spec 4.4): `/spex/[id]/numbers` pastes, adds, edits, reorders
  (drag or arrows), deletes a number without an arrangement and merges one that has one (`useDialogs().choose`).
- **Uploads** use tus through `/api/uploads/[[...path]]` (chunks of 50 MB, `proxyClientMaxBodySize` 55 MB). `FileManager`
  asks `fileGuess` for each dropped file, uploads it at once, and lets the editor correct the role, instruments (ordered,
  `InstrumentsPicker`), desk and transposition before `fileAdd`; a new part's transposition follows its first
  instrument's default until the editor picks one.
- **Trash** (`/manage/trash`): documents, arrangements, versions and single files. Editors move and restore, only admins
  delete for good. `FileManager`'s trash button moves a file there (`trashFileAction`); the server then hides it from
  every query, so nothing else in the web knows about trashed files.
- **Listen in Spexify** (`ListenInSpexify` on an arrangement): one link per album in `Number.spexifyTracks`, to
  `<SPEXIFY_WEB_URL>/albums/<id>`, only when `getApplications` has Spexify, i.e. the user has access to it. It is a query
  and a Suspense boundary of its own, so a slow Spexify never holds the page up.
- **Search hits on characters** lead to the spex' only document, or to the spex with its documents listed.
- **A spex' parts** (`/spex/[id]/parts`) list, per arrangement, `Arrangement.partsVersion(usedIn: <spex>)`: the version
  the zip takes, chosen by the server with the zip's own rule. Don't choose it in the web.
- **Share links** are shown once, right after they are made (`ShareLinkButton`), from a version, the spex page (each
  manuscript's and arrangement's recommended published version), chosen files, or a spex' instruments and
  transpositions (`/spex/[id]/parts`); editors rename, extend and revoke them under `/manage/share-links`. `/share/[token]` and `/share/[token]/files/[id]` live
  outside `(app)`: no login, no sidebar or switcher, no Umami (the tracker is only rendered by the `(app)` layout, and
  `/stats/api/send` drops anything naming `/share/`), `noindex` and no referrer. They read `sharedView` without the
  visitor's session (`src/lib/share/share.server.ts`), with the page's part filter (`files(parts)`; `allFiles` for the
  filter's choices); every file it lists has `canOpen: true`, and `sharedView.spex`, `instruments` and `transpositions`
  say when a link was made for instruments, which gets the zip in the order of the show, and their files through `/api/share/[token]/[...path]`, which
  passes only the share endpoints on, anonymously; expired and revoked links name who made them.
- **Dialogs**: never `window.confirm`, `window.prompt` or `window.alert`. Ask with `useDialogs()` (`confirm`, `prompt`,
  `choose`). The e2e fixture `noNativeDialogs` fails any test that opens a native dialog.
- **The change log** (`ChangeLog`, `RecordHistory`) is Spexify's; record kinds and their pages are in
  `src/app/(app)/manage/audit/links.ts`.
- **Editors** work under `/manage` and on `/versions/[id]/edit`, **admins** under `/admin`.
- **Publishing many at once** (`/manage/publish`, after a migration): `unpublishedVersions`, documents' and
  arrangements' apart, each with checkboxes; `versionsPublish(ids, kind)` publishes the selected, or with null ids every
  unpublished one of the kind, as `versionPublish` would each. Both leave out versions without files, except books'.
  Documents and arrangements are shown once they have a published version, so versions are all there is to publish.
- **Missing material** (`/manage/missing`): `missingManuscripts`/`missingArrangements(filter: MissingFilter)`, by
  default what has nothing at all; `?show=unpublished` also what has only unpublished versions, which links to the
  manuscript or arrangement (eye-off mark) instead of creating one. `?category=`, `?spex=` (an original) and `?q=`
  narrow both lists; numbers are grouped by spex (`<details>`, folded when there are many).
- **Command palette** (`CommandPalette`, Cmd/Ctrl+K, as in Spexregister and Nyuppsättning): the sidebar's pages for the
  user's roles, _new manuscript_, and a search of the archive for what was typed. The reader leaves Ctrl/Cmd keys alone.

## Look

The look is FGV's, the same as Spexregister's, Nyuppsättning's, Spexify's and Spexflix's: `Logo`, `LogoText` and
`LogoHome` from `@bloomper/fgv-web-ui/shell/`, and the colours in `@bloomper/fgv-web-ui/styles.css`. Don't give the
application a logo or colours of its own; its name, Spexarkiv, appears as text (the header's title, the share
pages). Its favicons (`src/app/icon.svg`, `favicon.ico`, `apple-icon.png`) are its switcher icon on the brand blue, from
the package. `src/app/globals.css` adds only pdf.js's text layer rules to the package's styles.

## Consent and visitor statistics

The cookie banner is c15t (`@bloomper/fgv-web-ui/shell/consent-manager`) in offline mode with only the `necessary`
category. Umami, self-hosted in `fgv-infra-deploy`, is reached server-side at `UMAMI_URL`: `src/app/stats/` serves the
tracker and forwards events. `@bloomper/fgv-web-ui/server/umami` renders nothing unless `UMAMI_URL` and `UMAMI_WEBSITE_ID` are
both set, and drops query strings. Events go through `track()` (`@bloomper/fgv-web-ui/shell/track`), enum values, counts and booleans
only: `access-request` (`files`), `arrangement-create`, `manuscript-create`, `version-publish` (`published`),
`file-upload` (`instruments`), `share-link-create` (`versions`, `files`, `instruments`), `command-palette` (`target`, the entry's id), and `data-umami-event` on the
download links and on `listen-in-spexify`.

## Application switcher

`AppSwitcher` and `resolveApplications` from `@bloomper/fgv-web-ui`, as in every FGV application; only the id in
`applications.server.ts` (`archive`) is Spexarkiv's own.

## Testing

- E2E specs per area: shell, no access, reading (browse, reader, filters, restricted, search), editing (upload, file
  metadata, key, share links, numbers), share links (logged out), admin, language, mobile (375 px, no sideways scroll).
  The mock backend keeps state per test (reset automatically), implements tus, byte ranges and the share endpoints, and
  makes small PDFs itself; `mock.state()` lets a spec check what the web sent. Personas: `admin`, `editor`, `user`,
  `listener` (a user with access to Spexify too), `noaccess`.
- Call `hydrated(page, selector)` before `setInputFiles`: a file chosen before React hydrates the input is lost.
- Unit tests in `__tests__/` beside the code. All test data is fictitious.
- Cache Components keeps visited routes mounted but hidden, so prefer role queries, and use `{exact: true}` for labels
  that are part of others.
