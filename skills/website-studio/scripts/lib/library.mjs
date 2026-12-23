// Free photos from the internet, limited to licences that allow a business website and changes.
// Openverse needs no key, but answers only about 10 searches a day without one: a search is one request, answers are
// remembered for 30 days, and Wikimedia Commons stands in.
import path from 'node:path';
import { createHash } from 'node:crypto';
import { UserError, readJson, studioHome, writeJson } from './util.mjs';
import { noAnswer } from './net.mjs';

const UA = 'website-studio (+https://github.com/farukEncoded/claude-website-studio)';
const OPENVERSE = 'https://api.openverse.org/v1/';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const CACHE_DAYS = 30;

/** Licence sets. All allow business use and changes (crop, resize); NC and ND licences are never offered. */
export const LICENSE_SETS = {
  free: ['cc0', 'pdm'],                       // no credit needed
  credit: ['cc0', 'pdm', 'by'],               // default: CC BY needs a credit line, which the site shows by itself
  sharealike: ['cc0', 'pdm', 'by', 'by-sa'],
};
export const ALLOWED = new Set(LICENSE_SETS.sharealike);
const LICENSE_NAMES = { cc0: 'CC0', pdm: 'Public Domain', by: 'CC BY', 'by-sa': 'CC BY-SA' };
const SOURCE_NAMES = { wikimedia: 'Wikimedia Commons', stocksnap: 'StockSnap', rawpixel: 'rawpixel', nappy: 'Nappy', flickr: 'Flickr', nasa: 'NASA' };

export function licenseSet(name = 'credit') {
  const set = LICENSE_SETS[String(name).toLowerCase()];
  if (!set) throw new UserError(`Unknown licence choice "${name}".`, 'Use --license free (no credit needed), credit (default) or sharealike');
  return set;
}

/** "https://creativecommons.org/licenses/by/3.0/" or "cc-by-sa-4.0" -> { license, version } */
export function parseLicense(text) {
  const t = String(text || '').toLowerCase();
  if (/zero|cc-?0|publicdomain\/zero/.test(t)) return { license: 'cc0', version: '1.0' };
  if (/publicdomain|public domain|\bpd\b|^pd|pdm/.test(t)) return { license: 'pdm', version: '' };
  const m = t.match(/(?:licenses\/|cc[- ])((?:by|nc|nd|sa|sampling)(?:[-+ ](?:nc|nd|sa|by))*\+?)[/ -]*([0-9.]+)?/);
  return m ? { license: m[1].replace(/ /g, '-'), version: m[2] || '' } : { license: t || 'unknown', version: '' };
}

