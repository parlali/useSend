export type ReplyHeaders = { inReplyTo: string; references: string };

const messageId =
  /^<[\x21-\x3b\x3d\x3f-\x7e]{1,300}@[\x21-\x3b\x3d\x3f-\x7e]{1,300}>$/;

/**
 * Reads `In-Reply-To` and `References` from the `headers` of an API send, so an answer to a
 * message that never passed through useSend still lands in the reader's thread.
 *
 * Anything but plain message ids is ignored rather than rejected, because a bad header must
 * never stop a message. The length keeps the line under the 998 characters a mail server accepts.
 */
export function replyHeadersFrom(headers: unknown): ReplyHeaders | undefined {
  if (!headers || typeof headers !== "object") return undefined;

  const byName = new Map(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );
  const inReplyTo = byName.get("in-reply-to");
  if (typeof inReplyTo !== "string" || !messageId.test(inReplyTo)) {
    return undefined;
  }

  const references = byName.get("references");
  const valid =
    typeof references === "string" &&
    references.length <= 900 &&
    references.split(" ").every((id) => messageId.test(id));

  return { inReplyTo, references: valid ? references : inReplyTo };
}
