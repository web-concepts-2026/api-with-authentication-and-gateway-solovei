import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';
import { signToken } from '../src/jwt.js';

describe('Auth and API Gateway', () => {
  const config = {
    jwtSecret: 'test-secret',
    authLogin: 'admin',
    authPassword: 'pwd',
    externalApiUrl: 'https://external.example.test/api',
  };

  let app;

  beforeEach(() => {
    app = buildApp(config);
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /auth issues a token for valid credentials and 401 for invalid ones', async () => {
    const badRes = await app.inject({
      method: 'POST',
      url: '/auth',
      payload: { login: 'admin', password: 'wrong' },
    });
    assert.equal(badRes.statusCode, 401);

    const okRes = await app.inject({
      method: 'POST',
      url: '/auth',
      payload: { login: 'admin', password: 'pwd' },
    });
    assert.equal(okRes.statusCode, 200);
    const body = okRes.json();
    assert.equal(typeof body.token, 'string');
  });

  it('rejects /api/products with 401 and does not call fetch when unauthorized', async (t) => {
    const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
      throw new Error('fetch should not be called');
    });
    t.after(() => fetchMock.mock.restore());

    const noHeaderRes = await app.inject({
      method: 'GET',
      url: '/api/products',
    });
    assert.equal(noHeaderRes.statusCode, 401);
    assert.equal(fetchMock.mock.calls.length, 0);

    const expiredToken = signToken(
      { login: 'admin', iat: 100, exp: 200 },
      config.jwtSecret
    );
    const expiredRes = await app.inject({
      method: 'GET',
      url: '/api/products',
      headers: { authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredRes.statusCode, 401);
    assert.equal(fetchMock.mock.calls.length, 0);
  });

  it('proxies GET /api/products with query params when authorized', async (t) => {
    const fakeUpstreamData = { data: [{ id: 1, name: 'Laptop' }] };
    const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
      ok: true,
      status: 200,
      json: async () => fakeUpstreamData,
    }));
    t.after(() => fetchMock.mock.restore());

    const now = Math.floor(Date.now() / 1000);
    const token = signToken(
      { login: 'admin', iat: now, exp: now + 900 },
      config.jwtSecret
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/products?page=2&limit=10&search=phone',
      headers: { authorization: `Bearer ${token}` },
    });

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), fakeUpstreamData);
    assert.equal(fetchMock.mock.calls.length, 1);
    assert.equal(
      fetchMock.mock.calls[0].arguments[0].toString(),
      'https://external.example.test/api/products?page=2&limit=10&search=phone'
    );
  });

  it('returns 502 when external API fails or is unreachable', async (t) => {
    const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
      throw new Error('Network failure');
    });
    t.after(() => fetchMock.mock.restore());

    const now = Math.floor(Date.now() / 1000);
    const token = signToken(
      { login: 'admin', iat: now, exp: now + 900 },
      config.jwtSecret
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/products',
      headers: { authorization: `Bearer ${token}` },
    });

    assert.equal(res.statusCode, 502);
    assert.ok(res.json().error);
  });
});