import { createRoute, z } from "@hono/zod-openapi";
import { PublicAPIApp } from "~/server/public-api/hono";
import { sendEmail } from "~/server/service/email-service";
import { oneClickUnsubscribeUrl } from "~/server/public-api/one-click-unsubscribe";
import { replyHeadersFrom } from "~/server/public-api/reply-headers";
import { emailSchema } from "../../schemas/email-schema";

const route = createRoute({
  method: "post",
  path: "/v1/emails",
  request: {
    body: {
      required: true,
      content: {
        "application/json": {
          schema: emailSchema,
        },
      },
    },
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: z.object({ emailId: z.string().optional() }),
        },
      },
      description: "Retrieve the user",
    },
  },
});

function send(app: PublicAPIApp) {
  app.openapi(route, async (c) => {
    const team = c.var.team;

    let html = undefined;

    const _html = c.req.valid("json")?.html?.toString();

    if (_html && _html !== "true" && _html !== "false") {
      html = _html;
    }

    const requestData = c.req.valid("json");

    const email = await sendEmail({
      ...requestData,
      teamId: team.id,
      apiKeyId: team.apiKeyId,
      text: requestData.text ?? undefined,
      html: html,
      unsubUrl: oneClickUnsubscribeUrl(requestData.headers),
      replyHeaders: replyHeadersFrom(requestData.headers),
    });

    return c.json({ emailId: email?.id });
  });
}

export default send;
