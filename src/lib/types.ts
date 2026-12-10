export type LevelCode = "cao_dang" | "trung_cap" | "so_cap" | "dung_chung";

export type DocTypeCode =
  | "tai_lieu_dao_tao"
  | "giao_trinh"
  | "chuong_trinh"
  | "bai_giang"
  | "tham_khao";

export type IconKey =
  | "electrical"
  | "mechatronics"
  | "automotive"
  | "hvac"
  | "welding"
  | "automation"
  | "mechanical"
  | "fashion"
  | "beauty"
  | "culinary"
  | "machinery"
  | "general";

export interface AppEnv extends Env {
  SESSION_SECRET: string;
  ADMIN_API_TOKEN: string;
}

export interface ProgramRow {
  id: number;
  code: string;
  slug: string;
  name: string;
  faculty: string | null;
  color_hex: string;
  icon_key: IconKey;
  sort_order: number;
  is_active: number;
  document_count?: number;
}

export interface DocumentProgramRef {
  id: number;
  slug: string;
  name: string;
  faculty: string | null;
  color_hex: string;
}

export interface DocumentPublic {
  id: number;
  slug: string;
  code: string | null;
  title: string;
  program_id: number;
  program_name: string;
  program_slug: string;
  program_color: string;
  program_icon: IconKey;
  program_faculty?: string | null;
  programs?: DocumentProgramRef[];
  subject_name: string | null;
  level: LevelCode;
  doc_type: DocTypeCode;
  authors: string | null;
  publish_year: number | null;
  pages: number | null;
  description: string | null;
  is_demo: number;
  cover_version: number;
  cover_url: string;
  view_count: number;
  updated_at: string;
}

export interface DocumentAdmin extends DocumentPublic {
  drive_file_id: string | null;
  is_published: number;
  has_custom_cover: boolean;
  program_ids?: number[];
  created_at: string;
}

export interface StudentProfile {
  student_code: string;
  full_name: string;
  dob: string;
  dob_display: string;
  class_name: string;
  last_login_at: string | null;
}

export interface SessionPayload {
  sub: string;
  iat: number;
  exp: number;
}

export interface CoverInput {
  title: string;
  code?: string | null;
  programName: string;
  subjectName?: string | null;
  level: LevelCode;
  docType: DocTypeCode;
  publishYear?: number | null;
  colorHex: string;
  iconKey: IconKey;
}

export const LEVEL_LABELS: Record<LevelCode, string> = {
  cao_dang: "Cao đẳng",
  trung_cap: "Trung cấp",
  so_cap: "Sơ cấp",
  dung_chung: "Dùng chung",
};

export const DOC_TYPE_LABELS: Record<DocTypeCode, string> = {
  tai_lieu_dao_tao: "Tài liệu đào tạo",
  giao_trinh: "Giáo trình",
  chuong_trinh: "Chương trình đào tạo",
  bai_giang: "Bài giảng",
  tham_khao: "Tài liệu tham khảo",
};

export const ALLOWED_LEVELS = new Set<LevelCode>([
  "cao_dang",
  "trung_cap",
  "so_cap",
  "dung_chung",
]);

export const ALLOWED_DOC_TYPES = new Set<DocTypeCode>([
  "tai_lieu_dao_tao",
  "giao_trinh",
  "chuong_trinh",
  "bai_giang",
  "tham_khao",
]);

export const ALLOWED_ICON_KEYS = new Set<IconKey>([
  "electrical",
  "mechatronics",
  "automotive",
  "hvac",
  "welding",
  "automation",
  "mechanical",
  "fashion",
  "beauty",
  "culinary",
  "machinery",
  "general",
]);
