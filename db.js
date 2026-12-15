// Blog CMS — database layer
// Copyright (c) 2026 Aariz Rafi. All rights reserved.
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, 'data.db'));
db.exec('PRAGMA foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS authors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    bio TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS categorys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author INTEGER NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
    category INTEGER REFERENCES categorys(id) ON DELETE CASCADE,
    status TEXT,
    content TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':');
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), test);
}

// Demo data on first run (demo login: demo@example.com / demo1234)
if (!db.prepare('SELECT COUNT(*) AS n FROM users').get().n) {
  db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run('Demo User', 'demo@example.com', hashPassword('demo1234'));
  const insAuthor = db.prepare('INSERT INTO authors (name, email, bio) VALUES (?, ?, ?)');
  insAuthor.run("Ali Khan", "ali@example.com", "Sample notes for author #1.");
  insAuthor.run("Sara Ahmed", "sara@example.com", "Sample notes for author #2.");
  insAuthor.run("Usman Tariq", "usman@example.com", "Sample notes for author #3.");
  const insCategory = db.prepare('INSERT INTO categorys (name) VALUES (?)');
  insCategory.run("Ali Khan");
  insCategory.run("Sara Ahmed");
  insCategory.run("Usman Tariq");
  const insPost = db.prepare('INSERT INTO posts (title, author, category, status, content) VALUES (?, ?, ?, ?, ?)');
  insPost.run("Title 1", 1, 1, "Draft", "Sample notes for post #1.");
  insPost.run("Title 2", 2, 2, "Published", "Sample notes for post #2.");
  insPost.run("Title 3", 3, 3, "Draft", "Sample notes for post #3.");
}

module.exports = { db, hashPassword, verifyPassword };
