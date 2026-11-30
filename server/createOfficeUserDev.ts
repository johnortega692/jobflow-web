import type { IncomingMessage, ServerResponse } from "node:http";
import { createOfficeUser } from "./createOfficeUserCore";

/** Vite dev handler for POST /api/create-office-user */
export function createOfficeUserMiddleware() {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = req.url?.split("?")[0] ?? "";
    if (path !== "/api/create-office-user") {
      next();
      return;
    }

    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.end();
      return;
    }

    if (req.method !== "POST") {
      res.statusCode = 405;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "Method not allowed" }));
      return;
    }

    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk as Buffer));
    req.on("end", () => {
      void (async () => {
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
            email?: string;
            password?: string;
          };
          const result = await createOfficeUser(req.headers.authorization, body);
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(result));
        } catch (e) {
          const message = e instanceof Error ? e.message : "Could not create that account.";
          const denied = message.includes("Sign in") || message.includes("session") || message.includes("Only an admin");
          res.statusCode = denied ? 401 : 400;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: message }));
        }
      })();
    });
  };
}
