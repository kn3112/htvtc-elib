import type { MiddlewareHandler } from "hono";
import { verifyBearerToken } from "../lib/crypto";
import type { AppContextEnv } from "./auth";

export const requireAdmin: MiddlewareHandler<AppContextEnv> = async (c, next) => {
  const authHeader = c.req.header("authorization");
  const expected = c.env.ADMIN_API_TOKEN;
  const ok = await verifyBearerToken(authHeader, expected);
  if (!ok) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  await next();
};
