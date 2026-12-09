import { describe, expect, it } from "vitest";
import { createApp } from "../src/index";
import { hashPin, verifyPin } from "../src/lib/crypto";
import { createTestEnv } from "./helpers/mock-d1";

describe("Admin API (CRUD, cover upload, bulk students import, usage reports)", () => {
  it("rejects missing or invalid Bearer token with 401", async () => {
    const { env } = createTestEnv();
    const app = createApp();

    const r1 = await app.request("/api/admin/documents", {}, env);
    expect(r1.status).toBe(401);

    const r2 = await app.request(
      "/api/admin/documents",
      { headers: { authorization: "Bearer wrong-token" } },
      env
    );
    expect(r2.status).toBe(401);
  });

  it("supports document CRUD and DELETE ?demo=true removes only demo rows", async () => {
    const { env } = createTestEnv();
    const app = createApp();
    const auth = {
      authorization: `Bearer ${env.ADMIN_API_TOKEN}`,
      "content-type": "application/json",
    };

    // Create real document
    const createRes = await app.request(
      "/api/admin/documents",
      {
        method: "POST",
        headers: auth,
        body: JSON.stringify({
          title: "Giáo trình Mạch điện tử công suất",
          code: "MĐ30",
          program_id: 1,
          subject_name: "Điện tử công suất",
          level: "cao_dang",
          doc_type: "giao_trinh",
          drive_file_id: "1RealDriveIdForCrudTest",
          is_demo: 0,
          is_published: 1,
        }),
      },
      env
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { document: { id: number; slug: string } };
    expect(created.document.slug).toBe("giao-trinh-mach-dien-tu-cong-suat");

    // Delete only demo documents
    const delDemo = await app.request(
      "/api/admin/documents?demo=true",
      { method: "DELETE", headers: { authorization: auth.authorization } },
      env
    );
    expect(delDemo.status).toBe(200);
    const delJson = (await delDemo.json()) as { deleted: number };
    expect(delJson.deleted).toBe(8);

    // Real document still exists
    const listRes = await app.request(
      "/api/admin/documents",
      { headers: { authorization: auth.authorization } },
      env
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { items: Array<{ id: number; is_demo: number }> };
    expect(listJson.items.length).toBe(1);
    expect(listJson.items[0]!.id).toBe(created.document.id);
    expect(listJson.items[0]!.is_demo).toBe(0);
  });

  it("validates cover MIME and 200 KB size limit and increments cover_version (Review Focus #5)", async () => {
    const { env } = createTestEnv();
    const app = createApp();
    const authHeader = `Bearer ${env.ADMIN_API_TOKEN}`;

    // Reject invalid MIME -> 400
    const badMime = await app.request(
      "/api/admin/documents/1/cover",
      {
        method: "PUT",
        headers: {
          authorization: authHeader,
          "content-type": "text/html",
        },
        body: "<script>alert(1)</script>",
      },
      env
    );
    expect(badMime.status).toBe(400);

    // Reject oversized > 200 KB -> 413
    const hugeSvg = `<svg xmlns="http://www.w3.org/2000/svg">${"a".repeat(210 * 1024)}</svg>`;
    const tooBig = await app.request(
      "/api/admin/documents/1/cover",
      {
        method: "PUT",
        headers: {
          authorization: authHeader,
          "content-type": "image/svg+xml",
        },
        body: hugeSvg,
      },
      env
    );
    expect(tooBig.status).toBe(413);

    // Accept valid SVG -> 200 & cover_version incremented to 2
    const okSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 600"><rect width="420" height="600" fill="#272996"/></svg>`;
    const okRes = await app.request(
      "/api/admin/documents/1/cover",
      {
        method: "PUT",
        headers: {
          authorization: authHeader,
          "content-type": "image/svg+xml",
        },
        body: okSvg,
      },
      env
    );
    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as { cover_version: number; cover_url: string };
    expect(okJson.cover_version).toBe(2);

    // Serving the uploaded cover returns the stored SVG
    const served = await app.request("/covers/trang-bi-dien-cong-nghiep?v=2", {}, env);
    expect(served.status).toBe(200);
    expect(await served.text()).toContain('fill="#272996"');
  });

  it("imports students incrementally preserving existing PINs and enforces plaintext CPU guard (Review Focus #4)", async () => {
    const { env, db } = createTestEnv();
    const app = createApp();
    const auth = {
      authorization: `Bearer ${env.ADMIN_API_TOKEN}`,
      "content-type": "application/json",
    };

    // > 25 plaintext PIN rows rejected with 400
    const tooManyPlaintext = Array.from({ length: 26 }, (_, i) => ({
      student_code: `SVPLAIN${i + 1}`,
      full_name: `Sinh viên ${i + 1}`,
      dob: "2006-01-01",
      class_name: "CĐ Điện K16",
      pin: "123456",
    }));
    const guardRes = await app.request(
      "/api/admin/students/import",
      {
        method: "POST",
        headers: auth,
        body: JSON.stringify({ students: tooManyPlaintext }),
      },
      env
    );
    expect(guardRes.status).toBe(400);

    // Pre-hashed import: update existing HTVTC2026 name without overwriting PIN, insert new SVNEW01
    const newHash = await hashPin("200506");
    const importRes = await app.request(
      "/api/admin/students/import",
      {
        method: "POST",
        headers: auth,
        body: JSON.stringify({
          students: [
            {
              student_code: "htvtc2026",
              full_name: "Nguyễn Minh Tuấn (Đã cập nhật)",
              dob: "2006-05-19",
              class_name: "CĐ Điện K16A",
              pin_hash: newHash,
            },
            {
              student_code: "SVNEW01",
              full_name: "Lê Văn Hùng",
              dob: "2006-05-20",
              class_name: "CĐ Ô tô K16A",
              pin_hash: newHash,
            },
          ],
          overwrite_pin: false,
        }),
      },
      env
    );
    expect(importRes.status).toBe(200);

    // Existing HTVTC2026 keeps old PIN (123456), NOT 200506; name updated
    const htvtcRow = db.sqlite
      .prepare("SELECT full_name, pin_hash FROM students WHERE student_code = 'HTVTC2026'")
      .get() as { full_name: string; pin_hash: string };
    expect(htvtcRow.full_name).toBe("Nguyễn Minh Tuấn (Đã cập nhật)");
    expect(await verifyPin("123456", htvtcRow.pin_hash)).toBe(true);
    expect(await verifyPin("200506", htvtcRow.pin_hash)).toBe(false);

    // Other existing student SVDEMO01 remains active
    const demoRow = db.sqlite
      .prepare("SELECT is_active FROM students WHERE student_code = 'SVDEMO01'")
      .get() as { is_active: number };
    expect(demoRow.is_active).toBe(1);

    // Reset PIN clears lockout & updates hash
    db.sqlite
      .prepare(
        "UPDATE students SET failed_attempts = 5, locked_until = '2099-01-01T00:00:00Z' WHERE student_code = 'SVNEW01'"
      )
      .run();
    const resetRes = await app.request(
      "/api/admin/students/SVNEW01/reset-pin",
      {
        method: "POST",
        headers: auth,
        body: JSON.stringify({ pin: "888888" }),
      },
      env
    );
    expect(resetRes.status).toBe(200);
    const afterReset = db.sqlite
      .prepare("SELECT failed_attempts, locked_until, pin_hash FROM students WHERE student_code = 'SVNEW01'")
      .get() as { failed_attempts: number; locked_until: string | null; pin_hash: string };
    expect(afterReset.failed_attempts).toBe(0);
    expect(afterReset.locked_until).toBeNull();
    expect(await verifyPin("888888", afterReset.pin_hash)).toBe(true);
  });

  it("exports usage report in JSON and UTF-8 BOM CSV formats", async () => {
    const { env, db } = createTestEnv();
    const app = createApp();
    const authHeader = `Bearer ${env.ADMIN_API_TOKEN}`;

    db.sqlite
      .prepare(
        `INSERT INTO access_logs (student_code, document_id, event_type, created_at) VALUES
         ('HTVTC2026', NULL, 'login', '2026-03-01T08:00:00.000Z'),
         ('HTVTC2026', 1, 'view_pdf', '2026-03-01T08:05:00.000Z')`
      )
      .run();

    const jsonRes = await app.request(
      "/api/admin/reports/usage?from=2026-03-01&to=2026-03-31&format=json",
      { headers: { authorization: authHeader } },
      env
    );
    expect(jsonRes.status).toBe(200);
    const report = (await jsonRes.json()) as {
      total_logins: number;
      total_views: number;
      unique_students: number;
      top_documents: Array<{ id: number; views: number }>;
    };
    expect(report.total_logins).toBe(1);
    expect(report.total_views).toBe(1);
    expect(report.unique_students).toBe(1);
    expect(report.top_documents[0]?.id).toBe(1);

    const csvRes = await app.request(
      "/api/admin/reports/usage?from=2026-03-01&to=2026-03-31&format=csv",
      { headers: { authorization: authHeader } },
      env
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    const csvBytes = new Uint8Array(await csvRes.arrayBuffer());
    expect(Array.from(csvBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const csvText = new TextDecoder("utf-8", { ignoreBOM: true }).decode(csvBytes);
    expect(csvText).toContain("Giáo trình Trang bị điện công nghiệp");
  });
});

describe("Agent CLI parsers (sync-drive & import-students)", () => {
  it("parses Drive folder paths and level/doc-type prefix tags cleanly", async () => {
    const { parseDriveEntry } = await import("../scripts/sync-drive.mjs");

    const e1 = parseDriveEntry("Điện công nghiệp", "[TC] Trang bị điện.pdf");
    expect(e1.programHint).toBe("Điện công nghiệp");
    expect(e1.level).toBe("trung_cap");
    expect(e1.docType).toBe("giao_trinh");
    expect(e1.title).toBe("Trang bị điện");

    const e2 = parseDriveEntry(
      "Cơ điện tử/Cao đẳng",
      "[CTDT] MĐ12 - Chương trình đào tạo.pdf"
    );
    expect(e2.programHint).toBe("Cơ điện tử");
    expect(e2.level).toBe("cao_dang");
    expect(e2.docType).toBe("chuong_trinh");
    expect(e2.code).toBe("MĐ12");
    expect(e2.title).toBe("Chương trình đào tạo");
  });

  it("parses student CSV with UTF-8 BOM, derives DDMMYY default PIN, normalizes code, and flags malformed rows", async () => {
    const { parseStudentsCsv } = await import("../scripts/import-students.mjs");

    const csv = `\uFEFFstudent_code,full_name,dob,class_name,pin
  sv202601 ,Nguyễn Văn An,15/08/2006,CĐ Điện K16A,
SV202602,Trần Thị Bình,2006-03-22,CĐ Ô tô K16B,4321
BADROW,,invalid-date,CĐ Hàn,`;

    const parsed = parseStudentsCsv(csv);
    expect(parsed.valid.length).toBe(2);
    expect(parsed.valid[0]).toEqual({
      student_code: "SV202601",
      full_name: "Nguyễn Văn An",
      dob: "2006-08-15",
      class_name: "CĐ Điện K16A",
      pin: "150806",
    });
    expect(parsed.valid[1]?.pin).toBe("4321");
    expect(parsed.errors.length).toBe(1);
    expect(parsed.errors[0]?.line).toBe(4);
  });
});
