import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';

test('Connect verifica Google, crea una cuenta aislada y reutiliza su identidad', async t => {
  const directory = await mkdtemp(path.join(tmpdir(), 'bluechat-connect-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  Object.assign(process.env, {
    BLUECHAT_DATA_DIR: directory,
    BLUECHAT_PUBLIC_URL: 'https://bluechat.example',
    BLUECHAT_GOOGLE_CLIENT_ID: 'test-client',
    BLUECHAT_GOOGLE_CLIENT_SECRET: 'test-secret'
  });

  const { default: router } = await import('../server/connect.js');
  const { getUserFromToken, listUsers } = await import('../server/auth.js');
  const app = express();
  app.use(express.json());
  app.use(router);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;

  const request = globalThis.fetch;
  const profile = { sub: '1234567890', email: 'user@example.com', email_verified: true };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      assert.equal(options.body.get('redirect_uri'), 'https://bluechat.example/api/connect/callback');
      assert.ok(options.body.get('code_verifier'));
      return Response.json({ access_token: 'test-token' });
    }
    assert.equal(url, 'https://openidconnect.googleapis.com/v1/userinfo');
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    return Response.json(profile);
  });

  function post(route, data) {
    return request(origin + route, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  }

  async function begin() {
    const started = await post('/start', {});
    assert.equal(started.status, 200);
    const attempt = await started.json();
    const launch = await request(origin + '/google?id=' + attempt.id, { redirect: 'manual' });
    const google = new URL(launch.headers.get('location'));
    assert.equal(google.origin, 'https://accounts.google.com');
    assert.equal(google.searchParams.get('state'), attempt.id);
    assert.equal(google.searchParams.get('code_challenge_method'), 'S256');
    const cookie = launch.headers.get('set-cookie').split(';')[0];
    return { attempt, cookie };
  }

  async function callback({ attempt, cookie }) {
    const url = origin + '/callback?code=test&state=' + attempt.id;
    assert.equal((await request(url)).status, 400);
    return request(url, { headers: { cookie } });
  }

  async function finish({ attempt, cookie }) {
    assert.equal((await post('/complete', attempt)).status, 202);
    const verification = await request(origin + '/confirm', {
      method: 'POST',
      headers: { cookie },
      body: new URLSearchParams({ id: attempt.id, code: attempt.code })
    });
    assert.equal(verification.status, 200);
    assert.equal((await post('/complete', { ...attempt, secret: 'a'.repeat(64) })).status, 400);
    const result = await post('/complete', attempt);
    assert.equal(result.status, 200);
    assert.equal((await post('/complete', attempt)).status, 400);
    return result.json();
  }

  assert.equal((await request(origin + '/qr')).status, 401);
  const first = await begin();
  assert.equal((await callback(first)).status, 200);
  const login = await finish(first);
  const user = getUserFromToken(login.token);
  assert.equal(user.role, 'user');
  assert.equal(user.sandboxed, true);
  assert.equal(user.roots.length, 1);
  assert.ok(user.roots[0].endsWith(user.username));
  assert.equal(user.googleEmail, profile.email);
  const qr = await request(origin + '/qr', { headers: { Authorization: 'Bearer ' + login.token } });
  assert.equal(qr.status, 200);
  assert.match(await qr.text(), /<svg/);

  const second = await begin();
  assert.equal((await callback(second)).status, 200);
  assert.equal((await finish(second)).username, login.username);

  profile.email_verified = false;
  const unverified = await begin();
  assert.equal((await callback(unverified)).status, 400);
  assert.equal((await post('/complete', unverified.attempt)).status, 400);
  assert.equal(listUsers().length, 2);
});
