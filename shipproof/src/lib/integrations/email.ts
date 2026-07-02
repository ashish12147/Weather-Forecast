/**
 * Email delivery (placeholder).
 *
 * Planned implementation:
 *  1. Add a provider SDK (Resend is the least-config option; Postmark and
 *     SES also fit) behind this interface.
 *  2. Server route POST /api/email/report accepts { auditId, to } — renders
 *     the client email (src/lib/agency-templates.ts) plus a report link or
 *     attached PDF, and sends it.
 *  3. Log deliveries per audit for the client history view.
 *
 * Requires: RESEND_API_KEY (or provider equivalent), a verified sending
 * domain, and unsubscribe handling for anything non-transactional.
 */
export const emailDelivery = {
  id: "email",
  label: "Email delivery",
  configured: false as const,
  description: "Send client reports and audit summaries by email.",

  async sendReport(_auditId: string, _to: string): Promise<void> {
    throw new Error(
      "Email delivery not configured. Set a provider key and implement sendReport() — see the notes in this file."
    );
  },
};
