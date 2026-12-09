import { Hono } from "hono";
import { hashPin, signSession, verifyPin } from "../lib/crypto";
import {
  formatDobDisplay,
  isValidPin,
  normalizeStudentCode,
} from "../lib/text";
import type { StudentProfile } from "../lib/types";
import {
  buildClearSessionCookie,
  buildSessionCookie,
  requireStudent,
  SESSION_TTL_SECONDS,
  type AppContextEnv,
} from "../middleware/auth";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

interface StudentRow {
  student_code: string;
  full_name: string;
  dob: string;
  class_name: string;
  pin_hash: string;
  failed_attempts: number;
  locked_until: string | null;
  is_active: number;
  last_login_at: string | null;
}

function toProfile(row: StudentRow): StudentProfile {
  return {
    student_code: row.student_code,
    full_name: row.full_name,
    dob: row.dob,
    dob_display: formatDobDisplay(row.dob),
    class_name: row.class_name,
    last_login_at: row.last_login_at,
  };
}

export const authRoutes = new Hono<AppContextEnv>();

// POST /api/auth/login
authRoutes.post("/api/auth/login", async (c) => {
  let body: { student_code?: string; pin?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Dữ liệu gửi lên không hợp lệ." }, 400);
  }

  const studentCode = normalizeStudentCode(String(body.student_code ?? ""));
  const pin = String(body.pin ?? "").trim();

  if (!studentCode || !pin) {
    return c.json({ error: "Vui lòng nhập đầy đủ Mã sinh viên và mã PIN." }, 400);
  }

  const student = await c.env.DB.prepare(
    `SELECT student_code, full_name, dob, class_name, pin_hash,
            failed_attempts, locked_until, is_active, last_login_at
     FROM students
     WHERE student_code = ?`
  )
    .bind(studentCode)
    .first<StudentRow>();

  if (!student || student.is_active !== 1) {
    return c.json({ error: "Mã sinh viên hoặc mã PIN không đúng." }, 401);
  }

  const now = new Date();
  if (student.locked_until) {
    const lockedUntil = new Date(student.locked_until);
    if (lockedUntil.getTime() > now.getTime()) {
      const remainMin = Math.max(
        1,
        Math.ceil((lockedUntil.getTime() - now.getTime()) / 60000)
      );
      return c.json(
        {
          error: `Tài khoản tạm khóa do nhập sai PIN nhiều lần. Vui lòng thử lại sau ${remainMin} phút.`,
        },
        429
      );
    }
  }

  const pinOk = await verifyPin(pin, student.pin_hash);
  if (!pinOk) {
    const nextAttempts = Number(student.failed_attempts ?? 0) + 1;
    const nowIso = now.toISOString();
    if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
      const lockUntilIso = new Date(
        now.getTime() + LOCKOUT_MINUTES * 60 * 1000
      ).toISOString();
      await c.env.DB.prepare(
        `UPDATE students
         SET failed_attempts = ?, locked_until = ?, updated_at = ?
         WHERE student_code = ?`
      )
        .bind(nextAttempts, lockUntilIso, nowIso, student.student_code)
        .run();

      console.log(
        JSON.stringify({
          event: "auth_lockout",
          student_code: student.student_code,
          locked_until: lockUntilIso,
        })
      );

      return c.json(
        {
          error: `Bạn đã nhập sai PIN ${MAX_FAILED_ATTEMPTS} lần liên tiếp. Tài khoản bị tạm khóa ${LOCKOUT_MINUTES} phút.`,
        },
        429
      );
    }

    await c.env.DB.prepare(
      `UPDATE students
       SET failed_attempts = ?, updated_at = ?
       WHERE student_code = ?`
    )
      .bind(nextAttempts, nowIso, student.student_code)
      .run();

    return c.json({ error: "Mã sinh viên hoặc mã PIN không đúng." }, 401);
  }

  const nowIso = now.toISOString();
  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE students
       SET failed_attempts = 0, locked_until = NULL, last_login_at = ?, updated_at = ?
       WHERE student_code = ?`
    ).bind(nowIso, nowIso, student.student_code),
    c.env.DB.prepare(
      `INSERT INTO access_logs (student_code, document_id, event_type, created_at)
       VALUES (?, NULL, 'login', ?)`
    ).bind(student.student_code, nowIso),
  ]);

  const nowSec = Math.floor(now.getTime() / 1000);
  const token = await signSession(
    {
      sub: student.student_code,
      iat: nowSec,
      exp: nowSec + SESSION_TTL_SECONDS,
    },
    c.env.SESSION_SECRET
  );

  c.header("Set-Cookie", buildSessionCookie(token));
  return c.json({
    student: toProfile({ ...student, last_login_at: nowIso }),
  });
});

// POST /api/auth/logout
authRoutes.post("/api/auth/logout", (c) => {
  c.header("Set-Cookie", buildClearSessionCookie());
  return c.json({ ok: true });
});

// GET /api/auth/me
authRoutes.get("/api/auth/me", requireStudent, async (c) => {
  const session = c.get("student")!;
  const student = await c.env.DB.prepare(
    `SELECT student_code, full_name, dob, class_name, pin_hash,
            failed_attempts, locked_until, is_active, last_login_at
     FROM students
     WHERE student_code = ? AND is_active = 1`
  )
    .bind(session.sub)
    .first<StudentRow>();

  if (!student) {
    c.header("Set-Cookie", buildClearSessionCookie());
    return c.json({ error: "Tài khoản không còn hiệu lực." }, 401);
  }

  return c.json({ student: toProfile(student) });
});

// POST /api/auth/change-pin
authRoutes.post("/api/auth/change-pin", requireStudent, async (c) => {
  const session = c.get("student")!;
  let body: { current_pin?: string; new_pin?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Dữ liệu gửi lên không hợp lệ." }, 400);
  }

  const currentPin = String(body.current_pin ?? "").trim();
  const newPin = String(body.new_pin ?? "").trim();

  if (!isValidPin(newPin)) {
    return c.json({ error: "Mã PIN mới phải gồm 4 đến 6 chữ số." }, 400);
  }

  const student = await c.env.DB.prepare(
    `SELECT student_code, pin_hash, is_active
     FROM students
     WHERE student_code = ? AND is_active = 1`
  )
    .bind(session.sub)
    .first<{ student_code: string; pin_hash: string; is_active: number }>();

  if (!student) {
    return c.json({ error: "Tài khoản không tồn tại." }, 404);
  }

  const valid = await verifyPin(currentPin, student.pin_hash);
  if (!valid) {
    return c.json({ error: "Mã PIN hiện tại không đúng." }, 400);
  }

  const newHash = await hashPin(newPin);
  const nowIso = new Date().toISOString();
  await c.env.DB.prepare(
    `UPDATE students SET pin_hash = ?, updated_at = ? WHERE student_code = ?`
  )
    .bind(newHash, nowIso, student.student_code)
    .run();

  return c.json({ ok: true, message: "Đổi mã PIN thành công." });
});
