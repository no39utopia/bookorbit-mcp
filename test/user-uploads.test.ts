import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import express from "express";
import type { BookOrbitClient } from "../src/bookorbit-client.js";
import { USER_UPLOAD_PATHS, UserUploads } from "../src/user-uploads.js";

const target = { libraryId: 7, filename: "a.pdf", format: "pdf" as const, maxBytes: 100 };

function account(name: string, log: string[]) {
  return {
    async uploadBook({ filename }: { filename: string }) {
      log.push(`${name}:${filename}`);
      return {
        httpStatus: 201,
        book: { bookId: 5, filename, format: "pdf", sizeBytes: 6 },
      };
    },
  } as unknown as BookOrbitClient;
}

test("an upload URL works once and only as the account that created it", async () => {
  const app = express();
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`;
  const uploads = new UserUploads(base);
  app.all(USER_UPLOAD_PATHS, uploads.route);
  const log: string[] = [];
  const [a, b] = [account("A", log), account("B", log)];
  const put = (url: string, headers = {}) =>
    fetch(url, { method: "PUT", body: "%PDF-1", headers });
  try {
    assert.equal(uploads.for(a), uploads.for(a));
    const urlA = uploads.for(a).create(target).url;
    const urlB = uploads.for(b).create(target).url;
    // A's token under B's path is unknown, and a browser is refused.
    const crossed = urlB.replace(/[^/]+$/, urlA.split("/").at(-1)!);
    assert.equal((await put(crossed)).status, 404);
    assert.equal((await put(urlA, { origin: "https://evil.example" })).status, 403);
    assert.deepEqual(log, []);
    const done = await put(urlA);
    assert.equal(done.status, 201);
    assert.equal(((await done.json()) as { bookId: number }).bookId, 5);
    assert.equal((await put(urlA)).status, 404);
    assert.equal((await put(urlB)).status, 201);
    assert.deepEqual(log, ["A:a.pdf", "B:a.pdf"]);
    assert.equal((await put(`${base}/a/unknown/upload/token`)).status, 404);
  } finally {
    server.close();
  }
});
