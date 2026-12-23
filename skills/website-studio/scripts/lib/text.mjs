// Small text helpers: safe HTML, simple marks (**bold**, *italic*, [words](link)), and how much room a heading needs.
import { escapeHtml } from './util.mjs';

export const h = (s) => escapeHtml(s ?? '');
export const plain = (s) => String(s ?? '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2').replace(/`([^`]+)`/g, '$1').replace(/\s+/g, ' ').trim();

/** One line of text with marks. `link(to)` gives { href, attrs } or null. */
export function inline(s, link = () => null) {
  const keep = [];
  const hold = (html) => `\u0001${keep.push(html) - 1}\u0002`;
  let t = String(s ?? '').replace(/`([^`]+)`/g, (_, c) => hold(`<code>${h(c)}</code>`));
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, words, to) => { const l = link(to); return l ? hold(`<a href="${h(l.href)}"${l.attrs || ''}>`) + words + hold('</a>') : words; });
  t = h(t).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\n]+)\*/g, '$1<em>$2</em>').replace(/\n/g, '<br>');
  return t.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[i]);
}
/** Paragraphs, separated by an empty line. */
export const paras = (s, link) => String(s ?? '').split(/\n\s*\n/).filter((p) => p.trim()).map((p) => `<p>${inline(p.trim(), link)}</p>`).join('');

/** A longer text page: ## headings, lists, quotes, rules and paragraphs. */
export function markdown(src, link) {
  const out = []; let list = null; let par = [];
  const flush = () => { if (par.length) { out.push(`<p>${inline(par.join('\n'), link)}</p>`); par = []; } if (list) { out.push(`<${list.tag}>${list.items.map((x) => `<li>${inline(x, link)}</li>`).join('')}</${list.tag}>`); list = null; } };
  for (const raw of String(src ?? '').replace(/\r/g, '').split('\n')) {
    const line = raw.trim(); let m;
    if (!line) { flush(); continue; }
    if ((m = line.match(/^(#{2,4})\s+(.+)/))) { flush(); const n = Math.min(m[1].length, 3); out.push(`<h${n}>${inline(m[2], link)}</h${n}>`); continue; }
    if (/^(-{3,}|\*{3,})$/.test(line)) { flush(); out.push('<hr>'); continue; }
    if ((m = line.match(/^[-*]\s+(.+)/)) || (m = line.match(/^\d+[.)]\s+(.+)/))) { const tag = /^\d/.test(line) ? 'ol' : 'ul'; if (par.length || (list && list.tag !== tag)) flush(); (list ||= { tag, items: [] }).items.push(m[1]); continue; }
    if ((m = line.match(/^>\s?(.+)/))) { flush(); out.push(`<blockquote>${inline(m[1], link)}</blockquote>`); continue; }
    if (list) { list.items[list.items.length - 1] += ` ${line}`; continue; }
    par.push(line);
  }
  flush();
  return out.join('\n');
}

const WIDE = /[mwMWQOG@%&ШЩЖМФЮ]/; const THIN = /[iljtfrI1.,;:'’|!()\[\]]/; const FULL = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\uFF00-\uFFEF]/u; const NOBREAK = /[\p{Script=Thai}]/u;
/**
 * How a heading is scaled: --w is the length of its longest word in average letters (so that word always fits the
 * column), --k makes short headings larger and long ones smaller.
 */
export function fit(text) {
  const t = plain(text); let longest = 1;
  for (const word of t.split(/[\s\u200b/–—-]+/)) {
    let n = 0; for (const c of word) n += FULL.test(c) ? 1.9 : /\p{M}/u.test(c) ? 0.2 : WIDE.test(c) ? 1.32 : THIN.test(c) ? 0.6 : 1;
    if (FULL.test(word) || NOBREAK.test(word)) n = Math.min(n, 7);          // these scripts may break inside a "word"
    longest = Math.max(longest, n);
  }
  let size = 0; for (const c of t) size += FULL.test(c) ? 1.8 : /\p{M}/u.test(c) ? 0 : 1;
  const k = size <= 12 ? 1.18 : size <= 24 ? 1.04 : size <= 40 ? 0.88 : size <= 64 ? 0.74 : size <= 96 ? 0.62 : 0.52;
  return `--w:${Math.round((longest + 0.4) * 10) / 10};--k:${k}`;
}
