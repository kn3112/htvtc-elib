-- HTVTC ELIB D1 Migration 0002:
-- 1. Add 'tai_lieu_dao_tao' (Tài liệu đào tạo) to documents.doc_type CHECK constraint
-- 2. Add document_programs many-to-many table for cross-program shared subjects (Approach A)
-- 3. Add index on documents(code) for fast Drive PDF matching by subject code

PRAGMA defer_foreign_keys = ON;

CREATE TABLE documents_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  code TEXT,
  title TEXT NOT NULL,
  program_id INTEGER NOT NULL REFERENCES programs(id),
  subject_name TEXT,
  level TEXT NOT NULL CHECK (level IN ('cao_dang', 'trung_cap', 'so_cap', 'dung_chung')),
  doc_type TEXT NOT NULL CHECK (doc_type IN ('tai_lieu_dao_tao', 'giao_trinh', 'chuong_trinh', 'bai_giang', 'tham_khao')),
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

INSERT INTO documents_new (
  id, slug, code, title, program_id, subject_name, level, doc_type, authors,
  publish_year, pages, description, search_text, drive_file_id, is_demo,
  cover_mime, cover_data, cover_version, view_count, is_published, created_at, updated_at
)
SELECT
  id, slug, code, title, program_id, subject_name, level, doc_type, authors,
  publish_year, pages, description, search_text, drive_file_id, is_demo,
  cover_mime, cover_data, cover_version, view_count, is_published, created_at, updated_at
FROM documents;

DROP TABLE documents;
ALTER TABLE documents_new RENAME TO documents;

CREATE INDEX IF NOT EXISTS idx_documents_pub_program ON documents (is_published, program_id);
CREATE INDEX IF NOT EXISTS idx_documents_pub_level ON documents (is_published, level);
CREATE INDEX IF NOT EXISTS idx_documents_pub_doctype ON documents (is_published, doc_type);
CREATE INDEX IF NOT EXISTS idx_documents_pub_updated ON documents (is_published, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_documents_drive_file_id ON documents (drive_file_id);
CREATE INDEX IF NOT EXISTS idx_documents_code ON documents (code);

CREATE TABLE IF NOT EXISTS document_programs (
  document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  PRIMARY KEY (document_id, program_id)
);

CREATE INDEX IF NOT EXISTS idx_document_programs_program ON document_programs (program_id, document_id);

INSERT OR IGNORE INTO document_programs (document_id, program_id)
SELECT id, program_id FROM documents;
