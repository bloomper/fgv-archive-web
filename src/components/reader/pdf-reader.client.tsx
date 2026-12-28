"use client";

import * as React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize,
  Minimize,
  MoveHorizontal,
  PanelLeft,
  Rows3,
  Scan,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button, buttonVariants } from "@bloomper/fgv-web-ui/ui/button";
import { Spinner } from "@bloomper/fgv-web-ui/ui/spinner";
import { cn } from "@bloomper/fgv-web-ui/utils";
import { getPdfPage, openPdf, releaseCanvas, type RenderedPage, renderPage } from "./pdf.client";

type View = "scroll" | "page";
type Size = { width: number; height: number };

const STORAGE_KEY = "archive.reader";
const ZOOM_STEP = 1.25;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const GAP = 16;
/** How long the zoom or the window's size must hold before the pages are drawn again at it: until then they stretch. */
const SETTLE_MS = 150;

/** The value once it has held for `delay` ms; the first one at once. */
function useSettled<T>(value: T | null, delay: number): T | null {
  const [settled, setSettled] = useState<T | null>(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);

    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled ?? value;
}

/**
 * Whether an element is near enough to its scrolling container to be drawn: true once it comes within `load` of it,
 * false again once it is further than `keep`, so that what is far away gives its memory back. Always true when not
 * `lazy`.
 */
function useNear(holder: React.RefObject<HTMLElement | null>, lazy: boolean, load: string, keep: string): boolean {
  const [near, setNear] = useState(!lazy);

  useEffect(() => {
    const element = holder.current;

    if (!lazy || !element) {
      return;
    }

    // The scrolling container, not the window, so that the margins reach past what it clips
    const root = element.closest<HTMLElement>("[data-reader-scroller]");
    const loader = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), {
      root,
      rootMargin: `${load} 0px`,
    });
    const keeper = new IntersectionObserver(([entry]) => !entry.isIntersecting && setNear(false), {
      root,
      rootMargin: `${keep} 0px`,
    });

    loader.observe(element);
    keeper.observe(element);
    return () => {
      loader.disconnect();
      keeper.disconnect();
    };
  }, [holder, lazy, load, keep]);
  return near;
}

function readView(): View | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);

    return value === "scroll" || value === "page" ? value : null;
  } catch {
    return null;
  }
}

function storeView(view: View) {
  try {
    localStorage.setItem(STORAGE_KEY, view);
  } catch {
    // Private mode: the choice lasts as long as the page
  }
}

/**
 * Reads a PDF in the page with pdf.js: pages load as they are shown, with their text layer; page thumbnails, zoom
 * (fit to width or to the page), full screen, and a page view for a tablet on a music stand, where a tap on the left
 * or right half, the arrow keys or a page-turner pedal turn the page.
 */
