import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { signToken, verifyToken } from '../src/jwt.js';

describe('JWT pure functions', () => {
  const secret = 'unit-test-secret';

  it('signs and verifies a valid non-expired token', () => {
    const token = signToken({ login: 'admin', iat: 1000, exp: 1900 }, secret);
    const result = verifyToken(token, secret, 1500);

    assert.equal(result.valid, true);
    assert.deepEqual(result.payload, { login: 'admin', iat: 1000, exp: 1900 });
  });

  it('rejects an expired token when nowInSeconds >= exp', () => {
    const token = signToken({ login: 'admin', iat: 1000, exp: 1900 }, secret);

    assert.equal(verifyToken(token, secret, 1900).valid, false);
    assert.equal(verifyToken(token, secret, 1901).valid, false);
  });

  it('rejects a token signed with a different secret or changed on the run payload', () => {
    const token = signToken({ login: 'admin', iat: 1000, exp: 1900 }, secret);
    assert.equal(verifyToken(token, 'wrong-secret', 1500).valid, false);

    const parts = token.split('.');
    const tamperedPayload = Buffer.from(
      JSON.stringify({ login: 'superuser', iat: 1000, exp: 1900 })
    ).toString('base64url');
    const tamperedToken = `${parts[0]}.${tamperedPayload}.${parts[2]}`;

    assert.equal(verifyToken(tamperedToken, secret, 1500).valid, false);
  });

  it('rejects malformed tokens without throwing', () => {
    assert.equal(verifyToken('', secret, 1500).valid, false);
    assert.equal(verifyToken('not-a-jwt', secret, 1500).valid, false);
    assert.equal(verifyToken('a.b.c', secret, 1500).valid, false);
    assert.equal(verifyToken(null, secret, 1500).valid, false);
  });
});