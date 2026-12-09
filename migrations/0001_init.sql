-- HTVTC ELIB D1 Initial Schema
-- Cloudflare D1 (SQLite)

CREATE TABLE IF NOT EXISTS programs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  faculty TEXT,
  color_hex TEXT NOT NULL,
  icon_key TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  code TEXT,
  title TEXT NOT NULL,
  program_id INTEGER NOT NULL REFERENCES programs(id),
  subject_name TEXT,
  level TEXT NOT NULL CHECK (level IN ('cao_dang', 'trung_cap', 'so_cap', 'dung_chung')),
  doc_type TEXT NOT NULL CHECK (doc_type IN ('giao_trinh', 'chuong_trinh', 'bai_giang', 'tham_khao')),
  authors TEXT,
  publish_year INTEGER,
  pages INTEGER,
  description TEXT,
  search_text TEXT NOT NULL,
  drive_file_id TEXT UNIQUE,
  is_demo INTEGER NOT NULL DEFAULT 0,
  cover_mime TEXT,
  cover_data TEXT,
  cover_version INTEGER NOT NULL DEFAULT 1,
  view_count INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_documents_pub_program ON documents (is_published, program_id);
CREATE INDEX IF NOT EXISTS idx_documents_pub_level ON documents (is_published, level);
CREATE INDEX IF NOT EXISTS idx_documents_pub_doctype ON documents (is_published, doc_type);
CREATE INDEX IF NOT EXISTS idx_documents_pub_updated ON documents (is_published, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_documents_drive_file_id ON documents (drive_file_id);

CREATE TABLE IF NOT EXISTS students (
  student_code TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  dob TEXT NOT NULL,
  class_name TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_login_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS access_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_code TEXT NOT NULL,
  document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('login', 'view_pdf')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_access_logs_created ON access_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_access_logs_student_created ON access_logs (student_code, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_access_logs_doc_created ON access_logs (document_id, created_at DESC);
