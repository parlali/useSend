import assert from "node:assert/strict";
import test from "node:test";
import { oneClickUnsubscribeUrl } from "./one-click-unsubscribe";

const post = { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
const url = "https://app.example.com/unsubscribe?token=abc&x=1";

test("reads the https address of a one-click pair", () => {
  assert.equal(oneClickUnsubscribeUrl({ "List-Unsubscribe": `<${url}>`, ...post }), url);
  assert.equal(
    oneClickUnsubscribeUrl({
      "list-unsubscribe": `<mailto:stop@example.com>, <${url}>`,
      "list-unsubscribe-post": "List-Unsubscribe=One-Click",
    }),
    url
  );
});

test("ignores everything that is not a complete one-click pair", () => {
  for (const headers of [
    undefined,
    null,
    "x",
    [],
    {},
    { "X-Probe": "1" },
    { "List-Unsubscribe": `<${url}>` },
    { "List-Unsubscribe": 5, ...post },
    { "List-Unsubscribe": "<mailto:stop@example.com>", ...post },
    { "List-Unsubscribe": "<http://app.example.com/u>", ...post },
    { "List-Unsubscribe": url, ...post },
    { "List-Unsubscribe": '<https://app.example.com/u"x>', ...post },
    { "List-Unsubscribe": `<${url}${"a".repeat(900)}>`, ...post },
  ]) {
    assert.equal(oneClickUnsubscribeUrl(headers), undefined);
  }
});

test("refuses an address that could add another header", () => {
  assert.equal(
    oneClickUnsubscribeUrl({
      "List-Unsubscribe": "<https://a.example/u\r\nBcc: x@example.com>",
      ...post,
    }),
    undefined
  );
});
