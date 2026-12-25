// Tells a friend's devices that a suggestion is waiting. The alert carries no names and no titles.
//   GET    the public key a browser needs to turn alerts on
//   POST   { friend, title }   after suggesting something. The database decides if anyone is alerted.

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

/** Returns true if this device no longer wants alerts. */
async function alertDevice(device: string, sign: CryptoKey, open: string) {
  const claim = `${encode({ typ: 'JWT', alg: 'ES256' })}.${encode({ aud: new URL(device).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: 'https://ramadhanadam.github.io/watchlater-app/' })}`
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, sign, new TextEncoder().encode(claim))
  const res = await fetch(device, {
    method: 'POST',
    redirect: 'manual',
    signal: AbortSignal.timeout(8000),
    headers: { Authorization: `vapid t=${claim}.${base64(new Uint8Array(signature))}, k=${open}`, TTL: '86400', Urgency: 'normal' },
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
    const { friend, title } = await req.json().catch(() => ({}))
    if (!/^[0-9a-f-]{36}$/.test(friend) || !/^(movie|tv)-\d{1,9}$/.test(title)) return reply(400, { error: 'Ask with friend and title' })
    const devices = await ask<string[]>('claim_alert', { sender: id, friend, wanted: title })
    if (devices.length) {
      const { jwk, open } = await getKey()
      const sign = await crypto.subtle.importKey('jwk', jwk, curve, false, ['sign'])
      const gone = await Promise.all(devices.map((x) => alertDevice(x, sign, open).catch(() => false)))
      if (gone.includes(true)) await ask('forget_devices', { gone: devices.filter((_, i) => gone[i]) })
    }
    // The sender is not told whether the friend has alerts on.
    return reply(200, {})
  } catch (e) {
    console.error(e)
    return reply(502, { error: 'That did not work' })
  }
})
