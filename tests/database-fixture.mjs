import assert from "node:assert/strict";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";

const phase = process.argv[2];
const db = new Database(process.env.DB_PATH, { fileMustExist: phase !== "prior" });

try {
  if (phase === "backup") {
    // SQLite's backup API includes committed WAL data in a consistent single file.
    await db.backup(process.env.BACKUP_PATH);
  } else {
    assert.ok(phase === "fresh" || phase === "prior");
    const password = process.env.IMAGE_TEST_PASSWORD;
    assert.ok(password);
    db.pragma("foreign_keys = ON");

    if (phase === "prior") {
      // Frozen from the schema in scripts/seed.js at c5a0557. It predates the
      // notifications table added by the app when it opens this database.
      db.exec(`
        CREATE TABLE users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          display_name TEXT
        );
        CREATE TABLE debt_config (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          total_amount REAL NOT NULL,
          currency TEXT DEFAULT 'USD',
          start_date TEXT,
          payment_schedule TEXT
        );
        CREATE TABLE payments (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          amount REAL NOT NULL,
          date TEXT NOT NULL,
          note TEXT,
          created_by INTEGER REFERENCES users(id),
          created_at TEXT DEFAULT (datetime('now'))
        );
      `);
    }

    const user = db.prepare("INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)");
    const hash = bcrypt.hashSync(password, 4);
    const owner = user.run("shamil", hash, "Synthetic Owner").lastInsertRowid;
    user.run("janus", hash, "Synthetic Reader");

    if (phase === "prior") {
      db.exec(`
        INSERT INTO debt_config (total_amount, currency, start_date) VALUES (500, 'USD', '2024-01-01');
      `);
      db.prepare("INSERT INTO payments (amount, date, note, created_by) VALUES (?, ?, ?, ?)")
        .run(40.25, "2024-01-02", "Prior payment", owner);
    }
  }
} finally {
  db.close();
}
