// Tells a friend's devices who suggested what. Each alert is locked for one device, so the company that delivers it can't read it.
//   GET    the public key a browser needs to turn alerts on
//   POST   { friend, title }   after suggesting something
//   POST   { request }         after asking the owner of this friend ID. The database decides if anyone is alerted.

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json',
}
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers })

const url = Deno.env.get('SUPABASE_URL')
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

async function ask<T>(name: string, args: unknown): Promise<T> {
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${secret}`, apikey: secret, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!res.ok) throw new Error(`${name} answered ${res.status}`)
  return (res.status === 204 ? undefined : await res.json()) as T
}

const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const bytes = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const encode = (value: unknown) => base64(new TextEncoder().encode(JSON.stringify(value)))
const curve = { name: 'ECDSA', namedCurve: 'P-256' }

/** Made the first time it is needed, and kept in the database. */
async function getKey() {
  let jwk = await ask<JsonWebKey | null>('keep_alert_key', { offered: null })
  if (!jwk) {
    const pair = await crypto.subtle.generateKey(curve, true, ['sign', 'verify'])
    const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', pair.privateKey)
    jwk = await ask<JsonWebKey>('keep_alert_key', { offered: { kty, crv, x, y, d } })
  }
  return { jwk, open: base64(new Uint8Array([4, ...bytes(jwk.x!), ...bytes(jwk.y!)])) }
}

interface Device { endpoint: string; p256dh: string; auth: string; who: string; title?: string; scene?: string | null }

/** Locks a message for one device, the way browsers expect it (RFC 8291 and RFC 8188). */
async function lock(text: string, { p256dh, auth }: Device) {
  const words = (s: string) => new TextEncoder().encode(s)
  const theirs = bytes(p256dh)
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, pair.privateKey, 256)
  const derive = async (from: BufferSource, salt: Uint8Array, info: Uint8Array, size: number) =>
    new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', from, 'HKDF', false, ['deriveBits']), size * 8))
  const start = await derive(shared, bytes(auth), new Uint8Array([...words('WebPush: info\0'), ...theirs, ...ours]), 32)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', await derive(start, salt, words('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt'])
  const locked = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: await derive(start, salt, words('Content-Encoding: nonce\0'), 12) }, key, new Uint8Array([...words(text), 2]))
  return new Uint8Array([...salt, 0, 0, 16, 0, ours.length, ...ours, ...new Uint8Array(locked)])
}

/** Returns true if this device no longer wants alerts. */
async function alertDevice(to: Device, id: string | undefined, sign: CryptoKey, open: string) {
  const device = to.endpoint
  const claim = `${encode({ typ: 'JWT', alg: 'ES256' })}.${encode({ aud: new URL(device).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: 'https://ramadhanadam.github.io/watchlater-app/' })}`
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, sign, new TextEncoder().encode(claim))
  const res = await fetch(device, {
    method: 'POST',
    redirect: 'manual',
    signal: AbortSignal.timeout(8000),
    body: await lock(JSON.stringify({ id, who: to.who, title: to.title, scene: to.scene }), to),
    headers: { Authorization: `vapid t=${claim}.${base64(new Uint8Array(signature))}, k=${open}`, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal' },
  })
  if (!res.ok) console.error(`${new URL(device).host} answered ${res.status}`)
  return res.status === 404 || res.status === 410
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'GET' && req.method !== 'POST') return reply(405, { error: 'Only GET and POST' })
  try {
    if (req.method === 'GET') return reply(200, { key: (await getKey()).open })

    const me = await fetch(`${url}/auth/v1/user`, { headers: { authorization: req.headers.get('authorization') ?? '', apikey: req.headers.get('apikey') ?? '' } })
    if (!me.ok) return reply(401, { error: 'Log in first' })
    const { id } = await me.json()
    const { friend, title, request } = await req.json().catch(() => ({}))
    const code = String(request ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (code.length !== 8 && (!/^[0-9a-f-]{36}$/.test(friend) || !/^(movie|tv)-\d{1,9}$/.test(title))) return reply(400, { error: 'Ask with friend and title, or with request' })
    const devices = code.length === 8
      ? await ask<Device[]>('claim_request', { sender: id, friend_code: code })
      : await ask<Device[]>('claim_alert', { sender: id, friend, wanted: title })
    if (devices.length) {
      const { jwk, open } = await getKey()
      const sign = await crypto.subtle.importKey('jwk', jwk, curve, false, ['sign'])
      const gone = await Promise.all(devices.map((x) => alertDevice(x, x.title && title, sign, open).catch(() => false)))
      if (gone.includes(true)) await ask('forget_devices', { gone: devices.filter((_, i) => gone[i]).map((x) => x.endpoint) })
    }
    // The sender is not told whether the friend has alerts on.
    return reply(200, {})
  } catch (e) {
    console.error(e)
    return reply(502, { error: 'That did not work' })
  }
})
