const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const path = require("path");

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), "data", "debt.db");
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Ensure schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    display_name TEXT
  );
  CREATE TABLE IF NOT EXISTS debt_config (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    total_amount REAL NOT NULL,
    currency TEXT DEFAULT 'USD',
    start_date TEXT,
    payment_schedule TEXT
  );
  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    note TEXT,
    created_by INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

// Passwords must come from the environment; there are no defaults.
const users = [
  { username: "shamil", password: process.env.SHAMIL_PASS, display_name: "Shamil" },
  { username: "janus", password: process.env.JANUS_PASS, display_name: "Janus" },
];
for (const u of users) {
  if (!u.password) {
    console.error(`Set ${u.username.toUpperCase()}_PASS to seed user ${u.username}`);
    process.exit(1);
  }
}

for (const u of users) {
  const existing = db.prepare("SELECT id FROM users WHERE username = ?").get(u.username);
  if (!existing) {
    const hash = bcrypt.hashSync(u.password, 10);
    db.prepare("INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)").run(
      u.username,
      hash,
      u.display_name
    );
    console.log(`Created user: ${u.username}`);
  } else {
    console.log(`User already exists: ${u.username}`);
  }
}

const config = db.prepare("SELECT id FROM debt_config LIMIT 1").get();
if (!config) {
  db.prepare(
    "INSERT INTO debt_config (total_amount, currency, start_date, payment_schedule) VALUES (?, ?, ?, ?)"
  ).run(500, "USD", new Date().toISOString().slice(0, 10), JSON.stringify({ amount: 50, frequency: "monthly", dayOfMonth: 1 }));
  console.log("Created debt config: $500");
} else {
  console.log("Debt config already exists");
}

db.close();
console.log("Seed complete.");