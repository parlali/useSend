/**
 * Reads the one-click unsubscribe address (RFC 8058) from the `headers` of an API send.
 *
 * Only the complete pair counts: `List-Unsubscribe` with an https address and
 * `List-Unsubscribe-Post: List-Unsubscribe=One-Click`. Anything else is ignored rather
 * than rejected, because a bad header must never stop a sign-in code or a receipt.
 */
export function oneClickUnsubscribeUrl(headers: unknown): string | undefined {
  if (!headers || typeof headers !== "object") return undefined;

  const byName = new Map(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value])
  );
  const list = byName.get("list-unsubscribe");
  const post = byName.get("list-unsubscribe-post");

  if (typeof list !== "string" || typeof post !== "string") return undefined;
  if (post.trim().toLowerCase() !== "list-unsubscribe=one-click") {
    return undefined;
  }

  // Printable ASCII without spaces or angle brackets, so nothing can start a new header line.
  return list.match(/<(https:\/\/[\x21-\x3b\x3d\x3f-\x7e]+)>/i)?.[1];
}
