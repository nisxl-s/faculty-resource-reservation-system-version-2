const crypto = require('crypto');
const { pool } = require('../config/database');
const IDLE_MS = 30 * 60 * 1000;
const MAX_MS = 8 * 60 * 60 * 1000;
let schemaReady;
function ensureSchema() {
  if (!schemaReady) schemaReady = pool.query(`CREATE TABLE IF NOT EXISTS auth_sessions (
    id CHAR(64) PRIMARY KEY, user_id INT NOT NULL,
    created_ms BIGINT NOT NULL, activity_ms BIGINT NOT NULL, expires_ms BIGINT NOT NULL,
    INDEX idx_auth_sessions_user (user_id), INDEX idx_auth_sessions_expiry (expires_ms)
  ) ENGINE=InnoDB`).catch(error => { schemaReady = null; throw error; });
  return schemaReady;
}
async function create(userId) {
  await ensureSchema();
  const now = Date.now();
  const id = crypto.randomBytes(32).toString('hex');
  await pool.query('DELETE FROM auth_sessions WHERE expires_ms <= ? OR activity_ms <= ?', [now, now - IDLE_MS]);
  await pool.query('INSERT INTO auth_sessions (id,user_id,created_ms,activity_ms,expires_ms) VALUES (?,?,?,?,?)', [id,userId,now,now,now + MAX_MS]);
  return id;
}
async function find(id, userId) {
  await ensureSchema();
  const now = Date.now();
  const [[session]] = await pool.query('SELECT * FROM auth_sessions WHERE id = ? AND user_id = ? AND expires_ms > ? AND activity_ms > ?', [id,userId,now,now - IDLE_MS]);
  return session;
}
async function touch(id, userId) {
  const now = Date.now();
  const [result] = await pool.query('UPDATE auth_sessions SET activity_ms = GREATEST(activity_ms, ?) WHERE id = ? AND user_id = ? AND expires_ms > ? AND activity_ms > ?', [now,id,userId,now,now - IDLE_MS]);
  return result.affectedRows === 1;
}
async function revoke(id, userId) {
  await pool.query('DELETE FROM auth_sessions WHERE id = ? AND user_id = ?', [id,userId]);
}
module.exports = { ensureSchema, create, find, touch, revoke, IDLE_MS, MAX_MS };
