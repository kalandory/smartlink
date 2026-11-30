// Cloudflare Worker для умной ссылки (30.11.2026): читает страницу BandLink и отдаёт прямые ссылки на площадки.
// GET /?u=<ссылка BandLink>  →  {"title","artist","cover","links":[...]}.  Принимает только адреса BandLink.
const HOSTS = /^(band\.link|www\.band\.link|bnd\.link|link\.label\.mts\.ru)$/i;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET', 'Content-Type': 'application/json; charset=utf-8' };
const out = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, ...extra } });

export function parse(html) {
  const t = html.replace(/\\\//g, '/').replace(/\\"/g, '"').replace(/\\u0026/g, '&');
  const get = (k) => { const m = t.match(new RegExp('"' + k + '":"([^"]*)"')); return m ? m[1] : ''; };
  const i = t.indexOf('"links":[');
  let links = [];
  if (i >= 0) {
    const part = t.slice(i, t.indexOf(']', i) + 1);
    links = [...part.matchAll(/"url":"(https:\/\/[^"]+)"/g)].map((m) => m[1]);
  }
  links = [...new Set(links)].filter((u) => !/[?&]app=itunes/.test(u));
  return { title: get('release_name') || get('event_name'), artist: get('artist_name'), cover: get('release_image'), links };
}

export default {
  async fetch(req) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const u = new URL(req.url).searchParams.get('u') || '';
    let target;
    try { target = new URL(u); } catch (e) { return out({ error: 'bad url' }, 400); }
    if (target.protocol !== 'https:' || !HOSTS.test(target.hostname)) return out({ error: 'not bandlink' }, 400);
    const r = await fetch(target.href, {
      headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148', 'Accept-Language': 'ru' },
      cf: { cacheTtl: 900, cacheEverything: true }
    });
    if (!r.ok) return out({ error: 'bandlink ' + r.status }, 502);
    return out(parse(await r.text()), 200, { 'Cache-Control': 'public, max-age=900' });
  }
};