export function PdfReader({
  src,
  title,
  subtitle,
  downloadHref,
  backHref,
  backLabel,
  initialPage = 1,
}: {
  /** The file's address in the web, which passes byte ranges on. */
  src: string;
  title: string;
  subtitle?: string;
  downloadHref?: string;
  backHref: string;
  backLabel: string;
  initialPage?: number;
}) {
  const t = useTranslations("Reader");
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef(new Map<number, HTMLDivElement>());
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState(false);
  const [base, setBase] = useState<Size | null>(null);
  const [area, setArea] = useState<Size>({ width: 0, height: 0 });
  const [page, setPage] = useState(Math.max(1, initialPage));
  const [view, setView] = useState<View>("scroll");
  const [zoom, setZoom] = useState(1);
  const [thumbnails, setThumbnails] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [pageInput, setPageInput] = useState(String(Math.max(1, initialPage)));
  const scrolledTo = useRef(false);
  const numPages = pdf?.numPages ?? 0;

  useEffect(() => {
    const stored = readView();

    if (stored) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after hydration
      setView(stored);
    }
    setThumbnails(window.innerWidth >= 1024);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let destroy: (() => void) | null = null;
    let opened: PDFDocumentProxy | null = null;

    openPdf(src).then(
      async ({ task, pdf: loading }) => {
        destroy = () => void task.destroy();
        try {
          const doc = await loading;

          opened = doc;
          const first = await getPdfPage(doc, 1);
          const { width, height } = first.getViewport({ scale: 1 });

          if (!cancelled) {
            setBase({ width, height });
            setPdf(doc);
            setPage((current) => Math.min(current, doc.numPages));
          }
        } catch {
          if (!cancelled) {
            setError(true);
          }
        }
      },
      () => setError(true)
    );

    return () => {
      cancelled = true;
      destroy?.();
      // A destroyed document can no longer give pages. Cache Components hides the reader rather than unmounting it
      // when the user goes elsewhere, and runs this effect again on the way back: the pages must not use the old one.
      const destroyed = opened;

      if (destroyed) {
        setPdf((current) => (current === destroyed ? null : current));
      }
    };
  }, [src]);

  useEffect(() => {
    const element = viewportRef.current;

    if (!element) {
      return;
    }

    const observer = new ResizeObserver(([entry]) =>
      setArea({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      })
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === rootRef.current);

    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const scale = useMemo(() => {
    if (!base || area.width === 0) {
      return 1;
    }

    const byWidth = (area.width - 2 * GAP) / base.width;
    const byPage = Math.min(byWidth, (area.height - 2 * GAP) / base.height);

    return Math.max(0.1, (view === "page" ? byPage : Math.min(byWidth, 1.6)) * zoom);
  }, [base, area, view, zoom]);
  // Zooming, a resize or the thumbnails opening redraw the pages near the viewport once, when it holds
  const drawScale = useSettled(pdf && base ? scale : null, SETTLE_MS) ?? scale;

  const goTo = useCallback(
    (target: number) => {
      if (numPages === 0) {
        return;
      }

      const next = Math.min(Math.max(1, target), numPages);

      setPage(next);
      setPageInput(String(next));
      if (view === "scroll") {
        pageRefs.current.get(next)?.scrollIntoView({ block: "start" });
      }
    },
    [numPages, view]
  );

  // Keeps the page in the address, so a reload or a shared link opens it, without a navigation
  useEffect(() => {
    if (numPages === 0) {
      return;
    }

    const url = new URL(window.location.href);

    url.searchParams.set("page", String(page));
    window.history.replaceState(window.history.state, "", url);
  }, [page, numPages]);

  // Opens the page asked for once the pages are laid out
  useEffect(() => {
    if (pdf && view === "scroll" && !scrolledTo.current && area.width > 0) {
      scrolledTo.current = true;
      if (page > 1) {
        requestAnimationFrame(() => pageRefs.current.get(page)?.scrollIntoView({ block: "start" }));
      }
    }
  }, [pdf, view, area.width, page]);

  // In the scroll view, the current page is the one under a line a third down the viewport
  useEffect(() => {
    const root = viewportRef.current;

    if (!pdf || view !== "scroll" || !root) {
      return;
    }

    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const line = root.getBoundingClientRect().top + root.clientHeight / 3;
        let current = 1;

        pageRefs.current.forEach((element, number) => {
          if (element.getBoundingClientRect().top <= line && number > current) {
            current = number;
          }
        });
        setPage(current);
        setPageInput(String(current));
      });
    };

    root.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("scroll", onScroll);
    };
  }, [pdf, view]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void rootRef.current?.requestFullscreen?.().catch(() => undefined);
    }
  }, []);

  const changeView = useCallback(
    (next: View) => {
      setView(next);
      setZoom(1);
      storeView(next);
      requestAnimationFrame(() => {
        if (next === "scroll") {
          pageRefs.current.get(page)?.scrollIntoView({ block: "start" });
        }
      });
    },
    [page]
  );

  const zoomBy = useCallback((factor: number) => {
    setZoom((current) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current * factor)));
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;

      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        target?.closest("input, textarea, select, [contenteditable=true]")
      ) {
        return;
      }

      const scrollView = view === "scroll";
      const actions: Record<string, () => void> = {
        ArrowRight: () => goTo(page + 1),
        ArrowLeft: () => goTo(page - 1),
        PageDown: () => goTo(page + 1),
        PageUp: () => goTo(page - 1),
        " ": () => goTo(event.shiftKey ? page - 1 : page + 1),
        Home: () => goTo(1),
        End: () => goTo(numPages),
        "+": () => zoomBy(ZOOM_STEP),
        "=": () => zoomBy(ZOOM_STEP),
        "-": () => zoomBy(1 / ZOOM_STEP),
        "0": () => setZoom(1),
        f: toggleFullscreen,
        t: () => setThumbnails((open) => !open),
        p: () => changeView(scrollView ? "page" : "scroll"),
      };

      if (!scrollView) {
        actions.ArrowDown = () => goTo(page + 1);
        actions.ArrowUp = () => goTo(page - 1);
      }

      const action = actions[event.key];

      if (action) {
        event.preventDefault();
        action();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, page, numPages, view, zoomBy, toggleFullscreen, changeView]);

  const pages = useMemo(() => Array.from({ length: numPages }, (_, index) => index + 1), [numPages]);

  return (
    <div
      ref={rootRef}
      className="bg-muted/40 flex h-[calc(100dvh-var(--header-height,0px))] min-h-0 flex-col"
      data-testid="pdf-reader"
    >
      <div
        role="toolbar"
        aria-label={t("toolbar")}
        className="bg-background flex flex-wrap items-center gap-1 border-b px-2 py-1.5 sm:gap-2 sm:px-3"
      >
        {!fullscreen && (
          <Link
            href={backHref}
            aria-label={backLabel}
            title={backLabel}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <ArrowLeft />
          </Link>
        )}
        <div className="mr-auto min-w-0 flex-1 basis-40">
          <h1 className="truncate text-sm font-semibold sm:text-base">{title}</h1>
          {subtitle && <p className="text-muted-foreground truncate text-xs">{subtitle}</p>}
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setThumbnails((open) => !open)}
          aria-pressed={thumbnails}
          aria-label={t("thumbnails")}
          title={t("thumbnails")}
          className="hidden sm:inline-flex"
        >
          <PanelLeft />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => goTo(page - 1)}
          disabled={page <= 1}
          aria-label={t("previous")}
          title={t("previous")}
        >
          <ChevronLeft />
        </Button>
        <form
          className="flex items-center gap-1 text-sm tabular-nums"
          onSubmit={(event) => {
            event.preventDefault();
            goTo(Number(pageInput) || page);
          }}
        >
          <input
            aria-label={t("page")}
            value={pageInput}
            inputMode="numeric"
            onChange={(event) => setPageInput(event.target.value.replace(/\D/g, ""))}
            onBlur={() => setPageInput(String(page))}
            className="bg-background h-8 w-10 rounded-md border text-center"
          />
          <span
            className="text-muted-foreground"
            aria-live="polite"
          >
            {t("of", { count: numPages })}
          </span>
        </form>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => goTo(page + 1)}
          disabled={page >= numPages}
          aria-label={t("next")}
          title={t("next")}
        >
          <ChevronRight />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => zoomBy(1 / ZOOM_STEP)}
          aria-label={t("zoomOut")}
          title={t("zoomOut")}
        >
          <ZoomOut />
        </Button>
        <span className="text-muted-foreground hidden w-12 text-center text-xs tabular-nums sm:inline">
          {Math.round(scale * 100)} %
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => zoomBy(ZOOM_STEP)}
          aria-label={t("zoomIn")}
          title={t("zoomIn")}
        >
          <ZoomIn />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setZoom(1)}
          aria-label={view === "page" ? t("fitPage") : t("fitWidth")}
          title={view === "page" ? t("fitPage") : t("fitWidth")}
        >
          {view === "page" ? <Scan /> : <MoveHorizontal />}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => changeView(view === "page" ? "scroll" : "page")}
          aria-pressed={view === "page"}
          aria-label={view === "page" ? t("scrollView") : t("pageView")}
          title={view === "page" ? t("scrollView") : t("pageView")}
        >
          {view === "page" ? <Rows3 /> : <BookOpen />}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={toggleFullscreen}
          aria-label={fullscreen ? t("exitFullscreen") : t("fullscreen")}
          title={fullscreen ? t("exitFullscreen") : t("fullscreen")}
        >
          {fullscreen ? <Minimize /> : <Maximize />}
        </Button>
        {downloadHref && (
          <a
            href={downloadHref}
            download
            data-umami-event="file-download"
            aria-label={t("download")}
            title={t("download")}
            className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          >
            <Download />
          </a>
        )}
      </div>

      <div className="flex min-h-0 flex-1">
        {/* There while the document loads, so that the pages are laid out at their width and drawn once */}
        {thumbnails && (
          <nav
            aria-label={t("thumbnails")}
            data-reader-scroller
            className="bg-background hidden w-36 shrink-0 overflow-y-auto border-r p-2 sm:block"
          >
            {pdf && (
              <ol className="space-y-2">
                {pages.map((number) => (
                  <li key={number}>
                    <button
                      type="button"
                      onClick={() => goTo(number)}
                      aria-current={number === page ? "page" : undefined}
                      aria-label={t("goToPage", { page: number })}
                      className={cn(
                        "block w-full rounded-md border-2 p-1 text-center text-xs",
                        number === page ? "border-primary" : "hover:border-border border-transparent"
                      )}
                    >
                      <Thumbnail
                        pdf={pdf}
                        number={number}
                        base={base}
                      />
                      <span className="tabular-nums">{number}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </nav>
        )}

        <div
          ref={viewportRef}
          data-reader-scroller
          tabIndex={-1}
          className="relative min-w-0 flex-1 overflow-auto outline-none"
          aria-label={title}
        >
          {error ? (
            <div className="flex h-full items-center justify-center p-6 text-center">
              <div className="space-y-3">
                <p
                  role="alert"
                  className="font-medium"
                >
                  {t("error")}
                </p>
                {downloadHref && (
                  <a
                    href={downloadHref}
                    download
                    className={buttonVariants({ variant: "outline" })}
                  >
                    <Download /> {t("download")}
                  </a>
                )}
              </div>
            </div>
          ) : !pdf || !base ? (
            <div className="text-muted-foreground flex h-full items-center justify-center gap-2 text-sm">
              <Spinner /> {t("loading")}
            </div>
          ) : view === "scroll" ? (
            <div className="flex flex-col items-center gap-4 py-4">
              {pages.map((number) => (
                <div
                  key={number}
                  ref={(element) => {
                    if (element) {
                      pageRefs.current.set(number, element);
                    } else {
                      pageRefs.current.delete(number);
                    }
                  }}
                  data-page={number}
                >
                  <PageView
                    pdf={pdf}
                    number={number}
                    scale={scale}
                    drawScale={drawScale}
                    base={base}
                    lazy
                    label={t("pageLabel", { page: number })}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="relative flex min-h-full items-center justify-center p-4">
              <PageView
                pdf={pdf}
                number={page}
                scale={scale}
                drawScale={drawScale}
                base={base}
                label={t("pageLabel", { page })}
              />
              {/* Tap zones for turning pages on a touch screen; the text stays selectable between them */}
              <button
                type="button"
                aria-label={t("previous")}
                onClick={() => goTo(page - 1)}
                className="focus-visible:bg-primary/5 absolute inset-y-0 left-0 w-1/4 cursor-w-resize"
              />
              <button
                type="button"
                aria-label={t("next")}
                onClick={() => goTo(page + 1)}
                className="focus-visible:bg-primary/5 absolute inset-y-0 right-0 w-1/4 cursor-e-resize"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Loads a page when it is about to be seen (or at once when not lazy) and draws it with its text layer at `drawScale`,
 * stretched to `scale` until that settles. A page that scrolls far away gives its canvas, its text and pdf.js's objects
 * for it (operators, decoded images) back, so a long score holds only the pages around the one being read.
 */
function PageView({
  pdf,
  number,
  scale,
  drawScale,
  base,
  lazy = false,
  label,
}: {
  pdf: PDFDocumentProxy;
  number: number;
  scale: number;
  drawScale: number;
  base: Size;
  lazy?: boolean;
  label: string;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const near = useNear(holder, lazy, "100%", "300%");
  const [page, setPage] = useState<PDFPageProxy | null>(null);
  const [rendering, setRendering] = useState(true);

  useEffect(() => {
    if (!near) {
      return;
    }

    let cancelled = false;
    let loaded: PDFPageProxy | null = null;

    getPdfPage(pdf, number).then(
      (proxy) => {
        if (!cancelled) {
          loaded = proxy;
          setPage(proxy);
        }
      },
      () => undefined
    );
    return () => {
      cancelled = true;
      setPage(null);
      // pdf.js waits for a drawing of the page still under way (its thumbnail) before it lets go
      loaded?.cleanup();
    };
  }, [pdf, number, near]);

  useEffect(() => {
    const element = canvas.current;
    const layer = text.current;

    if (!page || !element) {
      return;
    }

    setRendering(true);

    const rendered = renderPage(page, element, drawScale, { textLayer: layer, fill: true });

    rendered.done.then(
      () => setRendering(false),
      () => setRendering(false)
    );
    return () => rendered.cancel();
  }, [page, drawScale]);

  // Gone from near the viewport: the canvas's memory and the text's elements go at once
  useEffect(() => {
    const element = canvas.current;
    const layer = text.current;

    if (page) {
      return () => {
        releaseCanvas(element);
        layer?.replaceChildren();
      };
    }
  }, [page]);

  // The text follows the zoom while the page waits to be drawn again
  useEffect(() => {
    text.current?.style.setProperty("--total-scale-factor", String(scale));
  }, [scale]);

  const size = page ? page.getViewport({ scale }) : { width: base.width * scale, height: base.height * scale };

  return (
    <div
      ref={holder}
      role="img"
      aria-roledescription="page"
      aria-label={label}
      className="relative bg-white shadow-md"
      style={{ width: Math.floor(size.width), height: Math.floor(size.height) }}
    >
      {/* Empty until drawn: a canvas is 300 × 150 by default */}
      <canvas
        ref={canvas}
        width={0}
        height={0}
        className="block"
        aria-hidden
      />
      <div
        ref={text}
        className="textLayer"
      />
      {(rendering || !page) && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Spinner className="text-muted-foreground" />
        </div>
      )}
    </div>
  );
}

const THUMBNAIL_WIDTH = 112;

/**
 * A page drawn small when it scrolls into the thumbnails, and given back when it is far from them. pdf.js's objects for
 * the page go as soon as it is drawn: a scanned page's image is decoded at full size, many times what the thumbnail
 * needs.
 */
function Thumbnail({ pdf, number, base }: { pdf: PDFDocumentProxy; number: number; base: Size | null }) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const near = useNear(holder, true, "200px", "300%");
  const height = base ? Math.round((THUMBNAIL_WIDTH * base.height) / base.width) : 150;

  useEffect(() => {
    const element = canvas.current;

    if (!near || !element) {
      return;
    }

    let rendered: RenderedPage | null = null;
    let cancelled = false;

    getPdfPage(pdf, number).then(
      (page) => {
        if (!cancelled) {
          rendered = renderPage(page, element, THUMBNAIL_WIDTH / page.getViewport({ scale: 1 }).width);
          // A thumbnail that cannot be drawn stays blank
          rendered.done.then(
            () => page.cleanup(),
            () => undefined
          );
        }
      },
      () => undefined
    );
    return () => {
      cancelled = true;
      rendered?.cancel();
      releaseCanvas(element);
    };
  }, [pdf, number, near]);

  return (
    <div
      ref={holder}
      className="mx-auto mb-1 bg-white shadow-sm"
      style={{ width: THUMBNAIL_WIDTH, height }}
    >
      {/* Empty until drawn: a canvas is 300 × 150 by default */}
      <canvas
        ref={canvas}
        width={0}
        height={0}
        className="block"
        aria-hidden
      />
    </div>
  );
}
