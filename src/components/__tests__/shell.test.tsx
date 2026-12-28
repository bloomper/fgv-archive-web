import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SidebarProvider } from "@bloomper/fgv-web-ui/ui/sidebar";
import { TooltipProvider } from "@bloomper/fgv-web-ui/ui/tooltip";
import { AppSidebar } from "@/components/app-sidebar.client";
import { SiteHeader } from "@/components/site-header.client";
import { AboutPage } from "@bloomper/fgv-web-ui/shell/about-page";
import { SupportPage } from "@bloomper/fgv-web-ui/shell/support-page";
import { HeaderSearch } from "@/components/header-search.client";
import { LoginButton } from "@/components/login-button.client";
import { NavSecondary } from "@bloomper/fgv-web-ui/shell/sidebar-parts";
import { LinkSegments, LinkTabs } from "@bloomper/fgv-web-ui/shell/link-tabs";
import { DataEmpty } from "@bloomper/fgv-web-ui/shell/data-empty";
import { HomeSection } from "@/components/home-section";
import { Logo } from "@bloomper/fgv-web-ui/shell/logo";
import { LogoHome } from "@bloomper/fgv-web-ui/shell/logo-home";
import { LogoText } from "@bloomper/fgv-web-ui/shell/logo-text";
import { Umami } from "@bloomper/fgv-web-ui/server/umami";

const mocks = vi.hoisted(() => ({ push: vi.fn(), pathname: "/", params: "" }));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: mocks.push, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(mocks.params),
}));
vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a
      href={href}
      {...rest}
    >
      {children}
    </a>
  ),
}));
vi.mock("next/script", () => ({ default: (props: { src: string }) => <script data-src={props.src} /> }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@bloomper/fgv-web-ui/hooks/use-is-client", () => ({ useIsClient: () => true }));
vi.mock("@bloomper/fgv-web-ui/shell/nav-user", () => ({ NavUser: () => <span>nav-user</span> }));
vi.mock("@bloomper/fgv-web-ui/shell/app-switcher", () => ({
  AppSwitcher: ({ title }: { title: string }) => <span>{title}</span>,
}));
// The language menu is tested in @bloomper/fgv-web-ui, with the shell provider it needs
vi.mock("@bloomper/fgv-web-ui/shell/toggles", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@bloomper/fgv-web-ui/shell/toggles")>()),
  LanguageToggle: () => null,
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the shell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.pathname = "/";
    mocks.params = "";
  });

  it("shows editors and admins more pages than users", () => {
    const sidebar = (roles: ("USER" | "EDITOR" | "ADMIN")[]) =>
      render(
        <TooltipProvider>
          <SidebarProvider>
            <AppSidebar
              roles={roles}
              accountUrl="https://auth/account"
            />
          </SidebarProvider>
        </TooltipProvider>
      );

    const user = sidebar(["USER"]);
    const userLinks = screen.getAllByRole("link").length;
    user.unmount();

    mocks.pathname = "/manage/share-links";
    sidebar(["USER", "EDITOR", "ADMIN"]);
    expect(screen.getAllByRole("link").length).toBeGreaterThan(userLinks);
    expect(screen.getByText("nav-user")).toBeInTheDocument();
  });

  it("groups the document kinds under one entry, alphabetically, marking the kind on its page", () => {
    mocks.pathname = "/documents/k2";
    render(
      <TooltipProvider>
        <SidebarProvider>
          <AppSidebar
            roles={["USER"]}
            accountUrl="https://auth/account"
            documentKinds={[
              { id: "k3", name: "Övrigt", nameSv: "Övrigt", nameEn: "Other", retired: false, documentCount: 1 },
              { id: "k2", name: "Program", nameSv: "Program", nameEn: "Programme", retired: false, documentCount: 1 },
              { id: "k1", name: "Manus", nameSv: "Manus", nameEn: "Manuscript", retired: false, documentCount: 2 },
            ]}
          />
        </SidebarProvider>
      </TooltipProvider>
    );
    expect(screen.queryByRole("link", { name: "Nav.documents" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nav.documents" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Manus" })).toHaveAttribute("href", "/documents/k1");
    expect(screen.getByRole("link", { name: "Program" })).toHaveAttribute("data-active", "true");
    // In alphabetical order, Ö last in Swedish
    const kinds = screen
      .getAllByRole("link")
      .map((link) => link.textContent)
      .filter((name) => ["Manus", "Program", "Övrigt"].includes(name ?? ""));
    expect(kinds).toEqual(["Manus", "Program", "Övrigt"]);
  });

  it("has a header with the menu button, search and the command palette", async () => {
    render(
      <TooltipProvider>
        <SidebarProvider>
          <SiteHeader
            applications={[]}
            roles={["USER"]}
          />
        </SidebarProvider>
      </TooltipProvider>
    );
    await userEvent.click(screen.getByRole("button", { name: "showMenu" }));
    expect(screen.getByRole("link", { name: "title" })).toHaveAttribute("href", "/search");
    expect(screen.getByRole("button", { name: "CommandPalette.open" })).toBeInTheDocument();
  });

  it("searches from the header", async () => {
    mocks.params = "q=finalen";
    render(<HeaderSearch />);
    const field = screen.getByRole("searchbox");

    expect(field).toHaveValue("finalen");
    await userEvent.clear(field);
    await userEvent.type(field, "kören{enter}");
    expect(mocks.push).toHaveBeenCalledWith("/search?q=k%C3%B6ren");
    await userEvent.clear(field);
    await userEvent.type(field, "{enter}");
    expect(mocks.push).toHaveBeenLastCalledWith("/search");
  });

  it("logs in back to the page, with its query", () => {
    mocks.pathname = "/versions/v1";
    mocks.params = "page=2";
    render(<LoginButton />);
    expect(screen.getByRole("link").getAttribute("href")).toContain(encodeURIComponent("/versions/v1?page=2"));
  });

  it("renders the about and support pages, the secondary links and small pieces", () => {
    render(
      <SidebarProvider>
        <AboutPage feedbackEmail="feedback@example.org" />
        <SupportPage supportEmail="support@example.org" />
        <NavSecondary items={[{ title: "Om", url: "/about", icon: Info }]} />
        <LinkTabs
          label="Vy"
          items={[
            { href: "/a", label: "A", active: true },
            { href: "/b", label: "B", active: false },
          ]}
        />
        <LinkSegments
          label="Typ"
          items={[{ href: "/c", label: "C", active: false }]}
        />
        <DataEmpty
          title="Inget"
          description="Här finns inget"
        />
        <HomeSection
          id="s"
          title="Senaste"
          more={{ href: "/spex", label: "Alla" }}
        >
          innehåll
        </HomeSection>
        <Logo />
        <LogoHome />
        <LogoText />
      </SidebarProvider>
    );
    expect(screen.getByRole("link", { name: "A" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Alla" })).toHaveAttribute("href", "/spex");
  });

  it("loads Umami only when it is configured", async () => {
    expect(await Umami()).toBeNull();
    vi.stubEnv("UMAMI_URL", "http://umami");
    vi.stubEnv("UMAMI_WEBSITE_ID", "w1");
    render((await Umami()) as React.ReactElement);
    expect(document.querySelector("script[data-src='/stats/script.js']")).not.toBeNull();
  });
});
