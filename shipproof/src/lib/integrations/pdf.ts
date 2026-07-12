/**
 * PDF export (placeholder).
 *
 * Today: the client report at /report/[id] is print-optimized HTML — users
 * export via the Print dialog ("Save as PDF"), which needs no dependencies.
 *
 * Planned upgrade paths (pick one):
 *  - Server-side: a route handler that renders /report/[id]?print=1 with
 *    Playwright/Chromium and returns page.pdf() — pixel-identical to print.
 *  - Client-side: react-pdf or html2pdf.js for offline export without a
 *    server browser (lower fidelity, zero infra).
 *
 * The report page already isolates print styles behind @media print, so
 * either path reuses the exact same markup.
 */
export const pdfExport = {
  id: "pdf",
  label: "PDF export",
  configured: false as const,
  description: "One-click PDF generation of client reports.",

  async exportReport(_auditId: string): Promise<Blob> {
    throw new Error(
      "Direct PDF export not configured. Use the browser Print dialog on the report page, or implement one of the paths in this file."
    );
  },
};
