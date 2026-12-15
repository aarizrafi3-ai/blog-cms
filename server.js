// Blog CMS — REST API server
// Copyright (c) 2026 Aariz Rafi. All rights reserved.
// Run: node server.js   (Node.js 22.5+ — no npm packages needed)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, hashPassword, verifyPassword } = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const sessions = new Map(); // token -> user
const routes = [];

function route(method, pattern, handler, open = false) {
  const re = new RegExp('^' + pattern.replace(':id', '(\\d+)') + '$');
  routes.push({ method, re, handler, open });
}
function send(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', c => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('Invalid JSON')); } });
  });
}
const num = v => (v === undefined || v === null || v === '' ? null : Number(v));
const str = v => (v === undefined || v === null || v === '' ? null : String(v).trim());
function currentUser(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  return sessions.get(token);
}

// ---------- Auth ----------
route('POST', '/api/auth/register', async (req, res) => {
  const { name, email, password } = await readBody(req);
  if (!name || !email || !password || password.length < 6) return send(res, 400, { errors: ['name, email and a 6+ character password are required'] });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return send(res, 409, { errors: ['email already registered'] });
  const r = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name, email, hashPassword(password));
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: Number(r.lastInsertRowid), name, email });
  send(res, 201, { token, user: { name, email } });
}, true);

route('POST', '/api/auth/login', async (req, res) => {
  const { email, password } = await readBody(req);
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email || '');
  if (!u || !verifyPassword(password || '', u.password_hash)) return send(res, 401, { errors: ['wrong email or password'] });
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: u.id, name: u.name, email: u.email });
  send(res, 200, { token, user: { name: u.name, email: u.email } });
}, true);

route('POST', '/api/auth/logout', (req, res) => {
  sessions.delete((req.headers.authorization || '').replace('Bearer ', ''));
  send(res, 200, { ok: true });
});

route('GET', '/api/auth/me', (req, res) => send(res, 200, currentUser(req)));

// ---------- Authors ----------
function validateAuthor(b) {
  const errors = [];
  if (b.name === undefined || b.name === null || String(b.name).trim() === '') errors.push('name is required');
  if (b.email === undefined || b.email === null || String(b.email).trim() === '') errors.push('email is required');
  if (b.email && !/^\S+@\S+\.\S+$/.test(b.email)) errors.push('email must be a valid email');
  return errors;
}

route('GET', '/api/authors', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM authors WHERE name LIKE ? OR email LIKE ? OR bio LIKE ? ORDER BY id DESC').all(s, s, s));
});

route('GET', '/api/authors/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM authors WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Author not found' });
});

route('POST', '/api/authors', async (req, res) => {
  const b = await readBody(req);
  const errors = validateAuthor(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO authors (name, email, bio) VALUES (?, ?, ?)').run(str(b.name), str(b.email), str(b.bio));
  send(res, 201, db.prepare('SELECT * FROM authors WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/authors/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM authors WHERE id = ?').get(id)) return send(res, 404, { error: 'Author not found' });
  const b = await readBody(req);
  const errors = validateAuthor(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE authors SET name = ?, email = ?, bio = ? WHERE id = ?').run(str(b.name), str(b.email), str(b.bio), id);
  send(res, 200, db.prepare('SELECT * FROM authors WHERE id = ?').get(id));
});

route('DELETE', '/api/authors/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM authors WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Author not found' });
});

// ---------- Categorys ----------
function validateCategory(b) {
  const errors = [];
  if (b.name === undefined || b.name === null || String(b.name).trim() === '') errors.push('name is required');
  return errors;
}

route('GET', '/api/categorys', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM categorys WHERE name LIKE ? ORDER BY id DESC').all(s));
});

route('GET', '/api/categorys/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM categorys WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Category not found' });
});

