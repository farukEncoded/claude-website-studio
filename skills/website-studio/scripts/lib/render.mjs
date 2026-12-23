// site.json -> HTML. One function per kind of section. The HTML is the same for every look.
import { h, inline, paras, markdown, fit, plain } from './text.mjs';
import { icon } from './icons.mjs';

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const digits = (s) => String(s || '').replace(/[^\d+]/g, '');
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const has = (v) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length);

// ---------------- days and times ----------------

export function parseDays(text) {
  const t = String(text || '').toLowerCase().trim();
  if (/^(daily|every ?day|all)$/.test(t)) return [...DAYS];
  const out = [];
  for (const part of t.split(/[,;+&]/)) {
    const m = part.trim().match(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*(?:\s*(?:-|–|to)\s*(mon|tue|wed|thu|fri|sat|sun)[a-z]*)?$/);
    if (!m) return null;
    const a = DAYS.indexOf(m[1]); const b = m[2] ? DAYS.indexOf(m[2]) : a;
    for (let i = a; ; i = (i + 1) % 7) { out.push(DAYS[i]); if (i === b) break; }
  }
  return out.length ? out : null;
}
/** "mon-fri 7:00-18:00, sat 8-13, sun closed" as rows of opening hours; null when a part cannot be read. */
export function hoursFrom(text) {
  const clock = (s, other = '') => { const m = s.trim().match(/^(\d{1,2})(?:[:.h](\d{2}))?\s*(am|pm|h|uhr)?$/i); if (!m) return null; let hour = Number(m[1]); const end = (m[3] || '').toLowerCase(); const late = other.trim().match(/^(\d{1,2}).*pm$/i); if ((end === 'pm' || (!/m$/.test(end) && late && hour < Number(late[1]))) && hour < 12) hour += 12; if (end === 'am' && hour === 12) hour = 0; return hour <= 24 && Number(m[2] || 0) < 60 ? `${hour}:${m[2] || '00'}` : null; };
  const rows = []; let days = []; let last = null;
  for (const part of String(text || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean)) {
    const m = part.match(/^(\D*?)\s*:?\s*(\d.*|closed)$/i); if (!m) { days.push(part); continue; }
    const names = [...days, m[1].trim()].filter(Boolean).join(', '); days = []; if (names && !parseDays(names)) return null; last = names || last; if (!last) return null;
    if (/^closed$/i.test(m[2])) { rows.push({ days: last, closed: true }); continue; }
    const [open, close, more] = m[2].split(/\s*(?:-|–|—|\bto\b|\buntil\b)\s*/); const row = { days: last, open: clock(open, close), close: clock(close || '') }; if (more || !row.open || !row.close) return null; rows.push(row);
  }
  return rows.length && !days.length ? rows : null;
}
const dayName = (lang, d) => new Intl.DateTimeFormat(lang, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + DAYS.indexOf(d))));
const capital = (s, lang) => s.charAt(0).toLocaleUpperCase(lang) + s.slice(1);
export function daysText(text, lang, daily) {
  const d = parseDays(text); if (!d) return null;
  if (d.length === 7) return daily;
  const idx = d.map((x) => DAYS.indexOf(x)); const run = idx.every((x, i) => i === 0 || x === (idx[i - 1] + 1) % 7);
  return capital(d.length > 2 && run ? `${dayName(lang, d[0])} – ${dayName(lang, d[d.length - 1])}` : d.map((x) => dayName(lang, x)).join(', '), lang);
}
export function timeText(t, lang, clock) {
  const m = String(t || '').match(/^(\d{1,2})(?::(\d{2}))?$/); if (!m || Number(m[1]) > 24) return String(t || '');
  const o = clock ? { hourCycle: String(clock) === '12' ? 'h12' : 'h23' } : {};
  const f = new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC', ...o });
  const twelve = /h1[12]/.test(f.resolvedOptions().hourCycle || ''); const min = Number(m[2] || 0);
  const date = new Date(Date.UTC(2024, 0, 1, Number(m[1]) % 24, min));
  return (twelve && !min ? new Intl.DateTimeFormat(lang, { hour: 'numeric', timeZone: 'UTC', ...o }) : twelve ? f : new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC', ...o })).format(date);
}

// ---------------- small parts ----------------

function heading(c, text, cls = 'h2', level = null) {
  if (!has(text)) return '';
  const tag = level ? `h${level === 3 ? c.sub : level}` : c.h1 ? 'h2' : 'h1'; if (!level) { c.h1 = true; c.sub = tag === 'h1' ? 2 : 3; }      // names of items are one level below the heading of their section
  return `<${tag} class="${cls}" style="${fit(c.t(text))}">${inline(c.t(text), c.link)}</${tag}>`;
}
const label = (c, s) => (has(s.label) ? `<p class="lb">${inline(c.t(s.label), c.link)}</p>` : '');
const lead = (c, text) => (has(text) ? `<div class="ld tx">${paras(c.t(text), c.link)}</div>` : '');
const small = (c, text) => (has(text) ? `<p class="nt">${inline(c.t(text), c.link)}</p>` : '');
const head = (c, s) => { const x = label(c, s) + heading(c, s.title) + lead(c, s.text); return x ? `<div class="hd">${x}</div>` : ''; };

function defaultWords(c, to) { const k = String(to || ''); return k === 'phone' ? c.ui('call') : k === 'whatsapp' ? 'WhatsApp' : k === 'email' ? c.ui('email') : k === 'map' ? c.ui('directions') : ''; }
function button(c, b, cls = 'btn', where = 'button') {
  if (!b) return ''; const o = typeof b === 'string' ? { text: b } : b; const l = c.link(o.to, where); const words = has(o.text) ? c.t(o.text) : defaultWords(c, o.to);
  if (!l || !words) { if (l && !words) c.problem('error', where, `A button has no words.`, 'Give it a "text".'); return ''; }
  return `<a class="${cls}" href="${h(l.href)}"${l.attrs || ''}>${inline(words)}</a>`;
}
function actions(c, s) {
  const b = [...list(s.button), ...list(s.button2), ...list(s.buttons)];
  const x = b.map((one, i) => button(c, one, i ? 'btn alt' : 'btn')).join('');
  return x ? `<div class="acts">${x}</div>` : '';
}
const more = (c, to, words) => { const l = c.link(to); return l ? `<a class="more" href="${h(l.href)}"${l.attrs || ''}>${inline(c.t(words))}${icon('arrow')}</a>` : ''; };
/** Pictures are cut to the shape of their place, so a wide photo in a tall place needs more pixels than the place is wide. */
const SHAPE = { banner: 2.33, split: 0.8, cover: 0.9, item: 1.333, people: 0.8, story: 1.25, menu: 1.78, visit: 0.72 };
function forShape(c, photo, sizes, place) { const z = c.size(photo); const box = c.look.shapes?.[place] || SHAPE[place]; const k = z && box ? Math.min(2.2, z.width / z.height / box) : 1; return k < 1.08 ? sizes : sizes.replace(/(\d+)vw/g, (_, n) => `${Math.round(n * k)}vw`); }
function figure(c, photo, o = {}) {
  if (!has(photo)) return ''; const img = c.img(photo, o.sizes ? { ...o, sizes: forShape(c, photo, o.sizes, o.place) } : o); if (!img) return '';
  return `<figure class="pic">${img}${has(o.caption) ? `<figcaption>${inline(c.t(o.caption), c.link)}</figcaption>` : ''}</figure>`;
}
const n = (items) => `n${Math.min(items.length, 12)}`;
/** How wide a picture in a list is shown, following the columns in base.css. */
const cols = (count, i = 0) => { const wide = { 1: 100, 2: 50, 3: 33, 4: 25, 5: i < 3 ? 33 : 50, 6: 33, 7: i < 4 ? 25 : 33, 8: 25, 9: 33, 10: 20, 11: 25 }[count] || 25; const mid = [3, 6, 9].includes(count) ? '(min-width: 700px) 33vw' : count === 1 || (count % 2 && i === count - 1) ? '(min-width: 620px) 100vw' : '(min-width: 620px) 50vw'; return `(min-width: 960px) ${wide}vw, ${mid}, 100vw`; };
const wrap = (c, s, body, { cls = '', two = false } = {}) => `<div class="in">${head(c, s)}<div class="bd${cls ? ` ${cls}` : ''}${two ? ' two' : ''}">${body}</div>${s.kind !== 'cta' && (s.button || s.buttons) ? actions(c, s) : ''}</div>`;

// ---------------- facts used in several places ----------------

export function hoursTable(c) {
  const hrs = list(c.site.contact?.hours); if (!hrs.length) return '';
  const rows = []; let last = null;
  for (const r of hrs) {
    const name = daysText(r.days, c.lang, c.ui('daily')) || c.t(r.days);
    const time = r.closed ? c.ui('closed') : r.open ? `${timeText(r.open, c.lang, c.site.contact.clock)} – ${timeText(r.close, c.lang, c.site.contact.clock)}` : c.t(r.text || '');
    const cell = r.open && !r.closed ? `<span class="nb">${h(time)}</span>` : h(time);      // "12:30 PM" stays on one line
    if (last && last.name === name) { last.time += `<br>${cell}`; continue; }
    rows.push(last = { name, time: cell });
  }
  return `<table class="hrs"><tbody>${rows.map((r) => `<tr><th scope="row">${h(r.name)}</th><td>${r.time}</td></tr>`).join('')}</tbody></table>${has(c.site.contact.hoursNote) ? `<p class="nt">${inline(c.t(c.site.contact.hoursNote), c.link)}</p>` : ''}`;
}
function facts(c, { only = null, hours = true } = {}) {
  const k = c.site.contact || {}; const want = (x) => !only || only.includes(x); const rows = [];
  const row = (term, html) => rows.push(`<div><dt>${h(term)}</dt><dd>${html}</dd></div>`);
  const go = (to, words) => { const l = c.link(to); return l ? `<a href="${h(l.href)}"${l.attrs || ''}>${words}</a>` : words; };
  if (k.address && want('address')) row(c.ui('address'), `${inline(c.t(k.address))}<br>${go('map', h(c.ui('directions')))}`);
  if (k.phone && want('phone')) row(c.ui('phone'), go('phone', `<bdi>${h(k.phone)}</bdi>`));
  if (k.whatsapp && want('whatsapp')) row('WhatsApp', go('whatsapp', `<bdi>${h(k.whatsapp === true ? k.phone : k.whatsapp)}</bdi>`));
  if (k.email && want('email')) row(c.ui('email'), go('email', `<bdi>${h(k.email)}</bdi>`));
  const dl = rows.length ? `<dl class="facts">${rows.join('')}</dl>` : '';
  const t = hours ? hoursTable(c) : '';
  return dl + (t ? `<div class="hours"><h${c.sub} class="h3">${h(c.ui('hours'))}</h${c.sub}>${t}</div>` : '');
}

function form(c, f) {
  const via = f.via || (c.site.contact?.whatsapp ? 'whatsapp' : c.site.contact?.email ? 'email' : null);
  const target = via === 'whatsapp' ? c.link('whatsapp') : via === 'email' ? c.link('email') : via === 'url' && /^https:\/\//.test(f.url || '') ? { href: f.url } : null;
  if (!target) { c.problem('error', 'form', 'The form has nowhere to go.', 'Set contact.whatsapp or contact.email, or form.via "url" with the address of a form service.'); return ''; }
  const known = { name: ['text', 'name', 'name'], phone: ['tel', 'tel', 'phone'], email: ['email', 'email', 'email'], date: ['date', 'off', 'date'], time: ['time', 'off', 'time'], people: ['number', 'off', 'people'], message: ['area', 'off', 'message'] };
  const fields = list(f.fields).length ? f.fields : ['name', 'message'];
  const one = (x) => {
    const o = typeof x === 'string' ? { name: x } : x; const k = known[o.name]; const type = o.type || (o.options ? 'select' : k?.[0] || 'text');
    const words = has(o.label) ? c.t(o.label) : k ? c.ui(k[2]) : o.name; const need = o.required ?? ['name', 'message'].includes(o.name);
    const a = `name="${h(o.name)}"${need ? ' required' : ''} data-label="${h(words)}"`; const opt = need ? '' : ` <small>(${h(c.ui('optional'))})</small>`;
    const input = type === 'area' ? `<textarea ${a} rows="5"></textarea>` : type === 'select' ? `<select ${a}><option value="">${h(c.ui('choose'))}</option>${list(o.options).map((v) => `<option>${h(c.t(v))}</option>`).join('')}</select>`
      : `<input type="${h(type)}" ${a}${k && k[1] !== 'off' ? ` autocomplete="${k[1]}"` : ''}${type === 'number' ? ' min="1" inputmode="numeric"' : ''}>`;
    return { wide: type === 'area' || fields.length < 3, html: `<label class="f"><span>${h(words)}${opt}</span>${input}</label>` };
  };
  const cells = fields.map(one); const narrow = cells.filter((x) => !x.wide); const wide = cells.filter((x) => x.wide);
  const words = has(f.button) ? c.t(f.button) : c.ui(via === 'whatsapp' ? 'sendWhatsapp' : via === 'email' ? 'sendEmail' : 'send');
  const note = via === 'whatsapp' ? c.ui('noteWhatsapp') : via === 'email' ? c.ui('noteEmail') : has(f.note) ? c.t(f.note) : '';
  return `<form action="${h(target.href.split('?')[0])}" method="${via === 'url' ? 'post' : 'get'}" data-via="${via}"${has(f.subject) ? ` data-subject="${h(c.t(f.subject))}"` : ''}>${narrow.length ? `<div class="two-f">${narrow.map((x) => x.html).join('')}</div>` : ''}${wide.map((x) => x.html).join('')}<button class="btn" type="submit">${h(words)}</button>${note ? `<p class="nt">${h(note)}</p>` : ''}</form>`;
}

const priceRow = (c, i) => `<li><div class="ln"><span class="nm">${inline(c.t(i.name || i.title), c.link)}${list(i.tags).length ? ` <span class="tags">${list(i.tags).map((t) => h(c.t(t))).join(', ')}</span>` : ''}</span>${has(i.price) ? `<span class="dots" aria-hidden="true"></span><span class="pr">${h(c.t(String(i.price)))}</span>` : ''}</div>${has(i.text) ? `<p>${inline(c.t(i.text), c.link)}</p>` : ''}</li>`;

/** Photos in rows that fill the width exactly, following their own shapes. */
export function photoRows(ratios, target) {
  const rows = []; let row = []; let sum = 0;
  ratios.forEach((r, i) => { row.push(i); sum += r; if (sum >= target) { rows.push(row); row = []; sum = 0; } });
  if (row.length) { const total = row.reduce((a, i) => a + ratios[i], 0); if (rows.length && total < target * 0.55) rows[rows.length - 1].push(...row); else rows.push(row); }
  const out = []; for (const r of rows) { const total = r.reduce((a, i) => a + ratios[i], 0); for (const i of r) out[i] = { n: r.length, share: Math.floor((ratios[i] / total) * 1e5) / 1e5 }; }      // rounded down: together never wider than the row
  return out;
}

/** Price groups in two columns of about the same height, in their order: [[a], [b, c]]. */
export function twoColumns(groups) {
  const tall = groups.map((g) => (has(g.title) ? 2 : 0) + (g.photo ? 5 : 0) + 1 + list(g.items).reduce((a, i) => a + (has(i.text) ? 1.6 : 1), 0)); const sum = (x) => x.reduce((a, b) => a + b, 0); let best = 1; let least = Infinity;
  for (let k = 1; k < groups.length; k++) { const h = Math.max(sum(tall.slice(0, k)), sum(tall.slice(k))); if (h < least) { least = h; best = k; } }
  return [groups.slice(0, best), groups.slice(best)];
}

// ---------------- sections ----------------

export const SECTIONS = {
  hero(c, s) {
    let layout = s.layout || (has(s.photo) ? c.look.hero.photo : c.look.hero.plain); const veil = layout === 'cover' && has(s.photo) ? c.veil?.(s.photo) : null;
    if (veil?.bright && !s.layout) layout = 'split';      // words on a bright photo need so much shade that the photo is lost: side by side is better
    const cover = layout === 'cover' && has(s.photo);
    const pic = has(s.photo) ? figure(c, s.photo, { sizes: layout === 'split' ? '(min-width: 860px) 50vw, 100vw' : '100vw', place: layout, eager: true }) : '';
    const words = `<div class="hd">${label(c, s)}${heading(c, s.title, 'h1')}${lead(c, s.text)}${actions(c, s)}${small(c, s.note)}</div>`;
    return { cls: `h-${layout}${pic ? ' has-pic' : ''}`, tone: cover ? 'dark' : null, style: cover && veil ? `--dim:${veil.dim}%;--veil:${veil.words}%` : null, topStyle: cover && veil ? `--veil-top:${veil.top}%` : null, html: cover ? `${pic}<div class="in">${words}</div>` : `<div class="in">${words}${pic}</div>` };
  },
  features(c, s) {
    const items = list(s.items); const pics = items.some((i) => has(i.photo));
    return { cls: `${pics ? 'pics' : ''} ${s.layout === 'rows' ? 'as-rows' : ''}`, html: wrap(c, s, `<ul class="list ${n(items)}">${items.map((i, k) => `<li class="it">${figure(c, i.photo, { sizes: cols(items.length, k), place: 'item' })}${heading(c, i.title, 'h3', 3)}${has(i.text) ? `<p>${inline(c.t(i.text), c.link)}</p>` : ''}${has(i.to) ? more(c, i.to, i.more || i.title) : ''}</li>`).join('')}</ul>`) };
  },
  story(c, s) {
    const pic = figure(c, s.photo, { sizes: '(min-width: 860px) 50vw, 100vw', place: 'story', caption: s.caption });
    return { cls: `${pic ? 'has-pic' : ''} ${s.side === 'left' ? 'left' : ''}`, html: `<div class="in"><div class="hd">${label(c, s)}${heading(c, s.title)}<div class="tx">${paras(c.t(s.text), c.link)}</div>${actions(c, s)}</div>${pic}</div>` };
  },
  steps(c, s) { const items = list(s.items); return { html: wrap(c, s, `<ol class="list ${n(items)}">${items.map((i) => `<li class="it">${heading(c, i.title, 'h3', 3)}${has(i.text) ? `<p>${inline(c.t(i.text), c.link)}</p>` : ''}</li>`).join('')}</ol>`) }; },
  menu(c, s) {
    const groups = list(s.groups).length ? s.groups : [{ items: list(s.items) }];
    const one = (g) => `<div class="grp">${figure(c, g.photo, { sizes: '(min-width: 860px) 50vw, 100vw', place: 'menu' })}${heading(c, g.title, 'h3', 3)}${small(c, g.text)}<ul class="rows">${list(g.items).map((i) => priceRow(c, i)).join('')}</ul></div>`;
    return { html: wrap(c, s, `<div class="groups${groups.length > 1 ? ' many' : ''}">${groups.length > 2 ? twoColumns(groups).map((x) => `<div class="col">${x.map(one).join('')}</div>`).join('') : groups.map(one).join('')}</div>${has(s.note) ? `<p class="nt mt">${inline(c.t(s.note), c.link)}</p>` : ''}`) };
  },
  plans(c, s) {
    const items = list(s.items);
    return { html: wrap(c, s, `<ul class="list ${n(items)}">${items.map((i) => `<li class="plan${i.featured ? ' best' : ''}">${has(i.tag) ? `<p class="tagl">${h(c.t(i.tag))}</p>` : items.some((x) => has(x.tag)) ? '<p class="tagl" aria-hidden="true"></p>' : ''}${heading(c, i.title, 'h3', 3)}${has(i.price) ? `<p class="price">${h(c.t(String(i.price)))}${has(i.per) ? ` <small>${h(c.t(i.per))}</small>` : ''}</p>` : ''}${has(i.text) ? `<p>${inline(c.t(i.text), c.link)}</p>` : ''}${list(i.points).length ? `<ul>${list(i.points).map((p) => `<li>${icon('check')}<span>${inline(c.t(p), c.link)}</span></li>`).join('')}</ul>` : ''}${button(c, i.button, i.featured || items.length === 1 ? 'btn' : 'btn alt')}</li>`).join('')}</ul>${has(s.note) ? `<p class="nt mt">${inline(c.t(s.note), c.link)}</p>` : ''}`) };
  },
  gallery(c, s) {
    const all = list(s.photos).map((p) => (typeof p === 'string' ? { photo: p } : p)); const shown = all.map((p) => ({ ...p, size: c.size(p.photo) })).filter((p) => p.size);
    const ratios = shown.map((p) => Math.min(2.4, Math.max(0.5, p.size.width / p.size.height)));
    const wide = photoRows(ratios, shown.length <= 3 ? 9 : 3.1); const tight = photoRows(ratios, 1.35);
    return { html: wrap(c, s, `<ul class="gal">${shown.map((p, i) => { const full = c.full(p.photo); const cap = has(p.text) ? c.t(p.text) : ''; return `<li style="--ar:${ratios[i].toFixed(3)};--dn:${wide[i].n};--ds:${wide[i].share.toFixed(5)};--pn:${tight[i].n};--ps:${tight[i].share.toFixed(5)}"><a href="${h(full)}"${cap ? ` data-text="${h(plain(cap))}"` : ''}>${c.img(p.photo, { sizes: `(min-width: 700px) ${Math.round(wide[i].share * 100)}vw, ${Math.round(tight[i].share * 100)}vw` })}</a>${cap ? `<p class="nt">${inline(cap, c.link)}</p>` : ''}</li>`; }).join('')}</ul>`) };
  },
  quote(c, s) {
    const items = list(s.items).length ? s.items : [s];
    const one = (q) => { const src = has(q.source) ? c.link(q.source) : null; const by = has(q.by) ? `<figcaption class="who">${has(q.photo) ? c.img(q.photo, { sizes: '52px' }) : ''}<span><b>${src ? `<a href="${h(src.href)}"${src.attrs || ''}>${h(c.t(q.by))}</a>` : h(c.t(q.by))}</b>${has(q.role) ? h(c.t(q.role)) : ''}</span></figcaption>` : ''; return `<figure class="qt"><blockquote>${paras(c.t(q.text), c.link)}</blockquote>${by}</figure>`; };
    const top = items === s.items ? head(c, s) : has(s.title) ? head(c, { label: s.label, title: s.title }) : '';
    return { cls: items.length > 1 ? 'many' : 'one', html: `<div class="in">${top}<div class="bd"><div class="list ${n(items)}">${items.map(one).join('')}</div></div></div>` };
  },
  faq(c, s) { return { html: wrap(c, s, `<div class="faq">${list(s.items).map((i) => `<details><summary>${inline(c.t(i.q || i.title))}${icon('plus')}</summary><div class="tx">${paras(c.t(i.a || i.text), c.link)}</div></details>`).join('')}</div>`) }; },
  visit(c, s) {
    const pic = figure(c, s.photo, { sizes: '(min-width: 860px) 34vw, 100vw', place: 'visit' }); const f = facts(c);
    return { cls: pic ? 'has-pic' : '', html: wrap(c, s, `<div class="info">${f}</div>${pic}`, { two: Boolean(pic) }) };
  },
  contact(c, s) {
    const f = s.form === true ? {} : s.form; const box = f ? form(c, f) : ''; const twice = c.page.sections.some((x) => x.kind === 'visit');      // address and phone stand there already
    const info = box && twice ? '' : facts(c, { hours: s.hours !== false && !twice });
    return { cls: box ? 'has-form' : '', html: wrap(c, s, `${info ? `<div class="info">${info}</div>` : ''}${box}`, { two: Boolean(box && info) }) };
  },
  cta(c, s) { return { html: `<div class="in"><div class="hd">${label(c, s)}${heading(c, s.title)}${lead(c, s.text)}</div>${actions(c, s)}${small(c, s.note)}</div>` }; },
  stats(c, s) { const items = list(s.items); return { html: wrap(c, s, `<ul class="list ${n(items)}">${items.map((i) => { const src = has(i.source) ? c.link(i.source) : null; return `<li class="it"><p class="num">${h(c.t(String(i.value)))}</p><p>${inline(c.t(i.text), c.link)}</p>${has(i.source) ? `<p class="src">${src ? `<a href="${h(src.href)}"${src.attrs || ''}>${h(c.t(i.sourceName || src.host || i.source))}</a>` : h(c.t(i.source))}</p>` : ''}</li>`; }).join('')}</ul>`) }; },
  people(c, s) {
    const items = list(s.items); const pics = items.some((i) => has(i.photo));
    return { cls: pics ? 'pics' : 'plain', html: wrap(c, s, `<ul class="list ${n(items)}">${items.map((i, k) => `<li class="it">${figure(c, i.photo, { sizes: cols(items.length, k), place: 'people' })}${heading(c, i.name || i.title, 'h3', 3)}${has(i.role) ? `<p class="meta">${h(c.t(i.role))}</p>` : ''}${has(i.text) ? `<p>${inline(c.t(i.text), c.link)}</p>` : ''}</li>`).join('')}</ul>`) };
  },
  cards(c, s) {
    const items = list(s.items);
    return { cls: items.some((i) => has(i.photo)) ? 'pics' : '', html: wrap(c, s, `<ul class="list ${n(items)}">${items.map((i, k) => { const l = has(i.to) ? c.link(i.to) : null; const words = inline(c.t(i.title)); return `<li class="it card">${figure(c, i.photo, { sizes: cols(items.length, k), place: 'item' })}${has(i.meta) ? `<p class="meta">${inline(c.t(i.meta))}</p>` : ''}<h${c.sub} class="h3">${l ? `<a href="${h(l.href)}"${l.attrs || ''}>${words}</a>` : words}</h${c.sub}>${has(i.text) ? `<p>${inline(c.t(i.text), l ? undefined : c.link)}</p>` : ''}${has(i.price) ? `<p class="pr"><b>${h(c.t(String(i.price)))}</b></p>` : ''}</li>`; }).join('')}</ul>`) };
  },
  video(c, s) {
    const vids = list(s.items).length ? s.items : [s];
    const one = (v) => {
      const poster = has(v.poster) ? c.full(v.poster) : null; const size = has(v.poster) ? c.size(v.poster) : null; const ar = v.shape === 'tall' ? '9 / 16' : v.shape === 'square' ? '1 / 1' : size ? `${size.width} / ${size.height}` : '16 / 9'; const tall = v.shape === 'tall' || (size && size.height > size.width);
      const cap = v !== s && has(v.title) ? `<p class="nt">${inline(c.t(v.title), c.link)}</p>` : '';
      if (has(v.file)) { const src = c.file(v.file); if (!src) return ''; const subs = has(v.captions) ? c.file(v.captions) : null; return `<div class="vid${tall ? ' tall' : ''}" style="--ar:${ar}"><video controls playsinline preload="${poster ? 'none' : 'metadata'}"${poster ? ` poster="${h(poster)}"` : ''} src="${h(src)}"${has(v.title) ? ` aria-label="${h(plain(c.t(v.title)))}"` : ''}>${subs ? `<track kind="captions" src="${h(subs)}" srclang="${h(c.lang)}" default>` : ''}</video>${cap}</div>`; }
      const l = c.link(v.url || v.to); if (!l) return '';
      return `<div class="vid${tall ? ' tall' : ''}" style="--ar:${ar}">${poster ? `<a href="${h(l.href)}"${l.attrs || ''}>${figure(c, v.poster, { sizes: '100vw' })}<span class="play">${icon('play')}</span><span class="vh">${h(c.ui('play'))}</span></a>` : `<a class="btn" href="${h(l.href)}"${l.attrs || ''}>${h(c.ui('play'))}</a>`}${cap}</div>`;
    };
    return { html: wrap(c, s, vids.length > 1 ? `<div class="vids">${vids.map(one).join('')}</div>` : one(vids[0])) };
  },
  logos(c, s) { return { html: wrap(c, s, `<ul class="logos">${list(s.items).map((i) => { const l = has(i.to) ? c.link(i.to) : null; const x = has(i.logo) ? c.img(i.logo, { alt: i.name, sizes: '180px' }) : `<span>${h(i.name)}</span>`; return `<li>${l ? `<a href="${h(l.href)}"${l.attrs || ''}>${x}</a>` : x}</li>`; }).join('')}</ul>`) }; },
  schedule(c, s) {
    const days = list(s.days).length ? s.days : [{ items: list(s.items) }];
    return { html: wrap(c, s, days.map((d) => `<div class="day">${heading(c, d.title, 'h3', 3)}<ul>${list(d.items).map((i) => `<li class="slot"><span class="tm">${h(String(c.t(String(i.time || ''))).replace(/\b(\d{1,2}:\d{2})\b/g, (t) => timeText(t, c.lang, c.site.contact?.clock)))}</span><div><h${c.sub + (d.title ? 1 : 0)} class="h3">${inline(c.t(i.title), c.link)}</h${c.sub + (d.title ? 1 : 0)}>${has(i.who) || has(i.place) ? `<p>${[i.who, i.place].filter(has).map((x) => h(c.t(x))).join(', ')}</p>` : ''}${has(i.text) ? `<p>${inline(c.t(i.text), c.link)}</p>` : ''}</div></li>`).join('')}</ul></div>`).join('')) };
  },
  code(c, s) {
    const items = list(s.items).length ? s.items : [{ title: s.name, code: s.code }];
    return { html: wrap(c, s, `<div class="cds">${items.map((i) => `<div class="it">${has(i.text) ? `<p>${inline(c.t(i.text), c.link)}</p>` : ''}<div class="cd"><header><span>${h(c.t(i.title || ''))}</span><button class="cp" type="button" data-done="${h(c.ui('copied'))}">${icon('copy')}<span>${h(c.ui('copy'))}</span></button></header><pre tabindex="0"><code>${h(i.code).replace(/https?:\/\/\S+/g, (u) => u.replace(/([^/:])\/(?=\w)/g, '$1/<wbr>')).replace(/(^|\s)(--?\w[\w-]*)/g, '$1<span class="nb">$2</span>')}</code></pre></div></div>`).join('')}</div>`) };
  },
  table(c, s) { return { html: wrap(c, s, `<div class="scr" tabindex="0" role="region" aria-label="${h(plain(c.t(s.title || s.label || '')) || 'Table')}"><table class="tb">${list(s.columns).length ? `<thead><tr>${s.columns.map((x) => `<th scope="col">${inline(c.t(x))}</th>`).join('')}</tr></thead>` : ''}<tbody>${list(s.rows).map((r) => `<tr>${r.map((x, i) => (i ? `<td>${inline(c.t(String(x)), c.link)}</td>` : `<th scope="row">${inline(c.t(String(x)), c.link)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>${has(s.note) ? `<p class="nt mt">${inline(c.t(s.note), c.link)}</p>` : ''}`) }; },
  text(c, s) { return { html: `<div class="in">${head(c, { label: s.label, title: s.title })}<div class="bd prose">${markdown(c.t(s.text), c.link)}</div>${actions(c, s)}</div>` }; },
  links(c, s) { return { html: wrap(c, s, `<ul class="lks">${list(s.items).map((i) => { const l = c.link(i.to); return l ? `<li><a href="${h(l.href)}"${l.attrs || ''}><span>${inline(c.t(i.title || defaultWords(c, i.to)))}${has(i.text) ? `<small>${inline(c.t(i.text))}</small>` : ''}</span>${icon('arrow')}</a></li>` : ''; }).join('')}</ul>`) }; },
  custom(c, s) { return { html: c.custom(s) }; },
};

// ---------------- the whole page ----------------

const slugOf = (p) => p.slug || 'index';
export const pageFile = (p) => `${slugOf(p) === 'home' ? 'index' : slugOf(p)}.html`;

function navigation(c) {
  const { site, page } = c; const own = list(site.nav?.links);
  let links = own.map((l) => ({ text: c.t(l.text), l: c.link(l.to, 'menu') }));
  if (!own.length) {
    const pages = site.pages.filter((p) => !p.hidden);
    links = pages.length > 1 ? pages.map((p) => ({ text: c.t(p.nav || p.title), l: c.link(slugOf(p)), here: p === page })) : site.pages[0].sections.filter((s) => has(s.nav)).map((s) => ({ text: c.t(s.nav), l: c.link(`index#${s.id || s.kind}`) }));
    const main = has(site.nav?.button?.to) ? c.link(site.nav.button.to, 'menu button')?.href : null; links = links.filter((x) => x.here || x.l?.href !== main);      // the button leads there already
  }
  links = links.filter((x) => x.l && x.text);
  const btn = button(c, site.nav?.button, 'btn', 'menu button');
  const langs = c.langs.length > 1 ? `<ul class="lang" aria-label="${h(c.ui('language'))}">${c.langs.map((l) => `<li><a href="${h(l.href)}" lang="${h(l.code)}" hreflang="${h(l.code)}"${l.code === c.lang ? ' aria-current="true"' : ''}>${h(l.native)}</a></li>`).join('')}</ul>` : '';
  if (!links.length && !btn && !langs) return '';
  const ul = links.length ? `<ul>${links.map((x) => `<li><a href="${h(x.l.href)}"${x.l.attrs || ''}${x.here ? ' aria-current="page"' : ''}>${h(x.text)}</a></li>`).join('')}</ul>` : '';
  const fold = links.length > 2 || (links.length && langs) || links.reduce((a, x) => a + x.text.length, 0) > 22;
  return `<nav class="nav${fold ? '' : ' few'}" aria-label="${h(c.ui('menu'))}">${fold ? `<button class="nav-b" type="button" aria-expanded="false" aria-controls="nav">${icon('menu')}<span>${h(c.ui('menu'))}</span></button>` : ''}<div class="nav-p" id="nav">${ul}${langs}${btn}</div></nav>`;
}
function brand(c) {
  const { site } = c; const l = c.link('index'); const logo = has(site.logo) ? c.img(site.logo, { alt: site.name, eager: true, sizes: '200px', plain: true }) : '';
  return `<a class="brand" href="${h(l?.href || 'index.html')}">${logo || h(c.t(site.name))}</a>`;
}
function footer(c) {
  const { site } = c; const k = site.contact || {}; const f = site.footer || {};
  const cols = [`<div>${brand(c)}${has(f.text) ? `<p class="nt">${inline(c.t(f.text), c.link)}</p>` : ''}</div>`];
  const ways = [k.address && `<li>${inline(c.t(k.address))}</li>`, ...['phone', 'whatsapp', 'email'].filter((x) => k[x]).map((x) => { const l = c.link(x); return l ? `<li><a href="${h(l.href)}"${l.attrs || ''}>${x === 'whatsapp' ? 'WhatsApp' : `<bdi>${h(k[x])}</bdi>`}</a></li>` : ''; })].filter(Boolean);
  if (ways.length) cols.push(`<div><ul>${ways.join('')}</ul></div>`);
  const links = [...list(f.links).map((x) => ({ text: c.t(x.text), l: c.link(x.to, 'footer') })), ...(list(f.links).length ? [] : site.pages.filter((p) => !p.hidden && site.pages.length > 1).map((p) => ({ text: c.t(p.nav || p.title), l: c.link(slugOf(p)) }))), ...Object.entries(k.social || {}).filter(([, v]) => v).map(([name, url]) => ({ text: SOCIAL[name] || name, l: c.link(url) }))].filter((x) => x.l);
  if (links.length) cols.push(`<div><ul>${links.map((x) => `<li><a href="${h(x.l.href)}"${x.l.attrs || ''}>${h(x.text)}</a></li>`).join('')}</ul></div>`);
  const credits = c.credits();
  const fine = [`<p>© ${new Date().getFullYear()} ${h(c.t(f.owner || site.name))}${has(f.small) ? `. ${inline(c.t(f.small), c.link)}` : ''}</p>`, credits.length ? `<details><summary>${h(c.ui('photos'))}</summary><ul>${credits.map((x) => `<li>${x}</li>`).join('')}</ul></details>` : ''];
  return `<footer class="end t-${f.tone || c.look.end || 'dark'}"><div class="end-in"><div class="end-c">${cols.join('')}</div><div class="fine">${fine.join('')}</div></div></footer>`;
}
const SOCIAL = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn', x: 'X', pinterest: 'Pinterest', github: 'GitHub', threads: 'Threads', telegram: 'Telegram', mastodon: 'Mastodon', bluesky: 'Bluesky', tripadvisor: 'Tripadvisor', google: 'Google', spotify: 'Spotify', soundcloud: 'SoundCloud', bandcamp: 'Bandcamp', behance: 'Behance', dribbble: 'Dribbble', etsy: 'Etsy', vimeo: 'Vimeo' };

function thumbBar(c) {
  const { site } = c; const k = site.contact || {}; const want = site.nav?.bar;
  if (want === false || (want !== true && !c.barTypes.includes(site.type))) return '';
  const items = [k.phone && ['phone', 'call', 'phone'], k.whatsapp && ['whatsapp', null, 'chat'], k.address && ['map', 'directions', 'pin'], !k.phone && !k.whatsapp && k.email && ['email', 'email', 'mail']].filter(Boolean).slice(0, 3);
  const x = items.map(([to, word, i]) => { const l = c.link(to); return l ? `<a href="${h(l.href)}"${l.attrs || ''}>${icon(i)}${h(word ? c.ui(word) : 'WhatsApp')}</a>` : ''; }).filter(Boolean);
  return x.length ? `<nav class="bar t-plain" aria-label="${h(c.ui('call'))}">${x.join('')}</nav>` : '';
}

export function renderPage(c) {
  const { site, page, look } = c; const used = new Set(); let before = null; let topStyle = ''; const parts = [];
  page.sections.forEach((s, i) => {
    const make = SECTIONS[s.kind]; if (!make || s.$empty) return;                     // reported by the content check
    c.where = `${slugOf(page)} › ${s.kind}`; c.sub = c.h1 ? 3 : 2;
    const r = make(c, s); if (!r.html) return; if (s.kind === 'custom' && /<h1[\s>]/i.test(r.html)) c.h1 = true;      // an own part may hold the main heading
    const tone = r.tone || s.tone || look.tones?.[s.kind] || 'plain';
    let id = s.id || s.kind; let k = 2; while (used.has(id)) id = `${s.id || s.kind}-${k++}`; used.add(id);
    const cls = ['s', `s-${s.kind}`, `t-${tone}`, before === tone ? 'same' : '', i === 0 ? 'first' : '', r.cls || '', s.class || ''].join(' ').replace(/\s+/g, ' ').trim();
    parts.push(s.kind === 'custom' && s.bare ? r.html : `<section class="${h(cls)}" id="${h(id)}"${r.style ? ` style="${h(r.style)}"` : ''}>${r.html}</section>`); if (i === 0 && r.topStyle) topStyle = r.topStyle;
    before = tone;
  });
  const firstTone = (parts[0] || '').match(/class="s [^"]*?t-(\w+)/)?.[1] || 'plain'; const topTone = look.top === 'hero' ? firstTone : look.top || 'plain';
  c.where = 'every page'; const bar = thumbBar(c); const note = site.notice && (has(site.notice.text) || typeof site.notice === 'string') ? site.notice : null;
  const noteHtml = note ? `<div class="note-bar t-${topTone}"${note.until ? ` data-until="${h(note.until)}"` : ''}><p>${inline(c.t(note.text || note), c.link)}</p></div>` : '';
  const body = `<a class="skip" href="#main">${h(c.ui('skip'))}</a>\n${noteHtml}<header class="top t-${topTone}" id="top"${topStyle ? ` style="${topStyle}"` : ''}><div class="top-in">${brand(c)}${navigation(c)}</div></header>\n<main id="main">\n${parts.join('\n')}\n</main>\n${footer(c)}\n${bar}`;
  const cls = [`look-${look.id}`, bar ? 'has-bar' : '', site.look?.motion === 'none' ? '' : 'move'].filter(Boolean).join(' ');
  return `<!doctype html>\n<html lang="${h(c.lang)}" dir="${c.dir}"${c.latin ? '' : ' class="x"'}>\n<head>\n${c.head(body)}\n</head>\n<body class="${cls}">\n${body}\n</body>\n</html>\n`;
}
