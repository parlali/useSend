import assert from "node:assert/strict";
import test from "node:test";
import { replyHeadersFrom } from "./reply-headers";

const id = "<1798263321448309405.1798263321@example.com>";
const older = "<first@example.com>";

test("reads the message a reply belongs to", () => {
  assert.deepEqual(
    replyHeadersFrom({ "In-Reply-To": id, References: `${older} ${id}` }),
    {
      inReplyTo: id,
      references: `${older} ${id}`,
    },
  );
  assert.deepEqual(replyHeadersFrom({ "in-reply-to": id }), {
    inReplyTo: id,
    references: id,
  });
});

test("ignores anything that is not a message id", () => {
  for (const headers of [
    undefined,
    null,
    "x",
    [],
    {},
    { References: id },
    { "In-Reply-To": 5 },
    { "In-Reply-To": "" },
    { "In-Reply-To": "no-brackets@example.com" },
    { "In-Reply-To": "<no-domain>" },
    { "In-Reply-To": `${id} ${id}` },
    { "In-Reply-To": `<${"a".repeat(301)}@example.com>` },
  ]) {
    assert.equal(replyHeadersFrom(headers), undefined);
  }
});

test("refuses a value that could add another header", () => {
  for (const bad of [
    `${id}\r\nBcc: x@example.com`,
    `${id}\n`,
    "<a@b\r\nBcc: c@d>",
    "<a b@c>",
  ]) {
    assert.equal(replyHeadersFrom({ "In-Reply-To": bad }), undefined);
    assert.deepEqual(replyHeadersFrom({ "In-Reply-To": id, References: bad }), {
      inReplyTo: id,
      references: id,
    });
  }
  assert.deepEqual(
    replyHeadersFrom({
      "In-Reply-To": id,
      References: Array(40).fill(id).join(" "),
    }),
    { inReplyTo: id, references: id },
  );
});
