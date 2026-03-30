import { createClient } from "@libsql/client";
import bcrypt from "bcryptjs";

const db = createClient({
  url: process.env.TURSO_DATABASE_URL || "file:local.db",
  authToken: process.env.TURSO_AUTH_TOKEN || undefined,
});

// Hardcoded password for Sahib
const DEFAULT_PASSWORD = "Sahib!23";

export async function initDb() {
  await db.batch([
    `CREATE TABLE IF NOT EXISTS user (
      id INTEGER PRIMARY KEY DEFAULT 1,
      password_hash TEXT NOT NULL DEFAULT '',
      block_duration_minutes INTEGER DEFAULT 150,
      daily_block_count INTEGER DEFAULT 4,
      study_start_time TEXT DEFAULT '09:00',
      break_duration_minutes INTEGER DEFAULT 30,
      exam_start_date TEXT,
      setup_complete INTEGER DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS subject (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      confidence INTEGER NOT NULL DEFAULT 3,
      manual_block_adjustment INTEGER DEFAULT 0,
      colour TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS block (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subject(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      completed INTEGER DEFAULT 0,
      completed_at TEXT,
      notes TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS streak (
      id INTEGER PRIMARY KEY DEFAULT 1,
      current INTEGER DEFAULT 0,
      longest INTEGER DEFAULT 0,
      last_completed_date TEXT
    )`,
    `INSERT OR IGNORE INTO streak (id, current, longest) VALUES (1, 0, 0)`,
  ]);

  // Seed default user with hardcoded password if not exists
  const existing = await db.execute("SELECT id FROM user WHERE id = 1");
  if (existing.rows.length === 0) {
    const hash = await bcrypt.hash(DEFAULT_PASSWORD, 10);
    await db.execute({
      sql: "INSERT INTO user (id, password_hash) VALUES (1, ?)",
      args: [hash],
    });
  }
}

export default db;

// Initialize DB schema on module load
initDb().catch(console.error);
