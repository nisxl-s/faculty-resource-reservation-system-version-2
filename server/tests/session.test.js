const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const { pool } = require('../src/config/database');
const sessions = require('../src/services/sessionService');
const User = require('../src/models/user');
const { JWT_SECRET } = require('../src/middleware/auth');

test('sessions enforce logout, device isolation, inactivity, absolute expiry and account changes', async () => {
  const rows = new Map();
  const user = {id:1,email:'session@example.test',role:'student',is_active:1,token_version:0,full_name:'Session Test',password:'hash'};
  const originalQuery = pool.query;
  const originalFind = User.findByEmail;
  const originalVerify = User.verifyPassword;
  pool.query = async (sql, p = []) => {
    if (sql.startsWith('CREATE TABLE')) return [{}];
    if (sql.startsWith('INSERT INTO auth_sessions')) {
      rows.set(p[0],{id:p[0],user_id:p[1],created_ms:p[2],activity_ms:p[3],expires_ms:p[4]});
      return [{affectedRows:1}];
    }
    if (sql.startsWith('SELECT * FROM auth_sessions')) {
      const row = rows.get(p[0]);
      return [[row && row.user_id === p[1] && row.expires_ms > p[2] && row.activity_ms > p[3] ? {...row} : undefined].filter(Boolean)];
    }
    if (sql.startsWith('SELECT id, email')) return [[{...user}]];
    if (sql.startsWith('UPDATE auth_sessions')) {
      const row = rows.get(p[1]);
      if (!row || row.user_id !== p[2] || row.expires_ms <= p[3] || row.activity_ms <= p[4]) return [{affectedRows:0}];
      row.activity_ms = Math.max(row.activity_ms,p[0]);
      return [{affectedRows:1}];
    }
    if (sql.startsWith('DELETE FROM auth_sessions WHERE id')) {
      const row = rows.get(p[0]);
      if (row?.user_id === p[1]) rows.delete(p[0]);
      return [{affectedRows:1}];
    }
    if (sql.startsWith('DELETE FROM auth_sessions WHERE expires')) {
      for (const [id,row] of rows) if (row.expires_ms <= p[0] || row.activity_ms <= p[1]) rows.delete(id);
      return [{}];
    }
    throw new Error('Unexpected SQL: ' + sql);
  };
  User.findByEmail = async () => ({...user});
  User.verifyPassword = async () => true;
  const app = express();
  app.use(express.json());
  app.use('/auth', require('../src/routes/authRoutes'));
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve => server.once('listening',resolve));
  const base = `http://127.0.0.1:${server.address().port}/auth`;
  const request = (path, token, method = 'GET') => fetch(base+path,{method,headers:token ? {Authorization:'Bearer '+token} : {}});
  async function login() {
    const response = await fetch(base+'/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:user.email,password:'anything1'})});
    assert.equal(response.status,200);
    const {data} = await response.json();
    const claims = jwt.verify(data.token,JWT_SECRET);
    assert.equal(claims.exp-claims.iat,8*60*60);
    return {token:data.token,id:claims.sid};
  }
  try {
    assert.equal((await request('/verify')).status,401);
    const legacy = jwt.sign({id:1,role:'student',version:0},JWT_SECRET,{expiresIn:'7d'});
    assert.equal((await request('/verify',legacy)).status,401);
    const first = await login();
    const second = await login();
    assert.notEqual(first.id,second.id);
    const verified = await request('/verify',first.token);
    assert.equal(verified.status,200);
    assert.equal(verified.headers.get('Cache-Control'),'no-store');
    assert.equal((await request('/logout',first.token,'POST')).status,200);
    assert.equal((await request('/verify',first.token)).status,401,'copied token must fail after logout');
    assert.equal((await request('/verify',second.token)).status,200,'other device remains signed in');
    const secondRow = rows.get(second.id);
    secondRow.activity_ms = Date.now()-sessions.IDLE_MS-1;
    assert.equal((await request('/verify',second.token)).status,401);
    assert.equal((await request('/activity',second.token,'POST')).status,401,'activity cannot revive expired session');
    const active = await login();
    const activeRow = rows.get(active.id);
    activeRow.activity_ms -= 60000;
    const before = activeRow.activity_ms;
    assert.equal((await request('/verify',active.token)).status,200);
    assert.equal(activeRow.activity_ms,before,'background verification must not reset idle timeout');
    assert.equal((await request('/activity',active.token,'POST')).status,200);
    assert.ok(activeRow.activity_ms > before);
    activeRow.expires_ms = Date.now()-1;
    assert.equal((await request('/verify',active.token)).status,401);
    const changed = await login();
    user.token_version++;
    assert.equal((await request('/verify',changed.token)).status,401,'password change revokes existing tokens');
    user.token_version--;
    user.role='admin';
    assert.equal((await request('/verify',changed.token)).status,401,'role changes invalidate old role');
    user.role='student'; user.is_active=0;
    assert.equal((await request('/verify',changed.token)).status,401,'inactive account rejected');
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    pool.query = originalQuery;
    User.findByEmail = originalFind;
    User.verifyPassword = originalVerify;
    await pool.end();
  }
});
