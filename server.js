// Backend: Express server + APIs
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const db = require('./db');

const app = express();
app.use(express.json());
app.use(express.static('public'));
app.use(session({
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax' }
}));

const clean = v => String(v || '').trim();
const needLogin = (req, res, next) =>
  req.session.userId ? next() : res.status(401).json({ error: 'Please login first' });

// ---- Register / Login ----
app.post('/api/register', (req, res) => {
  const username = clean(req.body.username);
  const password = String(req.body.password || '');
  if (!username || password.length < 6)
    return res.status(400).json({ error: 'Username ani password (min 6) bhara' });
  try {
    const r = db.prepare('INSERT INTO users (username, password) VALUES (?, ?)')
      .run(username, bcrypt.hashSync(password, 10));
    req.session.userId = Number(r.lastInsertRowid);
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: 'Username already ghetla aahe' });
  }
});

app.post('/api/login', (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE username = ?').get(clean(req.body.username));
  if (!u || !bcrypt.compareSync(String(req.body.password || ''), u.password))
    return res.status(401).json({ error: 'Wrong username or password' });
  req.session.userId = u.id;
  res.json({ ok: true });
});

app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));

app.get('/api/me', (req, res) => {
  const u = db.prepare('SELECT id, username FROM users WHERE id = ?').get(req.session.userId || 0);
  res.json(u || null);
});

// ---- Profile + Follow ----
app.get('/api/users/:id', needLogin, (req, res) => {
  const u = db.prepare(`SELECT id, username, bio,
    (SELECT COUNT(*) FROM follows WHERE following_id = users.id) AS followers,
    (SELECT COUNT(*) FROM follows WHERE follower_id = users.id) AS following
    FROM users WHERE id = ?`).get(req.params.id);
  if (!u) return res.status(404).json({ error: 'User not found' });
  u.isFollowing = !!db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?')
    .get(req.session.userId, u.id);
  res.json(u);
});

app.post('/api/bio', needLogin, (req, res) => {
  db.prepare('UPDATE users SET bio = ? WHERE id = ?').run(clean(req.body.bio), req.session.userId);
  res.json({ ok: true });
});

app.post('/api/users/:id/follow', needLogin, (req, res) => {
  const id = Number(req.params.id), me = req.session.userId;
  if (id === me) return res.status(400).json({ error: 'Swatala follow karta yet nahi' });
  const r = db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(me, id);
  if (!r.changes) db.prepare('INSERT INTO follows VALUES (?, ?)').run(me, id);
  res.json({ ok: true });
});

// ---- Posts, Likes, Comments ----
app.get('/api/posts', needLogin, (req, res) => {
  const userId = req.query.user ? Number(req.query.user) : null;
  const posts = db.prepare(`SELECT p.*, u.username,
    (SELECT COUNT(*) FROM likes WHERE post_id = p.id) AS likes
    FROM posts p JOIN users u ON u.id = p.user_id
    WHERE ? IS NULL OR p.user_id = ? ORDER BY p.id DESC`).all(userId, userId);
  const comments = db.prepare(`SELECT c.text, u.username FROM comments c
    JOIN users u ON u.id = c.user_id WHERE c.post_id = ? ORDER BY c.id`);
  res.json(posts.map(p => ({ ...p, comments: comments.all(p.id) })));
});

app.post('/api/posts', needLogin, (req, res) => {
  const text = clean(req.body.text);
  if (!text) return res.status(400).json({ error: 'Kahi tari liha' });
  db.prepare('INSERT INTO posts (user_id, text) VALUES (?, ?)').run(req.session.userId, text);
  res.json({ ok: true });
});

app.post('/api/posts/:id/like', needLogin, (req, res) => {
  const r = db.prepare('DELETE FROM likes WHERE post_id = ? AND user_id = ?')
    .run(req.params.id, req.session.userId);
  if (!r.changes) db.prepare('INSERT INTO likes VALUES (?, ?)').run(req.params.id, req.session.userId);
  res.json({ ok: true });
});

app.post('/api/posts/:id/comments', needLogin, (req, res) => {
  const text = clean(req.body.text);
  if (!text) return res.status(400).json({ error: 'Comment liha' });
  db.prepare('INSERT INTO comments (post_id, user_id, text) VALUES (?, ?, ?)')
    .run(req.params.id, req.session.userId, text);
  res.json({ ok: true });
});

app.listen(3000, () => console.log('Server chalu: http://localhost:3000'));
