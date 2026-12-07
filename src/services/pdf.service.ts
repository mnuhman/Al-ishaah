interface JsPdfLike {
  getNumberOfPages(): number;
  setPage(page: number): void;
  setFontSize(size: number): void;
  setTextColor(r: number, g: number, b: number): void;
  text(text: string, x: number, y: number, options?: { align?: "left" | "center" | "right" }): void;
  internal: { pageSize: { getWidth(): number; getHeight(): number } };
  save(name: string): void;
}

interface Html2PdfWorker {
  set(options: Record<string, unknown>): Html2PdfWorker;
  from(element: HTMLElement): Html2PdfWorker;
  toPdf(): Html2PdfWorker;
  get(key: "pdf"): Promise<JsPdfLike>;
}

interface Html2PdfFactory {
  (): Html2PdfWorker;
}

async function loadHtml2Pdf(): Promise<Html2PdfFactory> {
  const module = await import("html2pdf.js");
  return (module.default ?? module) as unknown as Html2PdfFactory;
}

function addPageNumbers(pdf: JsPdfLike) {
  const total = pdf.getNumberOfPages();
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  for (let page = 1; page <= total; page += 1) {
    pdf.setPage(page);
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`${page} / ${total}`, width - 10, height - 8, { align: "right" });
  }
}

export async function downloadElementAsPdf(
  element: HTMLElement,
  filename: string,
  options: { withPageNumbers?: boolean } = {},
): Promise<void> {
  await document.fonts.ready;
  const html2pdf = await loadHtml2Pdf();
  const worker = html2pdf()
    .set({
      margin: [14, 14, 18, 14],
      filename,
      image: { type: "jpeg", quality: 0.96 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", logging: false },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: { mode: ["css", "legacy"], avoid: [".pdf-avoid-break", "h1", "h2", "h3"] },
    })
    .from(element)
    .toPdf();

  const pdf = await worker.get("pdf");
  if (options.withPageNumbers !== false) addPageNumbers(pdf);
  pdf.save(filename);
}

export function safePdfFilename(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9\p{Script=Malayalam}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return `${base || "writing"}.pdf`;
}
