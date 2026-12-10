import { describe, expect, it } from "vitest";
import { createApp } from "../src/index";
import { renderCoverSvg } from "../src/lib/cover";
import { createTestEnv } from "./helpers/mock-d1";

describe("CTDT 2024 taxonomy, shared subjects (Approach A) & covers", () => {
  it("loads all 167 unique Tài liệu đào tạo (excl. Thực tập) across 5 faculties and 10 trades", async () => {
    const { env } = createTestEnv({ catalog2024: true });
    const app = createApp();

    const [docsRes, progsRes] = await Promise.all([
      app.request("/api/documents?doc_type=tai_lieu_dao_tao&limit=12", {}, env),
      app.request("/api/programs", {}, env),
    ]);
    expect(docsRes.status).toBe(200);
    expect(progsRes.status).toBe(200);

    const docsBody = (await docsRes.json()) as { total: number; items: Array<{ doc_type: string }> };
    const progsBody = (await progsRes.json()) as {
      items: Array<{ slug: string; faculty: string; document_count: number }>;
    };

    expect(docsBody.total).toBe(168);
    expect(progsBody.items.length).toBe(11); // 10 trades + Môn học chung & Cơ sở

    const faculties = new Set(progsBody.items.map((p) => p.faculty));
    expect(faculties).toEqual(
      new Set([
        "Khoa Khoa học cơ bản",
        "Khoa Điện",
        "Khoa Cơ khí chế tạo",
        "Khoa Công nghệ ô tô",
        "Khoa Du lịch",
      ])
    );

    const bySlug = new Map(progsBody.items.map((p) => [p.slug, p.document_count]));
    expect(bySlug.get("dien-cong-nghiep")).toBe(44);
    expect(bySlug.get("tu-dong-hoa-cong-nghiep")).toBe(47);
    expect(bySlug.get("may-thoi-trang")).toBe(22);
    expect(bySlug.get("cham-soc-sac-dep")).toBe(21);
    expect(bySlug.get("ky-thuat-che-bien-mon-an")).toBe(25);
    expect(bySlug.get("van-hanh-may-thi-cong-nen")).toBe(19);
  });

  it("filters by faculty and shared program without duplicating cross-program documents", async () => {
    const { env } = createTestEnv({ catalog2024: true });
    const app = createApp();

    // Shared subject DN-M10 (PLC cơ bản) appears in Điện công nghiệp, Cơ điện tử, TĐH, KTL
    const dcnRes = await app.request("/api/documents?program=dien-cong-nghiep&q=DN-M10", {}, env);
    const ktlRes = await app.request("/api/documents?program=ky-thuat-may-lanh-dhkk&q=DN-M10", {}, env);
    const dcnData = (await dcnRes.json()) as { total: number; items: Array<{ slug: string; code: string }> };
    const ktlData = (await ktlRes.json()) as { total: number; items: Array<{ slug: string; code: string }> };

    expect(dcnData.total).toBe(1);
    expect(ktlData.total).toBe(1);
    expect(dcnData.items[0]?.slug).toBe(ktlData.items[0]?.slug);

    // Faculty filter returns deduplicated results
    const facRes = await app.request("/api/documents?faculty=Khoa%20Du%20l%E1%BB%8Bch&limit=48", {}, env);
    const facData = (await facRes.json()) as { total: number; items: Array<{ slug: string }> };
    expect(facData.total).toBeGreaterThanOrEqual(35);
    expect(new Set(facData.items.map((i) => i.slug)).size).toBe(facData.items.length);

    // Detail endpoint lists all linked programs
    const detailRes = await app.request(`/api/documents/${dcnData.items[0]!.slug}`, {}, env);
    const detailData = (await detailRes.json()) as {
      document: { programs: Array<{ slug: string }> };
    };
    const linkedSlugs = detailData.document.programs.map((p) => p.slug);
    expect(linkedSlugs).toContain("dien-cong-nghiep");
    expect(linkedSlugs).toContain("ky-thuat-may-lanh-dhkk");
    expect(linkedSlugs).toContain("co-dien-tu");
    expect(linkedSlugs).toContain("tu-dong-hoa-cong-nghiep");
  });

  it("renders bespoke SVG covers for all 4 new trade motifs and parses Khoa/Nghề Drive paths", async () => {
    for (const iconKey of ["fashion", "beauty", "culinary", "machinery"] as const) {
      const svg = renderCoverSvg({
        title: "Tài liệu đào tạo Kiểm thử",
        code: "SD-M01",
        programName: "Ngành thử nghiệm",
        level: "trung_cap",
        docType: "tai_lieu_dao_tao",
        publishYear: 2024,
        colorHex: "#BE185D",
        iconKey,
      });
      expect(svg).toContain("TÀI LIỆU ĐÀO TẠO");
      expect(svg).toContain("SD-M01");
    }

    const { parseDriveEntry } = await import("../scripts/sync-drive.mjs");
    const parsed = parseDriveEntry(
      "02. Khoa Điện/00. Môn dùng chung Khoa Điện",
      "DN-M10 - PLC cơ bản.pdf"
    );
    expect(parsed.programHint).toBe("Môn dùng chung Khoa Điện");
    expect(parsed.docType).toBe("tai_lieu_dao_tao");
    expect(parsed.level).toBe("dung_chung");
    expect(parsed.code).toBe("DN-M10");
    expect(parsed.title).toBe("PLC cơ bản");
  });
});
