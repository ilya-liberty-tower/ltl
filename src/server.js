/* Serwer grafiku dostaw.
   Worker przyjmuje zapytania, a jeden obiekt „Budowa” trzyma całą bazę (SQLite) i pilnuje zasad.
   Wszystkie zapisy idą przez ten obiekt po kolei, więc dwie osoby nie zajmą tego samego okna. */
import { DurableObject } from 'cloudflare:workers';

/* Od czego zaczyna pusta baza. Późniejsze zmiany robi się na stronie, w Panelu i w zakładce Plac. */
const START = {
  config: { open: 240, close: 1440, step: 30, days: [1, 2, 3, 4, 5, 6], notice: 24, cutoff: 60, contact: '', mail: '', gates: [{ id: 'g1', name: 'Brama 1' }, { id: 'g2', name: 'Brama 2' }, { id: 'g3', name: 'Brama 3' }] },
  companies: { porr: { name: 'Porr', color: '#1f6fe0' }, nizbud: { name: 'nizbud', color: '#f26b1d' } }
};
const GEAR = [['c1', 'crane', 'Dźwig 1'], ['c2', 'crane', 'Dźwig 2'], ['l1', 'lift', 'Winda 1'], ['l2', 'lift', 'Winda 2']].map(([id, kind, name]) => ({ id, kind, name, types: [] }));
const VEHICLES = ['Bus do 3,5 t', 'Solówka', 'Tir z naczepą', 'HDS', 'Betonomieszarka', 'Pompa do betonu', 'Niskopodwozie', 'Wywrotka', 'Inny pojazd'];
const COLS = ['config', 'stages', 'companies', 'people', 'admins', 'deliveries', 'drivers'];
const MB = 1024 * 1024, DAY = 864e5, YEAR = 365 * 86400;

/* ---------- drobne narzędzia ---------- */
class Stop extends Error { constructor(say, status = 400, code = '') { super(say); this.say = say; this.status = status; this.code = code } }
const reply = (v, status = 200, headers = {}) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const token = n => b64(crypto.getRandomValues(new Uint8Array(n)));
const hash = async t => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));
const equal = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0); return !d };
async function stretch(password, salt) { /* wolne mieszanie hasła, żeby nie dało się go odgadnąć z bazy */
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 100000, salt: new TextEncoder().encode(salt) }, key, 256)));
}
const cookie = (req, name) => (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1) || '';
const text = (v, n) => String(v ?? '').trim().slice(0, n);
const idOk = s => typeof s === 'string' && /^[\w-]{1,40}$/.test(s);
const dateOk = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d + 'T12:00Z'));
const mailOk = v => /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(v);
const whole = (v, a, b, d) => Number.isFinite(+v) && v !== '' && v !== null ? Math.min(b, Math.max(a, Math.round(+v))) : d;
const names = (a, n, l) => [...new Set((Array.isArray(a) ? a : []).filter(t => typeof t === 'string').map(t => t.trim().slice(0, l)).filter(Boolean))].slice(0, n);
const hm = m => String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

/* Czas budowy: Warszawa. Termin jako liczba minut, żeby łatwo porównywać. */
const clock = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const minutes = (d, m = 0) => Date.parse(d + 'T00:00Z') / 6e4 + m;
const nowMinutes = () => { const p = {}; for (const x of clock.formatToParts(new Date())) p[x.type] = x.value; return minutes(`${p.year}-${p.month}-${p.day}`, p.hour * 60 + +p.minute) };