route('POST', '/api/categorys', async (req, res) => {
  const b = await readBody(req);
  const errors = validateCategory(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO categorys (name) VALUES (?)').run(str(b.name));
  send(res, 201, db.prepare('SELECT * FROM categorys WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/categorys/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM categorys WHERE id = ?').get(id)) return send(res, 404, { error: 'Category not found' });
  const b = await readBody(req);
  const errors = validateCategory(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE categorys SET name = ? WHERE id = ?').run(str(b.name), id);
  send(res, 200, db.prepare('SELECT * FROM categorys WHERE id = ?').get(id));
});

route('DELETE', '/api/categorys/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM categorys WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Category not found' });
});

// ---------- Posts ----------
function validatePost(b) {
  const errors = [];
  if (b.title === undefined || b.title === null || String(b.title).trim() === '') errors.push('title is required');
  if (b.author === undefined || b.author === null || String(b.author).trim() === '') errors.push('author is required');
  if (b.author != null && b.author !== '' && isNaN(Number(b.author))) errors.push('author must be a number');
  if (b.author && !db.prepare('SELECT id FROM authors WHERE id = ?').get(Number(b.author))) errors.push('author not found');
  if (b.category != null && b.category !== '' && isNaN(Number(b.category))) errors.push('category must be a number');
  if (b.category && !db.prepare('SELECT id FROM categorys WHERE id = ?').get(Number(b.category))) errors.push('category not found');
  if (b.status && !["Draft", "Published"].includes(b.status)) errors.push('status must be one of: Draft, Published');
  if (b.content === undefined || b.content === null || String(b.content).trim() === '') errors.push('content is required');
  return errors;
}

route('GET', '/api/posts', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM posts WHERE title LIKE ? OR content LIKE ? ORDER BY id DESC').all(s, s));
});

route('GET', '/api/posts/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Post not found' });
});

route('POST', '/api/posts', async (req, res) => {
  const b = await readBody(req);
  const errors = validatePost(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO posts (title, author, category, status, content) VALUES (?, ?, ?, ?, ?)').run(str(b.title), num(b.author), num(b.category), str(b.status), str(b.content));
  send(res, 201, db.prepare('SELECT * FROM posts WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/posts/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM posts WHERE id = ?').get(id)) return send(res, 404, { error: 'Post not found' });
  const b = await readBody(req);
  const errors = validatePost(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE posts SET title = ?, author = ?, category = ?, status = ?, content = ? WHERE id = ?').run(str(b.title), num(b.author), num(b.category), str(b.status), str(b.content), id);
  send(res, 200, db.prepare('SELECT * FROM posts WHERE id = ?').get(id));
});

route('DELETE', '/api/posts/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM posts WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Post not found' });
});

// ---------- Dashboard ----------
route('GET', '/api/stats', (req, res) => {
  const out = { counts: {}, totals: {}, groups: {} };
  out.counts.authors = db.prepare('SELECT COUNT(*) AS n FROM authors').get().n;
  out.counts.categorys = db.prepare('SELECT COUNT(*) AS n FROM categorys').get().n;
  out.counts.posts = db.prepare('SELECT COUNT(*) AS n FROM posts').get().n;
  out.groups['Posts by status'] = db.prepare('SELECT status AS label, COUNT(*) AS n FROM posts GROUP BY status').all();
  send(res, 200, out);
});

// ---------- HTTP server ----------
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    for (const r of routes) {
      const m = url.pathname.match(r.re);
      if (m && r.method === req.method) {
        if (!r.open && !currentUser(req)) return send(res, 401, { error: 'Please log in' });
        try { return await r.handler(req, res, url.searchParams, m[1] ? Number(m[1]) : undefined); }
        catch (err) { return send(res, 500, { error: err.message }); }
      }
    }
    return send(res, 404, { error: 'Not found' });
  }
  const file = path.join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

if (require.main === module) server.listen(PORT, () => console.log('Blog CMS running on http://localhost:' + PORT));
module.exports = server;
