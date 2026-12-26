import { z } from "@hono/zod-openapi";

/**
 * Reusable Zod schema for a single email payload used in public API requests.
 */
export const emailSchema = z
  .object({
    to: z.string().or(z.array(z.string())),
    from: z.string(),
    subject: z.string().min(1).optional().openapi({
      description: "Optional when templateId is provided",
    }),
    templateId: z.string().optional().openapi({
      description: "ID of a template from the dashboard",
    }),
    variables: z.record(z.string()).optional(),
    replyTo: z.string().or(z.array(z.string())).optional(),
    cc: z.string().or(z.array(z.string())).optional(),
    bcc: z.string().or(z.array(z.string())).optional(),
    text: z.string().min(1).optional().nullable(),
    html: z.coerce.string().min(1).optional().nullable(),
    attachments: z
      .array(
        z.object({
          calendarMethod: z
            .enum([
              "REQUEST", "REPLY", "CANCEL", "PUBLISH",
              "ADD", "REFRESH", "COUNTER", "DECLINECOUNTER",
            ])
            .optional(),
          filename: z.string().min(1),
          content: z.string().min(1), // Consider base64 validation if needed
        })
      )
      .max(21)
      .refine((files) => {
        const events = files.filter((file) => file.calendarMethod).length;
        return events <= 1 && files.length - events <= 20;
      }, "At most one calendar event and 20 ordinary files are allowed.")
      .optional(),
    scheduledAt: z.string().datetime({ offset: true }).optional(), // Ensure ISO 8601 format with offset
    inReplyToId: z.string().optional().nullable(),
    headers: z.unknown().optional().openapi({
      type: "object",
      description:
        "Used for one-click unsubscribe (List-Unsubscribe with an https address together with List-Unsubscribe-Post) and, for single sends, for replies (In-Reply-To and References with message ids). Other headers are ignored.",
    }),
    // Envelope fields - when provided, these override the actual delivery recipients
    // while keeping the original to/cc/bcc in headers for proper email display
    envelopeTo: z.string().or(z.array(z.string())).optional().openapi({
      description: "Actual delivery recipients (SMTP envelope). When provided, to/cc/bcc are only used for headers.",
    }),
    envelopeCc: z.string().or(z.array(z.string())).optional().openapi({
      description: "Actual CC delivery recipients (SMTP envelope).",
    }),
    envelopeBcc: z.string().or(z.array(z.string())).optional().openapi({
      description: "Actual BCC delivery recipients (SMTP envelope).",
    }),
  })
  .refine(
    (data) => !!data.subject || !!data.templateId,
    "Either subject or templateId must be provided."
  )
  .refine(
    (data) => !!data.text || !!data.html,
    "Either text or html content must be provided."
  );