/* ---------- co wolno zapisać: tylko znane pola, przycięte do rozsądnej długości ---------- */
const uses = d => [d.gate, ...(d.gear || [])].filter(Boolean);
const clean = {
  config: d => { const open = whole(d.open, 0, 1380, 360), close = whole(d.close, 60, 1440, 1080); if (close - open < 60) throw new Stop('Ostatni wyjazd musi być co najmniej godzinę po pierwszej dostawie.');
    return { open, close, step: [15, 30, 60].includes(+d.step) ? +d.step : 30, days: [...new Set((Array.isArray(d.days) ? d.days : []).map(Number).filter(n => n >= 0 && n < 7))], notice: whole(d.notice, 0, 336, 24), cutoff: whole(d.cutoff, 0, 2880, 60), contact: text(d.contact, 80), mail: text(d.mail, 120), gates: places(d.gates).map(({ id, name }) => ({ id, name })), vehicles: names(d.vehicles, 24, 40), gearOpen: d.gearOpen === true } },
  stages: d => ({ name: text(d.name, 60) || 'Etap', from: dateOk(d.from) ? d.from : '', note: text(d.note, 400), places: places(d.places), plans: (Array.isArray(d.plans) ? d.plans : []).filter(p => p && idOk(p.id)).slice(0, 20).map(p => ({ id: p.id, name: text(p.name, 80), w: whole(p.w, 1, 9999, 1600), h: whole(p.h, 1, 9999, 1130),
    pins: (Array.isArray(p.pins) ? p.pins : []).filter(q => q && idOk(q.id) && ['tip', 'warn', 'info'].includes(q.t) && q.x >= 0 && q.x <= 1 && q.y >= 0 && q.y <= 1).slice(0, 60).map(q => ({ id: q.id, t: q.t, x: +q.x, y: +q.y, ref: idOk(q.ref) ? q.ref : '', text: text(q.text, 300) })) })) }),
  companies: d => { const name = text(d.name, 60); if (!name) throw new Stop('Wpisz nazwę firmy.'); return { name, color: /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : '#8a949b' } },
  people: d => { const p = { name: text(d.name, 80), phone: text(d.phone, 24), mail: text(d.mail, 120), company: idOk(d.company) ? d.company : '' };
    if (p.name.length < 2) throw new Stop('Podaj imię i nazwisko.'); if (p.phone.replace(/\D/g, '').length < 7) throw new Stop('Podaj numer telefonu.'); if (!mailOk(p.mail)) throw new Stop('Podaj adres e-mail.'); return p },
  drivers: d => ({ date: d.date, plate: text(d.plate, 20), phone: text(d.phone, 24), name: text(d.name, 80), tel: text(d.tel, 24), mail: text(d.mail, 120) }),
  deliveries: d => { const x = { kind: d.kind === 'block' ? 'block' : 'job', status: d.status === 'off' ? 'off' : 'on', company: idOk(d.company) ? d.company : '', date: d.date, gate: idOk(d.gate) ? d.gate : '', gear: [...new Set((Array.isArray(d.gear) ? d.gear : []).filter(idOk))].slice(0, 30), start: d.start, end: d.end,
      what: text(d.what, 120), vehicle: text(d.vehicle, 40), km: d.km === '' || d.km == null ? '' : whole(d.km, 0, 99999, ''), note: text(d.note, 400), need: ['crane', 'lift'].includes(d.need) ? d.need : '', notice: notice(d.notice), by: text(d.by, 40), at: text(d.at, 30) };
    if (!dateOk(x.date) || !Number.isInteger(x.start) || !Number.isInteger(x.end) || x.start < 0 || x.end <= x.start || x.end > 1440 || !uses(x).length) throw new Stop('Ten termin jest nieprawidłowy.'); return x }
};
function places(a) { const seen = new Set(); return (Array.isArray(a) ? a : []).filter(p => p && idOk(p.id) && !seen.has(p.id) && seen.add(p.id)).slice(0, 30).map(p => { const kind = ['gate', 'crane', 'lift'].includes(p.kind) ? p.kind : 'gate'; return { id: p.id, kind, name: text(p.name, 40) || 'Miejsce', types: kind === 'gate' ? names(p.types, 24, 40) : [] } }) }
function notice(n) { if (!n || !['moved', 'new', 'off', 'gear'].includes(n.t)) return null; return n.t === 'moved' ? { t: 'moved', date: dateOk(n.date) ? n.date : '2000-01-01', gate: idOk(n.gate) ? n.gate : '', start: whole(n.start, 0, 1440, 0), end: whole(n.end, 0, 1440, 0) } : { t: n.t } }

