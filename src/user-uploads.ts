import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import type { BookOrbitClient } from "./bookorbit-client.js";
import { sendJson } from "./http-util.js";
import { createUploadHandler } from "./upload-http.js";
import { UploadTickets, type UploadTarget } from "./upload-tickets.js";

/** Reports each new URL, so its account's route is there to serve it. */
class AccountTickets extends UploadTickets {
  constructor(
    publicUrl: string,
    private readonly onCreate: () => void,
  ) {
    super(publicUrl);
  }

  override create(target: UploadTarget) {
    this.onCreate();
    return super.create(target);
  }
}

/** Express paths for upload URLs, with and without the proxied /mcp prefix. */
export const USER_UPLOAD_PATHS = [
  "/a/:account/upload/:token",
  "/mcp/a/:account/upload/:token",
];

interface Entry {
  client: BookOrbitClient;
  tickets: UploadTickets;
  handle: ReturnType<typeof createUploadHandler>;
  usedAt: number;
}

/**
 * Upstream's one-time upload URLs for the multi-user server: each account's
 * client gets its own tickets, under a random path segment, so a URL can only
 * upload as the account that created it.
 */
export class UserUploads {
  private readonly entries = new Map<string, Entry>();

  /** `publicUrl` is MCP_PUBLIC_URL without a trailing slash. */
  constructor(private readonly publicUrl: string) {}

  for(client: BookOrbitClient): UploadTickets {
    const now = Date.now();
    let found: Entry | undefined;
    for (const [account, entry] of this.entries) {
      if (entry.client === client) found = entry;
      // Release idle accounts' clients; creating a URL registers them again.
      else if (now - entry.usedAt > 86_400_000) this.entries.delete(account);
    }
    if (!found) {
      const account = randomUUID();
      const tickets = new AccountTickets(`${this.publicUrl}/a/${account}`, () => {
        entry.usedAt = Date.now();
        this.entries.set(account, entry);
      });
      const entry: Entry = {
        client,
        tickets,
        handle: createUploadHandler(client, tickets),
        usedAt: now,
      };
      this.entries.set(account, entry);
      found = entry;
    }
    found.usedAt = now;
    return found.tickets;
  }

  readonly route = async (req: Request, res: Response): Promise<void> => {
    if (req.headers.origin !== undefined) {
      req.resume();
      sendJson(res, 403, { ok: false, error: "Forbidden: Origin refused." });
      return;
    }
    const entry = this.entries.get(String(req.params.account));
    if (!entry) {
      req.resume();
      sendJson(res, 404, {
        ok: false,
        error:
          "This upload URL is unknown or expired; get a new one from create_upload_url.",
        urlStillValid: false,
      });
      return;
    }
    entry.usedAt = Date.now();
    await entry.handle(req, res, String(req.params.token));
  };
}
