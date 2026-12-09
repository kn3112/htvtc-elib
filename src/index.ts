import { Hono } from "hono";
import type { AppEnv } from "./lib/types";
import type { AppContextEnv } from "./middleware/auth";
import { adminRoutes } from "./routes/admin";
import { authRoutes } from "./routes/auth";
import { pageRoutes } from "./routes/pages";
import { publicRoutes } from "./routes/public";
import { readerRoutes } from "./routes/reader";

export function createApp(): Hono<AppContextEnv> {
  const app = new Hono<AppContextEnv>();

  app.onError((err, c) => {
    console.error(
      JSON.stringify({
        event: "unhandled_error",
        path: c.req.path,
        method: c.req.method,
        message: err instanceof Error ? err.message : String(err),
      })
    );
    return c.json({ error: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau." }, 500);
  });

  app.get("/api/health", (c) =>
    c.json({ ok: true, service: "htvtc-elib" })
  );

  app.route("/", publicRoutes);
  app.route("/", authRoutes);
  app.route("/", readerRoutes);
  app.route("/", adminRoutes);
  app.route("/", pageRoutes);

  app.notFound(async (c) => {
    if (c.req.path.startsWith("/api/")) {
      return c.json({ error: "Not Found" }, 404);
    }
    if (c.env.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }
    return c.text("Not Found", 404);
  });

  return app;
}

const app = createApp();

export default {
  fetch(request: Request, env: AppEnv, ctx: ExecutionContext): Promise<Response> | Response {
    return app.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<AppEnv>;