/* ========== Worker: kieruje ruch ========== */
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!/^\/(api|g|l)\//.test(url.pathname)) return env.ASSETS.fetch(req);
    const from = req.headers.get('origin'); /* obca strona nie może wysyłać zapisów w imieniu użytkownika */
    if (from && (req.method !== 'GET' || req.headers.get('upgrade')) && new URL(from).host !== url.host) return reply({ say: 'Niedozwolone źródło.' }, 403);
    let ns = env.BUDOWA; try { ns = env.BUDOWA.jurisdiction('eu') } catch { /* lokalny podgląd nie zna regionów */ }
    return ns.getByName('liberty-tower').fetch(req);
  }
};

/* ========== Budowa: baza, zasady i podgląd na żywo ========== */
export class Budowa extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql; this.back = new Map();
    this.sql.exec(`CREATE TABLE IF NOT EXISTS docs(col TEXT NOT NULL, id TEXT NOT NULL, date TEXT, data TEXT NOT NULL, PRIMARY KEY(col, id));
      CREATE INDEX IF NOT EXISTS docs_date ON docs(col, date);
      CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(h TEXT PRIMARY KEY, person TEXT NOT NULL, admin INTEGER NOT NULL, seen INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS codes(h TEXT PRIMARY KEY, person TEXT NOT NULL, until INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY, type TEXT NOT NULL, size INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS chunks(file TEXT NOT NULL, n INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY(file, n));
      CREATE TABLE IF NOT EXISTS hits(k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL);`);
    if (!this.meta('guest')) {
      this.meta('guest', token(12)); this.put('config', 'site', clean.config({ ...START.config, vehicles: VEHICLES }));
      for (const [id, c] of Object.entries(START.companies)) this.put('companies', id, c);
    }
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  /* ---------- baza ---------- */
  row(q, ...a) { return this.sql.exec(q, ...a).toArray()[0] }
  meta(k, v) { if (v !== undefined) this.sql.exec('INSERT OR REPLACE INTO meta(k, v) VALUES(?, ?)', k, v); return this.row('SELECT v FROM meta WHERE k = ?', k)?.v }
  get(col, id) { const r = this.row('SELECT data FROM docs WHERE col = ? AND id = ?', col, id); return r && JSON.parse(r.data) }
  all(col) { return this.sql.exec('SELECT id, data FROM docs WHERE col = ?', col).toArray().map(r => ({ ...JSON.parse(r.data), id: r.id })) }
  put(col, id, d) { this.sql.exec('INSERT OR REPLACE INTO docs(col, id, date, data) VALUES(?, ?, ?, ?)', col, id, d.date || null, JSON.stringify(d)) }
  hit(k, max, ms, say) { /* licznik prób: hasło, zapisy, zakładanie kont */
    const now = Date.now(), r = this.row('SELECT n, until FROM hits WHERE k = ?', k), n = r && r.until > now ? r.n + 1 : 1; if (n > max) throw new Stop(say, 429);
    this.sql.exec('INSERT OR REPLACE INTO hits(k, n, until) VALUES(?, ?, ?)', k, n, n > 1 ? r.until : now + ms); if (Math.random() < .02) this.sql.exec('DELETE FROM hits WHERE until < ?', now);
  }

  /* ---------- kto pyta ---------- */
  async who(req) {
    const t = cookie(req, 'sid'); if (!t) return null; const h = await hash(t), s = this.row('SELECT * FROM sessions WHERE h = ?', h); if (!s || s.person[0] === '-') return null; /* minus: osoba usunięta przez administratora */
    if (Date.now() - s.seen > DAY) this.sql.exec('UPDATE sessions SET seen = ? WHERE h = ?', Date.now(), h);
    return { h, id: s.person, admin: !!s.admin };
  }
  async enter(person, admin) { /* nowa sesja: w bazie leży tylko skrót, prawdziwy klucz ma przeglądarka */
    const t = token(32); this.sql.exec('INSERT INTO sessions(h, person, admin, seen) VALUES(?, ?, ?, ?)', await hash(t), person, admin ? 1 : 0, Date.now());
    return `sid=${t}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${YEAR}`;
  }
  me(w) { const p = w && !w.admin && this.get('people', w.id); return { setup: !this.meta('pass'), role: !w ? 'none' : w.admin ? 'admin' : p ? 'person' : 'guest', id: w?.id || '', region: this.ctx.id.jurisdiction || '', v: this.version() } }
  version() { return this.env.WERSJA?.id || 'lokalna' }

  async fetch(req) { try { return await this.route(req) } catch (e) { if (e instanceof Stop) return reply({ say: e.say, code: e.code }, e.status); console.error(e?.stack || String(e)); return reply({ say: 'Błąd serwera. Spróbuj ponownie.' }, 500) } }
  async route(req) {
    const url = new URL(req.url), path = url.pathname, M = req.method, ip = req.headers.get('cf-connecting-ip') || 'lokalnie', w = await this.who(req);
    const go = (to, c) => new Response(null, { status: 302, headers: { location: to, 'cache-control': 'no-store', ...(c ? { 'set-cookie': c } : {}) } });
    const body = async () => { const t = await req.text(); if (t.length > 2e5) throw new Stop('Za dużo danych.', 413); try { return JSON.parse(t) || {} } catch { throw new Stop('Nieprawidłowe dane.') } };

    /* link dla gości i link na drugie urządzenie */
    if (path.startsWith('/g/')) return equal(path.slice(3), this.meta('guest')) ? go('/', w ? null : await this.enter('p' + token(9), false)) : go('/#zly-link');
    if (path.startsWith('/l/')) { const c = this.row('SELECT * FROM codes WHERE h = ? AND until > ?', await hash(path.slice(3)), Date.now()); return c && this.get('people', c.person) ? go('/', await this.enter(c.person, false)) : go('/#zly-link') }

    if (path === '/api/me') return reply(this.me(w));
    if (path === '/api/setup' && M === 'POST') { /* pierwsze uruchomienie: kto pierwszy ustawi hasło, ten jest administratorem */
      const { password } = await body(); if (this.meta('pass')) throw new Stop('Hasło administratora jest już ustawione.', 409); this.strong(password);
      const salt = token(16), p = await stretch(password, salt); if (this.meta('pass')) throw new Stop('Hasło administratora jest już ustawione.', 409);
      this.meta('salt', salt); this.meta('pass', p); return reply({ ok: true }, 200, { 'set-cookie': await this.enter('admin', true) });
    }
    if (path === '/api/login' && M === 'POST') {
      const { password } = await body(), late = 'Za dużo prób. Odczekaj 15 minut.'; this.hit('login:' + ip, 8, 9e5, late); this.hit('login', 60, 9e5, late);
      if (!this.meta('pass') || !equal(await stretch(String(password || '').slice(0, 200), this.meta('salt')), this.meta('pass'))) throw new Stop('Złe hasło.', 403);
      this.sql.exec('DELETE FROM hits WHERE k = ?', 'login:' + ip); return reply({ ok: true }, 200, { 'set-cookie': await this.enter('admin', true) });
    }
    if (!w) return reply({ say: 'Otwórz link od administratora budowy.', code: 'none' }, 401);

    if (path === '/api/logout' && M === 'POST') { this.sql.exec('DELETE FROM sessions WHERE h = ?', w.h); this.shut(a => a.h === w.h); return reply({ ok: true }, 200, { 'set-cookie': 'sid=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' }) }
    if (path === '/api/ws') { if (req.headers.get('upgrade') !== 'websocket') throw new Stop('To adres podglądu na żywo.', 426); return this.live(w, url.searchParams.get('from')) }
    if (path === '/api/state') return reply(this.view(w, url.searchParams.get('from')));
    if (path === '/api/write' && M === 'POST') return reply(this.write(w, await body()));
    if (path === '/api/pair' && M === 'POST') { if (w.admin || !this.get('people', w.id)) throw new Stop('Najpierw podaj swoje dane.', 403); const c = token(18), now = Date.now(); this.sql.exec('DELETE FROM codes WHERE until < ? OR person = ?', now, w.id); this.sql.exec('INSERT INTO codes(h, person, until) VALUES(?, ?, ?)', await hash(c), w.id, now + 9e5); return reply({ link: url.origin + '/l/' + c }) }
    const file = /^\/api\/files\/([\w-]{1,40})$/.exec(path)?.[1];
    if (file && M === 'GET') return this.file(file);

    if (!w.admin) throw new Stop('To może zrobić tylko administrator.', 403);
    if (path === '/api/link') { if (M === 'POST') { this.meta('guest', token(12)); /* gość, który nie podał danych, traci dostęp */ const known = new Set(this.all('people').map(p => p.id)); for (const s of this.sql.exec('SELECT h, person FROM sessions WHERE admin = 0').toArray()) if (!known.has(s.person)) { this.sql.exec('DELETE FROM sessions WHERE h = ?', s.h); this.shut(a => a.h === s.h) } } return reply({ link: url.origin + '/g/' + this.meta('guest') }) }
    if (path === '/api/password' && M === 'POST') { const { old, password } = await body(); this.hit('pass', 10, 9e5, 'Za dużo prób. Odczekaj 15 minut.'); if (!equal(await stretch(String(old || '').slice(0, 200), this.meta('salt')), this.meta('pass'))) throw new Stop('Obecne hasło jest inne.', 403); this.strong(password);
      const salt = token(16), p = await stretch(password, salt); this.meta('salt', salt); this.meta('pass', p); this.sql.exec('DELETE FROM sessions WHERE admin = 1 AND h <> ?', w.h); this.shut(a => a.admin && a.h !== w.h); return reply({ ok: true }) }
    if (path === '/api/files' && M === 'POST') return this.upload(req);
    if (file && M === 'DELETE') { this.sql.exec('DELETE FROM files WHERE id = ?', file); this.sql.exec('DELETE FROM chunks WHERE file = ?', file); return reply({ ok: true }) }
    if (path === '/api/backup') return reply(Object.fromEntries(COLS.map(c => [c, this.all(c)])), 200, { 'content-disposition': 'attachment; filename="grafik-dostaw-kopia.json"' });
    throw new Stop('Nie ma takiej strony.', 404);
  }
  strong(p) { if (typeof p !== 'string' || p.length < 10 || p.length > 200) throw new Stop('Hasło musi mieć co najmniej 10 znaków.') }

  /* ---------- podgląd na żywo ---------- */
  view(w, from) {
    const d = {}, since = dateOk(from) ? from : '2000-01-01';
    for (const c of COLS) d[c] = {};
    for (const r of this.sql.exec("SELECT col, id, data FROM docs WHERE date IS NULL OR date >= ?", since)) if (this.sees(w, r.col, r.id)) d[r.col][r.id] = JSON.parse(r.data);
    return { t: 'all', me: this.me(w), d };
  }
  sees(w, col, id) { return col !== 'people' || w.admin || w.id === id }
  live(w, from) {
    const [mine, theirs] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(theirs); theirs.serializeAttachment(w); theirs.send(JSON.stringify(this.view(w, from)));
    return new Response(null, { status: 101, webSocket: mine });
  }
  webSocketMessage(ws, m) { const w = ws.deserializeAttachment(); let from; try { from = JSON.parse(m).from } catch { return } if (w && dateOk(from)) ws.send(JSON.stringify(this.view(w, from))) }
  webSocketClose(ws) { try { ws.close() } catch { /* już zamknięte */ } }
  tell(col, id, d) { const m = JSON.stringify({ t: 'set', c: col, i: id, d }); for (const ws of this.ctx.getWebSockets()) { const w = ws.deserializeAttachment(); if (w && this.sees(w, col, id)) try { ws.send(m) } catch { /* rozłączony */ } } }
  shut(test) { for (const ws of this.ctx.getWebSockets()) { const w = ws.deserializeAttachment(); if (w && test(w)) try { ws.close(4001, 'koniec') } catch { /* rozłączony */ } } }

  /* ---------- zapisy ---------- */
  write(w, { op, path, data }) {
    const [col, id, more] = String(path || '').split('/'); if (more !== undefined || !COLS.includes(col) || !idOk(id) || !['put', 'patch', 'del'].includes(op)) throw new Stop('Nieprawidłowy zapis.');
    if (!w.admin) this.hit('write:' + w.id, 120, 6e5, 'Za dużo zmian naraz. Odczekaj kilka minut.');
    const old = this.get(col, id); if (op === 'patch' && !old) throw new Stop('Tego wpisu już nie ma.', 404);
    if (op === 'del') { if (!old) return { ok: true }; this.may(w, col, id, old, null, {}); this.sql.exec('DELETE FROM docs WHERE col = ? AND id = ?', col, id); if (col === 'people') { this.sql.exec("UPDATE sessions SET person = '-' || person WHERE person = ?", id); this.shut(a => a.id === id) } this.tell(col, id, null); return { ok: true } }
    const raw = op === 'patch' ? { ...old, ...data } : { ...data }; let d = clean[col] ? clean[col](raw) : {};
    d = this.may(w, col, id, old, d, op === 'patch' ? data : null, raw) || d;
    if (col === 'deliveries' && d.status === 'on') this.free(id, d);
    if (col === 'people' && w.admin && !old) this.sql.exec("UPDATE sessions SET person = ? WHERE person = '-' || ?", id, id);
    this.put(col, id, d); this.tell(col, id, d); return { ok: true, d };
  }

  /* Kto co może zmienić. Administrator wszystko, inni tylko swoje sprawy. */
  may(w, col, id, old, d, patch, raw) {
    if (w.admin) { if (col === 'people' && d) d.ok = raw.ok === true; if (col === 'drivers' && d && !dateOk(d.date)) throw new Stop('Nieprawidłowa data.'); return d }
    const no = () => { throw new Stop('Nie masz uprawnień do tej zmiany.', 403) }, me = this.get('people', w.id);
    if (col === 'companies') { /* nowa osoba może dopisać swoją firmę */
      if (old || !d) no(); const L = this.all('companies'); if (L.some(c => c.name.toLowerCase() === d.name.toLowerCase())) throw new Stop('Ta firma jest już na liście.'); this.hit('firm:' + w.id, 3, 30 * DAY, 'Nie możesz dodać więcej firm. Poproś administratora.'); return d }
    if (col === 'people') { if (id !== w.id || !d) no(); if (!this.get('companies', d.company)) throw new Stop('Wybierz firmę.'); d.ok = old?.ok === true && old.company === d.company; return d }
    if (!me) no();
    const mine = j => j && j.kind === 'job' && (j.by === w.id || me.ok && j.company === me.company), cfg = this.get('config', 'site'), now = nowMinutes(), open = j => minutes(j.date, j.start) - now >= cfg.cutoff;
    const closed = () => { throw new Stop('Do przyjazdu zostało za mało czasu. Zmianę zrobi administrator' + (cfg.contact ? ': ' + cfg.contact : '.'), 403) };
    if (col === 'drivers') { const j = this.get('deliveries', id); if (!mine(j)) no(); if (d && !open(j)) closed(); if (d) d.date = j.date; return d }
    if (col !== 'deliveries') no();
    if (old && !mine(old)) no();
    if (!d) { if (!open(old)) closed(); return }
    if (old && Object.keys(patch || {}).every(k => k === 'notice') && patch.notice === null) return d; /* „Rozumiem” działa zawsze */
    if (old && !open(old)) closed();
    d.kind = 'job'; d.company = me.company; d.by = old ? old.by : w.id; d.at = old ? old.at : new Date().toISOString(); if (d.notice) d.notice = old?.notice || null;
    const slot = j => [j.date, j.start, j.end, j.gate].join(), same = old && slot(old) === slot(d);
    if (!cfg.gearOpen) { if (!d.gate) no(); d.gear = same && old ? old.gear : [] }
    if (!same) {
      if (!old) this.hit('book:' + w.id, 40, DAY, 'To już 40 rezerwacji dzisiaj. Kolejne zrobi administrator.');
      const undo = old && this.back.get(id); if (!(undo?.slot === slot(d) && undo.until > Date.now())) this.allowed(d, cfg, now);
      if (old) this.back.set(id, { slot: slot(old), until: Date.now() + 6e4 });
    } else if (d.vehicle !== old.vehicle) this.accepts(d);
    return d;
  }
  allowed(d, cfg, now) { /* godziny, dni i wyprzedzenie obowiązują firmy i gości */
    if (!cfg.days.includes(new Date(d.date + 'T12:00Z').getUTCDay())) throw new Stop('W tym dniu budowa nie przyjmuje dostaw.');
    if (d.start < cfg.open || d.end > cfg.close) throw new Stop(`Dostawy są od ${hm(cfg.open)} do ${hm(cfg.close)}.`);
    if (minutes(d.date, d.start) < now + cfg.notice * 60) throw new Stop(`Rezerwacja najpóźniej ${cfg.notice} h przed przyjazdem.`);
    if (minutes(d.date) > now + 400 * 1440) throw new Stop('Ten termin jest zbyt odległy.'); this.accepts(d);
  }
  accepts(d) { const s = this.stage(d.date); for (const id of uses(d)) { const p = s.places.find(p => p.id === id); if (!p) throw new Stop('To miejsce nie działa w tym etapie budowy.'); if (p.kind === 'gate' && p.types.length && !p.types.includes(d.vehicle)) throw new Stop(`${p.name} nie przyjmuje: ${d.vehicle || 'tego transportu'}.`) } }
  stage(date) { const L = this.all('stages').sort((a, b) => a.from < b.from ? -1 : a.from > b.from ? 1 : 0); if (!L.some(s => !s.from)) L.unshift({ from: '', name: 'Etap 1', places: [...this.get('config', 'site').gates.map(g => ({ ...g, kind: 'gate', types: [] })), ...GEAR] }); return L.findLast(s => s.from <= date) || L[0] }
  free(id, d) { /* jedno miejsce, jeden termin */
    const mine = uses(d); for (const r of this.sql.exec("SELECT id, data FROM docs WHERE col = 'deliveries' AND date = ?", d.date)) { if (r.id === id) continue; const o = JSON.parse(r.data); if (o.status === 'off' || o.start >= d.end || d.start >= o.end) continue; const hit = uses(o).find(x => mine.includes(x)); if (!hit) continue;
      const p = this.stage(d.date).places.find(p => p.id === hit)?.name || 'To miejsce', who = o.kind === 'block' ? 'blokada' : this.get('companies', o.company)?.name || 'inna firma'; throw new Stop(`To okno jest już zajęte: ${p}, ${who}, ${hm(o.start)}–${hm(o.end)}. Wybierz inną godzinę.`, 409, 'taken') }
  }

  /* ---------- plany placu ---------- */
  async upload(req) {
    const type = (req.headers.get('content-type') || '').split(';')[0]; if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) throw new Stop('Wgraj JPG, PNG albo WebP.', 415);
    if (+req.headers.get('content-length') > 16 * MB) throw new Stop('Plik jest za duży (limit 16 MB).', 413); const a = new Uint8Array(await req.arrayBuffer()); if (!a.length || a.length > 16 * MB) throw new Stop('Plik jest za duży (limit 16 MB).', 413);
    const s = String.fromCharCode(...a.slice(0, 12)), real = s.startsWith('\xff\xd8\xff') ? 'image/jpeg' : s.startsWith('\x89PNG') ? 'image/png' : s.startsWith('RIFF') && s.endsWith('WEBP') ? 'image/webp' : ''; if (real !== type) throw new Stop('To nie wygląda na obraz.', 415);
    if (this.row('SELECT COALESCE(SUM(size), 0) AS n FROM files').n + a.length > 800 * MB) throw new Stop('Skończyło się miejsce na pliki. Usuń stare plany.', 507);
    const id = 'f' + token(15); this.ctx.storage.transactionSync(() => { this.sql.exec('INSERT INTO files(id, type, size) VALUES(?, ?, ?)', id, type, a.length); for (let n = 0; n * MB < a.length; n++) this.sql.exec('INSERT INTO chunks(file, n, data) VALUES(?, ?, ?)', id, n, a.slice(n * MB, (n + 1) * MB)) });
    return reply({ id, url: '/api/files/' + id });
  }
  file(id) {
    const f = this.row('SELECT * FROM files WHERE id = ?', id); if (!f) throw new Stop('Nie ma takiego pliku.', 404); const a = new Uint8Array(f.size); let n = 0;
    for (const r of this.sql.exec('SELECT data FROM chunks WHERE file = ? ORDER BY n', id)) { a.set(new Uint8Array(r.data), n); n += r.data.byteLength }
    return new Response(a, { headers: { 'content-type': f.type, 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } });
  }
}
