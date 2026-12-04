import { test } from "node:test";
import assert from "node:assert/strict";
import { BookOrbitClient } from "../src/bookorbit-client.js";

// Current BookOrbit answers dashboard scrollers with a `{ books, total }`
// envelope; upstream's client validates it. The legacy bare-array shape the
// older deployed build returned is no longer accepted.
test("shelf accepts the books envelope", async () => {
  const books = [{ id: 1, title: "Test", authors: [], files: [] }];
  const c = new BookOrbitClient({
    baseUrl: "https://example.test",
    token: "test-token",
    fetchImpl: (async () =>
      new Response(JSON.stringify({ books, total: 100 }))) as typeof fetch,
  });
  const shelf = await c.getBookShelf("recently-added", { limit: 2 });
  assert.equal(shelf.books.length, 1);
  assert.equal(shelf.books[0].id, 1);
});
