import { getCookie } from "hono/cookie";
import type { MiddlewareHandler } from "hono";
import { verifySession } from "../lib/crypto";
import type { AppEnv, SessionPayload } from "../lib/types";

export const SESSION_COOKIE_NAME = "htvtc_elib_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

export type AppVariables = {
  student: SessionPayload | null;
};

export type AppContextEnv = {
  Bindings: AppEnv;
  Variables: AppVariables;
};

export function buildSessionCookie(token: string, maxAge = SESSION_TTL_SECONDS): string {
  return `${SESSION_COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

export function buildClearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export const optionalStudent: MiddlewareHandler<AppContextEnv> = async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE_NAME);
  if (token && c.env.SESSION_SECRET) {
    const payload = await verifySession(token, c.env.SESSION_SECRET);
    c.set("student", payload);
  } else {
    c.set("student", null);
  }
  await next();
};

export const requireStudent: MiddlewareHandler<AppContextEnv> = async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE_NAME);
  if (!token || !c.env.SESSION_SECRET) {
    return c.json(
      { error: "Vui lòng đăng nhập bằng tài khoản sinh viên để tiếp tục." },
      401
    );
  }
  const payload = await verifySession(token, c.env.SESSION_SECRET);
  if (!payload) {
    return c.json(
      { error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." },
      401
    );
  }
  c.set("student", payload);
  await next();
};
