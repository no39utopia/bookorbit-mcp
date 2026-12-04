import { test } from "node:test";
import assert from "node:assert/strict";
import { BookOrbitClient } from "../src/bookorbit-client.js";

// The patched BookOrbit grants uploads by library role, not only by the global
// library_upload permission, so the MCP pre-check follows the caller's grant.
const libraries = [
  { id: 1, name: "Owned", accessLevel: "owner" },
  { id: 2, name: "Edited", accessLevel: "editor" },
  { id: 3, name: "Viewed", accessLevel: "viewer" },
  { id: 4, name: "Share", accessLevel: "owner", readOnly: true },
];

function client() {
  return new BookOrbitClient({
    baseUrl: "https://example.test",
    token: "test-token",
    fetchImpl: (async () => new Response(JSON.stringify(libraries))) as typeof fetch,
  });
}

test("owners and editors pass the upload gate", async () => {
  await client().assertLibraryUpload(1);
  await client().assertLibraryUpload(2);
});

test("viewers, read-only libraries and invisible libraries are refused", async () => {
  await assert.rejects(client().assertLibraryUpload(3), /owner or editor grant/);
  await assert.rejects(client().assertLibraryUpload(4), /read-only/);
  await assert.rejects(client().assertLibraryUpload(9), /not visible/);
});
