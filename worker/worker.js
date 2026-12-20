// Mihwar push server (Cloudflare Worker). Needs: KV binding "KV", var VAPID_PUBLIC, secret VAPID_PRIVATE_JWK, cron "* * * * *".
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'content-type': 'application/json' } });

async function vapid(endpoint, env) {
  const key = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT || 'mailto:admin@example.com' })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${env.VAPID_PUBLIC}`;
}
async function run(env) {
  const now = Date.now(); let cursor;
  do {
    const l = await env.KV.list({ prefix: 'dev:', cursor });
    for (const k of l.keys) {
      const d = JSON.parse((await env.KV.get(k.name)) || 'null'); if (!d) continue;
      const due = d.reminders.filter(r => r.fireAt <= now); if (!due.length) continue;
      const dk = 'due:' + k.name.slice(4);
      const prev = JSON.parse((await env.KV.get(dk)) || '[]');
      await env.KV.put(dk, JSON.stringify([...prev, ...due.map(r => r.title)]), { expirationTtl: 86400 });
      d.reminders = d.reminders.filter(r => r.fireAt > now);
      const res = await fetch(d.subscription.endpoint, { method: 'POST', headers: { TTL: '3600', Urgency: 'high', Authorization: await vapid(d.subscription.endpoint, env) } });
      if (res.status === 404 || res.status === 410) await env.KV.delete(k.name);
      else await env.KV.put(k.name, JSON.stringify(d), { expirationTtl: 60 * 60 * 24 * 90 });
    }
    cursor = l.list_complete ? undefined : l.cursor;
  } while (cursor);
}
export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const u = new URL(req.url);
    try {
      if (u.pathname === '/sync' && req.method === 'POST') {
        const b = await req.json();
        if (!b.device || !b.subscription || !b.subscription.endpoint) return json({ error: 'bad request' }, 400);
        await env.KV.put('dev:' + b.device, JSON.stringify({ subscription: b.subscription, reminders: (b.reminders || []).slice(0, 200) }), { expirationTtl: 60 * 60 * 24 * 90 });
        return json({ ok: true });
      }
      if (u.pathname === '/due') {
        const k = 'due:' + u.searchParams.get('device'); const items = JSON.parse((await env.KV.get(k)) || '[]'); await env.KV.delete(k); return json({ items });
      }
      if (u.pathname === '/forget' && req.method === 'POST') {
        const b = await req.json(); await env.KV.delete('dev:' + b.device); await env.KV.delete('due:' + b.device); return json({ ok: true });
      }
    } catch (e) { return json({ error: String(e) }, 500); }
    return json({ ok: true, name: 'mihwar-push' });
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(run(env)); },
};
