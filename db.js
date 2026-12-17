// Database: Node madhla built-in SQLite
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('social.db');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL, bio TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY, user_id INTEGER, text TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY, post_id INTEGER, user_id INTEGER, text TEXT);
CREATE TABLE IF NOT EXISTS likes (
  post_id INTEGER, user_id INTEGER, PRIMARY KEY (post_id, user_id));
CREATE TABLE IF NOT EXISTS follows (
  follower_id INTEGER, following_id INTEGER, PRIMARY KEY (follower_id, following_id));
`);

module.exports = db;