const safe = (s) => String(s).replace(/[[\]()*`]/g, ' ').replace(/\s+/g, ' ').trim();
/** What every result shares, with the credit line in the small markup the site understands. */
export function describe({ title, creator, license, version, licenseUrl, source, page }) {
  const lic = String(license || '').toLowerCase();
  const licenseName = `${LICENSE_NAMES[lic] || lic.toUpperCase()}${version && !['cc0', 'pdm'].includes(lic) ? ` ${version}` : ''}`;
  const t = String(title || 'Untitled').replace(/\s+/g, ' ').trim() || 'Untitled'; const c = String(creator || '').replace(/\s+/g, ' ').trim(); const s = SOURCE_NAMES[source] || source || 'Openverse';
  const link = (words, url) => (/^https:\/\/\S+$/.test(url || '') && !/[()]/.test(url) ? `[${safe(words)}](${url})` : safe(words));
  return { title: t, creator: c || 'Unknown', license: lic, licenseName, licenseUrl: licenseUrl || null, needsCredit: !['cc0', 'pdm'].includes(lic), shareAlike: /(^|-)sa$/.test(lic), source: s, credit: `${link(t, page)}${c ? ` by ${safe(c)}` : ''}, ${link(licenseName, licenseUrl)}, via ${s}` };
}

// ---------------- requests ----------------

const cacheFile = (key) => path.join(studioHome(), 'cache', 'library', `${createHash('sha1').update(key).digest('hex')}.json`);

export async function getJson(url, { cache = false, tries = 1, timeout = 20000 } = {}) {
  const hit = cache ? readJson(cacheFile(url), null) : null;
  if (hit && Date.now() - hit.at < CACHE_DAYS * 86400e3) return { data: hit.data, left: null, cached: true };
  try { return await requestJson(url, { cache, tries, timeout }); } catch (e) {
    if (hit) return { data: hit.data, left: null, cached: true };   // offline or busy: an older answer beats none
    throw e;
  }
}

const ADDRESSES = 'All addresses that photos come from: references/setup.md, "In the cloud".';

async function requestJson(url, { cache, tries, timeout }) {
  const host = new URL(url).host;
  for (let i = 1; ; i++) {
    let res; let data = null;
    try { res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(timeout) }); }
    catch (e) { throw Object.assign(noAnswer('Could not reach the free photo library', url, e, 'Or use your own photos.', ADDRESSES), { busy: true }); }
    if (res.status === 429) throw Object.assign(new UserError(`The free photo library at ${host} has reached its limit for now.`, 'Try again tomorrow, or use your own photos.'), { limit: true });
    if (res.status === 404) throw new UserError('That photo was not found in the library.', 'Search again and use an id from the results.');
    if (res.ok) data = await res.json().catch(() => null);
    const busy = !data || /too-busy|maxlag|ratelimited/.test(data?.error?.code || '');
    if (!busy) {
      const left = Number(res.headers.get('x-ratelimit-available-anon_search') ?? NaN);
      if (cache) { try { writeJson(cacheFile(url), { at: Date.now(), url, data }); } catch { /* the cache is only a help */ } }
      return { data, left: Number.isFinite(left) ? left : null, cached: false };
    }
    if (i >= tries) throw Object.assign(new UserError(`The free photo library at ${host} is busy (${data?.error?.code || res.status}).`, 'Try again in a minute, or use your own photos.'), { busy: true });
    await new Promise((r) => setTimeout(r, 700 * i));
  }
}

/** Download a file; refuses web pages and anything over the size limit. Returns { buffer, type }. */
export async function fetchFile(url, { maxBytes = 60 * 1024 * 1024, what = 'file' } = {}) {
  if (!/^https?:\/\//i.test(url || '')) throw new UserError(`The ${what} has no download link.`, 'Pick another one.');
  let res; try { res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(180000) }); } catch (e) { throw noAnswer('Download failed', url, e, 'Or pick another one.', ADDRESSES); }
  if (!res.ok) throw new UserError(`Download failed (${res.status}).`, 'The file may have moved: pick another one.');
  const type = res.headers.get('content-type') || '';
  if (/text\/html|application\/json/i.test(type)) throw new UserError(`The link gave a web page, not a ${what}.`, 'Pick another one, or save it by hand and add the file.');
  if (Number(res.headers.get('content-length') || 0) > maxBytes) throw new UserError(`The ${what} is too large.`, 'Pick another one.');
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > maxBytes) throw new UserError(`The ${what} is too large.`, 'Pick another one.');
  if (buffer.length < 60) throw new UserError('The download was empty.', 'Pick another one.');
  return { buffer, type };
}

// ---------------- searches ----------------

const words = (q) => [...new Set(String(q).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2))];
const FILLER = new Set(['photo', 'picture', 'image', 'background', 'the', 'and', 'for', 'with']);

/** Openverse wants every word to match, so ask for the two that say most, then for the first one alone. */
export function openverseQueries(q) { const w = words(q).filter((x) => !FILLER.has(x)); const best = w.length ? w : words(q); return [...new Set([best.slice(0, 2).join(' '), best[0]].filter(Boolean))]; }

/** How many of the asked words a result mentions (title counts double). */
export function wordScore(q, title, tags = []) { const t = String(title).toLowerCase(); const all = tags.join(' ').toLowerCase(); return words(q).reduce((s, w) => s + (t.includes(w) ? 2 : 0) + (all.includes(w) ? 1 : 0), 0); }

export function openverseUrl({ q, licenses, sources, pageSize = 20 }) {
  const u = new URL('images/', OPENVERSE);
  for (const [k, v] of Object.entries({ q, license: licenses.join(','), source: sources.join(','), size: 'large', mature: 'false', page_size: String(pageSize) })) u.searchParams.set(k, v);
  return u.toString();
}
export const openverseItemUrl = (id) => new URL(`images/${encodeURIComponent(id)}/`, OPENVERSE).toString();

export function commonsUrl({ q, id, filter = '', limit = 30, thumb = 500 }) {
  const u = new URL(COMMONS);
  const pick = id ? { pageids: id } : { generator: 'search', gsrsearch: ['filetype:bitmap', words(q).slice(0, 4).join(' '), filter].filter(Boolean).join(' '), gsrnamespace: '6', gsrlimit: String(limit) };
  for (const [k, v] of Object.entries({ action: 'query', format: 'json', formatversion: '2', ...pick, prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: String(thumb) })) u.searchParams.set(k, v);
  return u.toString();
}
export const commonsLicenseFilter = (licenses) => `haslicense:${['unrestricted', ...(licenses.includes('by') ? ['attribution'] : []), ...(licenses.includes('by-sa') ? ['sharealike'] : [])].join('|')}`;

const plain = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&quot;/g, "'").replace(/\s+/g, ' ').trim();
export function commonsRecords(data) {
  return (data?.query?.pages || []).filter((p) => p.imageinfo?.[0]).sort((a, b) => (a.index || 0) - (b.index || 0)).map((p) => {
    const i = p.imageinfo[0]; const m = i.extmetadata || {}; const { license, version } = parseLicense(m.License?.value || m.LicenseShortName?.value); const page = i.descriptionurl || null;
    return { id: `wm-${p.pageid}`, ...describe({ title: plain(m.ObjectName?.value) || String(p.title).replace(/^File:|\.\w+$/g, ''), creator: plain(m.Artist?.value).slice(0, 80), license, version, licenseUrl: m.LicenseUrl?.value, source: 'wikimedia', page }), page, file: i.url, thumb: i.thumburl || null, width: i.width || null, height: i.height || null, tags: plain(m.Categories?.value).split('|').slice(0, 8), restrictions: plain(m.Restrictions?.value) };
  });
}
/** The free sources hand out smaller copies than they list: rawpixel up to 1300 px, StockSnap 960 px. */
function delivered(url, w, h) {
  const big = Math.max(w || 0, h || 0); const most = /rawpixel\.com\/(editor_|image_)/.test(url) ? 1300 : /stocksnap\.io\/img-thumbs\/960w/.test(url) ? 960 : null;
  if (!most || !big) return { file: url, width: w || null, height: h || null };
  const k = Math.min(1, (most === 960 ? 960 / w : most / big)); return { file: url.replace(/\/editor_1024\//, '/image_1300/'), smaller: url, width: Math.round(w * k), height: Math.round(h * k) };
}
export function normalizeImage(r) {
  return { id: r.id, ...describe({ title: r.title, creator: r.creator, license: r.license, version: r.license_version, licenseUrl: r.license_url, source: r.source || r.provider, page: r.foreign_landing_url }), page: r.foreign_landing_url || null, thumb: r.thumbnail || null, ...delivered(r.url || '', r.width, r.height), tags: (r.tags || []).map((t) => t?.name).filter(Boolean).slice(0, 12) };
}

const STOCK = ['stocksnap', 'rawpixel', 'nappy'];
const NOT_A_PHOTO = /\b(png|transparent|clip ?art|stickers?|vectors?|illustrat\w*|drawing|sketch|psd|mockups?|templates?|engraving|painting|lithograph|posters?|logos?|icons?|svg|cartoon|collage|border|frame|wallpaper|background removed|remix(ed)?|vintage)\b/i;
export const shapeOf = (w, h) => (!w || !h ? null : h / w > 1.12 ? 'tall' : w / h > 1.12 ? 'wide' : 'square');

/** Real photos first, big enough, in the wanted shape, matching the most words. */
export function rankPhotos(list, { shape = null, q = '', any = false, large = false } = {}) {
  return list
    .filter((p) => p.file && ALLOWED.has(p.license) && !/\.(svg|gif|xcf|pdf|djvu|tiff?)(\?|$)/i.test(p.file))
    .filter((p) => any || !NOT_A_PHOTO.test(`${p.title} ${p.tags.slice(0, 6).join(' ')}`))
    .map((p, i) => { const small = p.width && p.height ? Math.max(p.width, p.height) < (large ? 1600 : 900) : false; const s = shapeOf(p.width, p.height); return { ...p, shape: s, small, score: i - 3 * wordScore(q, p.title, p.tags) + (small ? 60 : 0) + (shape && s && s !== shape ? 5 : 0) + (p.shareAlike ? 10 : 0) + (p.source === 'Wikimedia Commons' && !/unsplash/i.test(p.title) ? 6 : 0) + (Math.max(p.width || 0, p.height || 0) < 1200 ? 3 : 0) }; })
    .sort((a, b) => a.score - b.score).map(({ score, ...p }) => p);
}

export async function findPhotos({ q, licenses, count, shape, any, large = false }) {
  const found = new Map(); const notes = []; let left = null; let last = null; let failed = 0;
  const add = (list) => { for (const p of list) if (p.file && licenses.includes(p.license) && !found.has(p.id)) found.set(p.id, p); };
  const good = () => rankPhotos([...found.values()], { shape, q, any, large }).filter((p) => !p.small && wordScore(q, p.title, p.tags) > 0).length;
  const [first, second] = openverseQueries(q); const allowed = commonsLicenseFilter(licenses);
  const openverse = (w) => ['Openverse', async () => { const r = await getJson(openverseUrl({ q: w, licenses, sources: STOCK }), { cache: true }); if (r.left !== null) left = r.left; add((r.data.results || []).map(normalizeImage)); }];
  // Wikimedia keeps thousands of Unsplash photos from the years they were CC0: as good as stock, no key, no daily limit.
  const commons = (w, filter) => ['Wikimedia Commons', async () => add(commonsRecords((await getJson(commonsUrl({ q: w, filter }), { cache: true, tries: 5 })).data))];
  const steps = large ? [commons(first, 'unsplash haslicense:unrestricted'), commons(q, `filew:>1900 ${allowed}`), ...(second ? [commons(second, 'unsplash haslicense:unrestricted')] : []), commons(first, `filew:>1900 ${allowed}`)] : [openverse(first), commons(first, 'unsplash haslicense:unrestricted'), ...(second ? [openverse(second), commons(second, 'unsplash haslicense:unrestricted')] : []), commons(q, `filew:>1500 ${allowed}`), ...(second ? [commons(first, `filew:>1500 ${allowed}`)] : [])];
  for (const [name, run] of steps) { if (good() >= count) break; try { await run(); } catch (e) { failed++; last = e; notes.push(`${name}: ${e.limit ? 'daily limit reached' : 'not available right now'}`); } }
  if (failed === steps.length && !found.size) throw last;
  return { photos: [...found.values()], notes: [...new Set(notes)], left };
}
export async function photoById(id) {
  if (/^wm-\d+$/.test(id)) return commonsRecords((await getJson(commonsUrl({ id: id.slice(3) }), { tries: 3 })).data)[0] || {};
  return normalizeImage((await getJson(openverseItemUrl(id))).data);
}
