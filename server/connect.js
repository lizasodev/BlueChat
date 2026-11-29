import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import express from 'express';
import QRCode from 'qrcode';
import { loginWithGoogle, requireAuth } from './auth.js';

const TTL_MS = 5 * 60 * 1000;
const MAX_PENDING = 300;
const digest = value => createHash('sha256').update(value).digest();
const random = () => randomBytes(32).toString('hex');
const router = express.Router();
const pending = new Map();

function getAttempt(id) {
  const attempt = pending.get(id);
  if (attempt?.expires > Date.now()) return attempt;
  pending.delete(id);
  return null;
}

function getOrigin() {
  try {
    const url = new URL(process.env.BLUECHAT_PUBLIC_URL);
    if (url.protocol === 'https:' && url.href === url.origin + '/') return url.origin;
  } catch {
    return null;
  }
  return null;
}

function googleEnabled() {
  return Boolean(getOrigin() && process.env.BLUECHAT_GOOGLE_CLIENT_ID && process.env.BLUECHAT_GOOGLE_CLIENT_SECRET);
}

function browserPage(res, body) {
  return res.set('Content-Security-Policy', "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
    .type('html').send('<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BlueChat Connect</title><main><h1>BlueChat Connect</h1>' + body + '</main></html>');
}

router.use((req, res, next) => {
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  next();
});

router.get('/status', (_req, res) => res.json({ google: googleEnabled(), origin: getOrigin() }));

router.get('/qr', requireAuth, async (_req, res) => {
  const origin = getOrigin();
  if (!origin) return res.sendStatus(404);
  const svg = await QRCode.toString(origin, { type: 'svg', width: 240 });
  return res.set('Content-Security-Policy', "default-src 'none'; sandbox").type('svg').send(svg);
});

router.post('/start', (_req, res) => {
  if (!googleEnabled()) return res.sendStatus(404);
  for (const id of pending.keys()) getAttempt(id);
  if (pending.size >= MAX_PENDING) return res.sendStatus(429);
  const id = random();
  const secret = random();
  const code = String(randomInt(100000, 1000000));
  pending.set(id, { proof: digest(secret), code, verifier: random(), expires: Date.now() + TTL_MS });
  return res.json({ id, secret, code });
});

router.get('/google', (req, res) => {
  const id = req.query.id;
  const attempt = getAttempt(id);
  if (!attempt || attempt.browser || !googleEnabled()) return res.sendStatus(400);
  attempt.browser = random();
  res.cookie('bluechat_connect', attempt.browser, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: TTL_MS, path: '/api/connect' });
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: process.env.BLUECHAT_GOOGLE_CLIENT_ID,
    redirect_uri: getOrigin() + '/api/connect/callback',
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
    state: id,
    code_challenge: digest(attempt.verifier).toString('base64url'),
    code_challenge_method: 'S256'
  });
  return res.redirect(url.href);
});

function browserAttempt(req, id) {
  const attempt = getAttempt(id);
  const cookie = /(?:^|;\s*)bluechat_connect=([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
  return cookie && attempt?.browser && timingSafeEqual(digest(cookie), digest(attempt.browser)) ? attempt : null;
}

router.get('/callback', async (req, res) => {
  const { state, code } = req.query;
  const attempt = browserAttempt(req, state);
  if (!attempt || attempt.exchange || typeof code !== 'string') {
    return browserPage(res.status(400), '<p>Inicia de nuevo la conexión desde BlueChat.</p>');
  }
  attempt.exchange = true;
  try {
    const token = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        code,
        client_id: process.env.BLUECHAT_GOOGLE_CLIENT_ID,
        client_secret: process.env.BLUECHAT_GOOGLE_CLIENT_SECRET,
        redirect_uri: getOrigin() + '/api/connect/callback',
        code_verifier: attempt.verifier,
        grant_type: 'authorization_code'
      }),
      signal: AbortSignal.timeout(10000)
    });
    if (!token.ok) throw new Error('Google rechazó el código');
    const { access_token: accessToken } = await token.json();
    if (typeof accessToken !== 'string' || !accessToken) throw new Error('Token ausente');
    const profile = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: 'Bearer ' + accessToken },
      signal: AbortSignal.timeout(10000)
    });
    if (!profile.ok) throw new Error('Perfil no disponible');
    const { sub, email, email_verified: verified } = await profile.json();
    if (verified !== true || typeof email !== 'string' || typeof sub !== 'string' || !/^\d{1,128}$/.test(sub)) {
      throw new Error('Perfil sin verificar');
    }
    attempt.identity = { sub, email };
    return browserPage(res, '<p>Escribe el código que ves en tu propia pantalla de BlueChat.</p>' +
      '<form method="post" action="/api/connect/confirm"><input type="hidden" name="id" value="' + state +
      '"><label>Código <input name="code" inputmode="numeric" pattern="[0-9]{6}" required></label> <button>Confirmar</button></form>');
  } catch {
    pending.delete(state);
    return browserPage(res.status(400), '<p>No se pudo verificar la cuenta de Google. Vuelve a BlueChat e inténtalo otra vez.</p>');
  }
});

router.post('/confirm', express.urlencoded({ extended: false, limit: '1kb' }), (req, res) => {
  const { id, code } = req.body || {};
  const attempt = browserAttempt(req, id);
  if (!attempt?.identity || attempt.code !== code) {
    if (attempt) pending.delete(id);
    return browserPage(res.status(400), '<p>Código inválido. Inicia de nuevo la conexión desde BlueChat.</p>');
  }
  attempt.confirmed = true;
  res.clearCookie('bluechat_connect', { path: '/api/connect', secure: true, httpOnly: true, sameSite: 'lax' });
  return browserPage(res, '<p>Cuenta verificada. Cierra esta pestaña y vuelve a BlueChat.</p>');
});

router.post('/complete', (req, res) => {
  const { id, secret } = req.body || {};
  const attempt = getAttempt(id);
  if (!attempt || typeof secret !== 'string' || !/^[0-9a-f]{64}$/.test(secret) ||
      !timingSafeEqual(digest(secret), attempt.proof)) return res.sendStatus(400);
  if (!attempt.confirmed) return res.sendStatus(202);
  pending.delete(id);
  return res.json(loginWithGoogle(attempt.identity, req));
});

export default router;
