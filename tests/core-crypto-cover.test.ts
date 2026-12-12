import { describe, expect, it } from "vitest";
import {
  hashPin,
  isValidPinHash,
  signSession,
  verifyBearerToken,
  verifyPin,
  verifySession,
} from "../src/lib/crypto";
import {
  defaultPinFromDob,
  escapeXml,
  formatDobDisplay,
  isValidPin,
  normalizeSearchText,
  normalizeStudentCode,
  parseDobToIso,
  slugify,
} from "../src/lib/text";
import { renderCoverSvg } from "../src/lib/cover";

describe("text utilities", () => {
  it("normalizes Vietnamese accents including đ and Đ (Review Focus #1)", () => {
    expect(normalizeSearchText("Điện công nghiệp - ĐHKK")).toBe(
      "dien cong nghiep dhkk"
    );
    expect(normalizeSearchText("Đồ án Tự động hóa & Điều khiển")).toBe(
      "do an tu dong hoa dieu khien"
    );
  });

  it("slugifies Vietnamese titles cleanly", () => {
    expect(slugify("Giáo trình Điện công nghiệp (CĐ)")).toBe(
      "giao-trinh-dien-cong-nghiep-cd"
    );
  });

  it("normalizes student code and validates PIN/DOB helpers", () => {
    expect(normalizeStudentCode("  htvtc2026  ")).toBe("HTVTC2026");
    expect(isValidPin("1234")).toBe(true);
    expect(isValidPin("123456")).toBe(true);
    expect(isValidPin("123")).toBe(false);
    expect(isValidPin("1234567")).toBe(false);
    expect(isValidPin("12ab")).toBe(false);
    expect(parseDobToIso("15/08/2006")).toBe("2006-08-15");
    expect(parseDobToIso("2006-08-15")).toBe("2006-08-15");
    expect(formatDobDisplay("2006-08-15")).toBe("15/08/2006");
    expect(defaultPinFromDob("2006-08-15")).toBe("150806");
  });

  it("escapes XML special characters", () => {
    expect(escapeXml(`Kỹ thuật & <ĐHKK> "2026" 'A'`)).toBe(
      "Kỹ thuật &amp; &lt;ĐHKK&gt; &quot;2026&quot; &apos;A&apos;"
    );
  });
});

describe("crypto utilities", () => {
  it("hashes and verifies 4-6 digit PINs with salted PBKDF2-SHA256", async () => {
    const hash = await hashPin("123456");
    expect(hash).toMatch(/^pbkdf2_sha256\$\d+\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
    expect(isValidPinHash(hash)).toBe(true);
    expect(isValidPinHash("not-a-hash")).toBe(false);
    expect(await verifyPin("123456", hash)).toBe(true);
    expect(await verifyPin("654321", hash)).toBe(false);
  });

  it("signs and verifies session tokens and rejects tampered or expired tokens", async () => {
    const secret = "test-session-secret-32-chars-minimum";
    const now = Math.floor(Date.now() / 1000);
    const token = await signSession(
      { sub: "HTVTC2026", iat: now, exp: now + 3600 },
      secret
    );
    const verified = await verifySession(token, secret);
    expect(verified?.sub).toBe("HTVTC2026");

    const [bodyPart, sigPart] = token.split(".");
    const flipped = sigPart!.startsWith("A") ? `B${sigPart!.slice(1)}` : `A${sigPart!.slice(1)}`;
    const tampered = `${bodyPart}.${flipped}`;
    expect(await verifySession(tampered, secret)).toBeNull();
    expect(await verifySession(token, "wrong-secret")).toBeNull();

    const expired = await signSession(
      { sub: "HTVTC2026", iat: now - 7200, exp: now - 60 },
      secret
    );
    expect(await verifySession(expired, secret)).toBeNull();
  });

  it("verifies bearer tokens in constant time", async () => {
    expect(await verifyBearerToken("Bearer secret-token", "secret-token")).toBe(
      true
    );
    expect(await verifyBearerToken("Bearer wrong", "secret-token")).toBe(false);
    expect(await verifyBearerToken("Basic secret-token", "secret-token")).toBe(
      false
    );
    expect(await verifyBearerToken(undefined, "secret-token")).toBe(false);
  });
});

describe("cover SVG generator", () => {
  it("renders valid 2:3 SVG cover with HTVTC identity and XML-escaped title (Review Focus #2)", () => {
    const svg = renderCoverSvg({
      title: 'Kỹ thuật máy lạnh & ĐHKK <2026> "Cơ bản"',
      code: "MĐ15",
      programName: "Kỹ thuật máy lạnh và điều hòa không khí",
      level: "cao_dang",
      docType: "giao_trinh",
      publishYear: 2026,
      colorHex: "#0284C7",
      iconKey: "hvac",
    });

    expect(svg).toContain("<svg");
    expect(svg).toContain('viewBox="0 0 420 600"');
    expect(svg).toContain("TRƯỜNG CAO ĐẲNG CÔNG NGHỆ HÀ TĨNH");
    expect(svg).toContain("&amp;");
    expect(svg).toContain("&lt;2026&gt;");
    expect(svg).not.toContain("<2026>");
    expect(svg).toContain("MĐ15");
    expect(svg).not.toContain('stop-color="#272996"');
  });

  it("assigns distinct muted tones for general, foundational, and trade subjects", () => {
    const generalSvg = renderCoverSvg({
      title: "Tài liệu đào tạo Tiếng Anh",
      code: "MC-101",
      programName: "Môn học chung & Cơ sở",
      level: "dung_chung",
      docType: "tai_lieu_dao_tao",
      publishYear: 2024,
      colorHex: "#3B4D6B",
      iconKey: "general",
    });
    const foundationalSvg = renderCoverSvg({
      title: "Tài liệu đào tạo Mạch điện",
      code: "DN-S01",
      programName: "Điện công nghiệp",
      level: "dung_chung",
      docType: "tai_lieu_dao_tao",
      publishYear: 2024,
      colorHex: "#2D3A8C",
      iconKey: "electrical",
    });
    const tradeSvg = renderCoverSvg({
      title: "Tài liệu đào tạo Lý thuyết hàn",
      code: "HA-M01",
      programName: "Hàn",
      level: "cao_dang",
      docType: "tai_lieu_dao_tao",
      publishYear: 2024,
      colorHex: "#8F5A34",
      iconKey: "welding",
    });

    expect(generalSvg).toContain("#3B4D6B");
    expect(generalSvg).toContain("NHÓM MÔN HỌC CHUNG");
    expect(foundationalSvg).toContain("#2F6668");
    expect(foundationalSvg).toContain("MÔN HỌC / MÔ-ĐUN CƠ SỞ");
    expect(tradeSvg).toContain("#8F5A34");
    expect(tradeSvg).toContain("NGÀNH / NGHỀ ĐÀO TẠO");
  });
});
