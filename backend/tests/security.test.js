import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET = 'test-only-secret-with-at-least-32-characters';

const { generateToken, verifyToken, requireRole } = await import('../middleware/auth.js');

test('generated JWT verifies and attaches the authenticated principal', () => {
  const token = generateToken({ id: 'test-user', role: 'user' });
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  let called = false;
  verifyToken(req, res, () => { called = true; });
  assert.equal(called, true);
  assert.equal(req.user.id, 'test-user');
  assert.equal(req.user.role, 'user');
});

test('invalid bearer tokens are rejected', () => {
  const req = { headers: { authorization: 'Bearer invalid-token' } };
  const res = { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  verifyToken(req, res, () => assert.fail('next must not run'));
  assert.equal(res.statusCode, 401);
});

test('role middleware rejects principals without the required role', () => {
  const req = { user: { role: 'user' } };
  const res = { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  requireRole('admin')(req, res, () => assert.fail('next must not run'));
  assert.equal(res.statusCode, 403);
});
