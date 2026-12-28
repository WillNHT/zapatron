// SteamGridDB doesn't answer web pages, only programs. This passes the label maker's questions on and gives the answers back.
// Everybody uses their own key: it comes with each question, goes to SteamGridDB and nowhere else, and nothing is kept or written down here.
// Other websites can't use it from a browser: only the pages in PAGES get an answer there. A program can pretend to be one of them, so this is no lock.
// But all it ever does is read games, covers, logos and wide art, and for games you need a key of your own.
const PAGES = ['https://willnht.github.io'];
const API = /^\/api\/v2\/(search\/autocomplete\/[^/]+|games\/(id|steam)\/\d+|(grids|logos|heroes)\/game\/\d+)$/, PICTURE = /^\/picture\/((grid|logo|hero|thumb|file\/sgdb-cdn\/(grid|logo|hero|thumb))\/[\w-]+\.(png|jpe?g|webp))$/;

export default {
  async fetch(ask) {
    const page = ask.headers.get('Origin'), url = new URL(ask.url); if (!PAGES.includes(page)) return new Response('This only answers the Zapatron label maker.', {status: 403});
    const headers = {'Access-Control-Allow-Origin': page, Vary: 'Origin', 'X-Content-Type-Options': 'nosniff'}, no = (status, text) => new Response(JSON.stringify({success: false, errors: [text]}), {status, headers: {...headers, 'Content-Type': 'application/json'}});
    if (ask.method === 'OPTIONS') return new Response(null, {status: 204, headers: {...headers, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Allow-Headers': 'Authorization', 'Access-Control-Max-Age': '86400'}});
    if (ask.method !== 'GET') return no(405, 'Only GET'); const pic = url.pathname.match(PICTURE), key = ask.headers.get('Authorization') || ''; if (!pic && !API.test(url.pathname)) return no(404, 'Not something this passes on'); if (!pic && !/^Bearer [\x21-\x7e]{8,200}$/.test(key)) return no(401, 'A key is needed');
    let r; try { r = await fetch(pic ? `https://cdn2.steamgriddb.com/${pic[1]}` : `https://www.steamgriddb.com${url.pathname}${url.search}`, {headers: {'User-Agent': 'zapatron-label-maker', ...(pic ? {} : {Authorization: key})}, redirect: 'manual'}) } catch { return no(502, 'SteamGridDB can’t be reached') }
    const type = r.headers.get('Content-Type') || ''; if (r.status >= 300 && r.status < 400 || !(pic && r.ok ? /^image\/(png|jpeg|webp)/ : /^application\/json/).test(type)) return no(502, 'SteamGridDB sent something unexpected');
    return new Response(r.body, {status: r.status, headers: {...headers, 'Content-Type': type, 'Cache-Control': 'no-store'}}) } };
