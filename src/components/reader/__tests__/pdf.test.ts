import { describe, expect, it, vi } from "vitest";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { getPdfPage, outputRatio, renderPage } from "@/components/reader/pdf.client";

/** What pdf.js does once its document is destroyed: the transport is gone, and it throws at once. */
const gone = () => {
  throw new TypeError("Cannot read properties of null (reading 'sendWithPromise')");
};

describe("the reader's pdf.js helpers", () => {
  it("turns asking a destroyed document for a page into a rejection", async () => {
    const destroyed = { getPage: vi.fn(gone) } as unknown as PDFDocumentProxy;
    const page = {} as PDFPageProxy;
    const open = { getPage: vi.fn(async () => page) } as unknown as PDFDocumentProxy;

    await expect(getPdfPage(destroyed, 3)).rejects.toThrow("sendWithPromise");
    await expect(getPdfPage(open, 3)).resolves.toBe(page);
  });

  it("draws nothing for a page of a destroyed document, and says so in done", async () => {
    const page = {
      getViewport: () => ({ width: 100, height: 200 }),
      render: vi.fn(gone),
    } as unknown as PDFPageProxy;
    const rendered = renderPage(page, document.createElement("canvas"), 1);

    expect(() => rendered.cancel()).not.toThrow();
    await expect(rendered.done).rejects.toThrow("sendWithPromise");
  });

  it("draws at the screen's density, but never on a canvas past the pixel or side limit", () => {
    vi.stubGlobal("devicePixelRatio", 2);
    try {
      // An A4 page at 1.6: 952 × 1347 CSS pixels, 5.1 million canvas pixels at density 2
      expect(outputRatio(952, 1347, 2 ** 24)).toBe(2);
      // The same page zoomed four times would need 82 million; it gets 16.7 million
      const ratio = outputRatio(3808, 5389, 2 ** 24);

      expect(3808 * ratio * 5389 * ratio).toBeCloseTo(2 ** 24, -2);
      // A long, narrow page keeps within the longest side a canvas may have
      expect(10_000 * outputRatio(100, 10_000, 2 ** 30)).toBeLessThanOrEqual(16_384);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
