// Runs inside the page (it is sent there as text, so it must not use anything from outside). Measures what a visitor
// sees: text that is cut, covered or off the screen, small targets, missing names and labels, dead links, and so on.
export function audit(o) {
  const out = []; const W = o.width; const H = o.height; const phone = W < 600; const d = document; const root = d.documentElement;
  const cs = (e) => getComputedStyle(e); const px = (v) => parseFloat(v) || 0;
  const words = (e) => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
  const name = (e) => { const c = [...e.classList].filter((x) => !/^(css-|sc-|jsx-|svelte-|_|[a-z]*[0-9a-f]{6,})/i.test(x) && x.length < 30).slice(0, 2); return e.tagName.toLowerCase() + (e.id && !/[:.\d]{3,}/.test(e.id) ? `#${e.id}` : c.length ? `.${c.join('.')}` : ''); };
  const trail = (e) => { const p = []; for (let x = e; x && x !== d.body && p.length < 4; x = x.parentElement) { p.unshift(name(x)); if (x.id) break; } return p.join(' > '); };
  const box = (r) => ({ x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) });
  const add = (code, e, more = {}) => { const s = e?.closest?.('section[id], [id]'); out.push({ code, selector: e ? trail(e) : '', section: s?.id || '', text: e ? words(e).slice(0, 80) : '', ...(e ? { rect: box(e.getBoundingClientRect()) } : {}), ...more }); };
  const seen = new Map(); const shown = (e) => { if (!seen.has(e)) seen.set(e, (e.checkVisibility ? e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : e.offsetParent !== null) && !e.closest('[inert]')); return seen.get(e); };
  const fixed = (e) => { for (let x = e; x && x !== d.body; x = x.parentElement) { const p = cs(x).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };
  const clips = new Map(); const clipper = (e) => { if (e === d.body || e === root || !e) return null; if (!clips.has(e)) { const s = cs(e); clips.set(e, /hidden|clip/.test(`${s.overflowX} ${s.overflowY}`) ? (e.scrollWidth > e.clientWidth * 1.4 && e.clientWidth > 200 ? 'scroll' : 'cut') : /auto|scroll/.test(`${s.overflowX} ${s.overflowY}`) ? 'scroll' : ''); } return clips.get(e); };

  // ---- every line of text that can be seen ----
  const lines = []; const texts = []; const walker = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT); const byEl = new Map();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TITLE|OPTION)$/.test(e.tagName) || e.closest('svg') || !shown(e)) continue; if (!byEl.has(e)) byEl.set(e, []); byEl.get(e).push(n); }
  for (const [e, nodes] of byEl) {
    const s = cs(e); const size = px(s.fontSize); if (!size) continue; const rects = []; let cutBy = 0; let hidden = 0;
    for (const n of nodes) {
      const r = d.createRange(); r.selectNodeContents(n);
      for (const q of r.getClientRects()) {
        if (q.width < 2 || q.height < 2) continue; let l = q.left; let t = q.top; let R = q.right; let b = q.bottom; let scrolls = false;
        for (let x = e; x && x !== d.body; x = x.parentElement) { const k = clipper(x); if (!k) continue; const c = x.getBoundingClientRect(); if (k === 'scroll') scrolls = true; const pos = cs(x); if (k === 'cut' && pos.overflowX === 'visible') { t = Math.max(t, c.top); b = Math.min(b, c.bottom); } else { l = Math.max(l, c.left); R = Math.min(R, c.right); t = Math.max(t, c.top); b = Math.min(b, c.bottom); } }
        const area = Math.max(0, R - l) * Math.max(0, b - t); const share = area / (q.width * q.height); if (share < 0.12) { hidden++; continue; }
        const slack = Math.max(3, size * 0.3); if (!scrolls && (l - q.left > 3 || q.right - R > 3 || t - q.top > slack || q.bottom - b > slack)) cutBy++;
        rects.push({ l: q.left, t: q.top, r: q.right, b: q.bottom, scrolls });
      }
    }
    if (!rects.length) continue; const all = nodes.map((n) => n.nodeValue).join(' ').replace(/\s+/g, ' ').trim(); const t = { e, s, size, rects, all }; texts.push(t);
    if (cutBy || (s.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1)) add('text-cut', e, { dots: !cutBy || s.textOverflow === 'ellipsis' });
    const outside = rects.find((q) => !q.scrolls && (q.right > W + 2 || q.r > W + 2 || q.l < -2)); if (outside && !fixed(e)) add('text-outside', e);
    for (const q of rects) lines.push({ ...q, e, air: Math.max(0, (q.b - q.t - size * 1.1) / 2) });      // some fonts have a lot of empty space above and below the letters
  }

  // ---- wider than the screen ----
  if (Math.max(root.scrollWidth, d.body.scrollWidth) > W + 1 && !/hidden|clip/.test(cs(root).overflowX + (cs(d.body).overflowX))) {
    const wide = []; for (const e of d.body.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if ((r.right > W + 1 || r.left < -1) && r.width > 0 && shown(e) && !fixed(e)) { let held = false; for (let x = e.parentElement; x && x !== d.body; x = x.parentElement) if (clipper(x)) { held = true; break; } if (!held) wide.push(e); } }
    const inner = wide.filter((e) => ![...e.children].some((c) => wide.includes(c))); if (inner.length) inner.slice(0, 3).forEach((e) => add('too-wide', e, { by: Math.round(e.getBoundingClientRect().right - W) })); else add('too-wide', d.body, { by: Math.round(root.scrollWidth - W) });
  }

  // ---- text over text ----
  const order = lines.slice(0, 2500).sort((a, b) => a.t - b.t); let over = 0; const pairs = new Set();
  for (let i = 0; i < order.length && over < 12; i++) for (let j = i + 1; j < order.length; j++) {
    const a = order[i]; const b = order[j]; if (b.t >= a.b) break; if (a.e === b.e || a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l); const h = Math.min(a.b - a.air, b.b - b.air) - Math.max(a.t + a.air, b.t + b.air); if (w < 5 || h < 0.42 * Math.min(a.b - a.t - 2 * a.air, b.b - b.t - 2 * b.air)) continue; if (fixed(a.e) || fixed(b.e)) continue;
    const key = `${trail(a.e)}|${trail(b.e)}`; if (pairs.has(key)) continue; pairs.add(key); over++; add('text-overlap', b.e, { other: words(a.e).slice(0, 60) });
  }

  // ---- pictures ----
  for (const i of d.images) {
    const r = i.getBoundingClientRect(); if (!shown(i) && !(i.complete && !i.naturalWidth && i.currentSrc)) continue; const src = i.currentSrc || i.src || ''; const file = decodeURIComponent(src.split(/[?#]/)[0].split('/').pop() || '').slice(0, 80);
    if (i.complete && !i.naturalWidth && src) { add('picture-broken', i, { file }); continue; } if (r.width < 2 || r.height < 2) continue;
    if (!i.hasAttribute('alt') && i.getAttribute('role') !== 'presentation' && !i.closest('[aria-hidden=true]')) add('picture-no-alt', i, { file }); else if (/^(img|dsc|image|photo|screenshot)?[-_ ]?\d{3,}|\.(jpe?g|png|webp)$/i.test(i.alt || '')) add('picture-alt-file', i, { file, alt: i.alt });
    const s = cs(i); const own = i.naturalWidth / i.naturalHeight; const as = r.width / r.height; const vector = /\.svg|image\/svg/.test(src);
    if (s.objectFit === 'fill' && !vector && r.width > 40 && Math.abs(as / own - 1) > 0.05) add('picture-stretched', i, { file, by: Math.round(Math.abs(as / own - 1) * 100) });
    const sets = [i.srcset, ...[...(i.closest('picture')?.querySelectorAll('source') || [])].map((x) => x.srcset)].join(', ').split(/,\s+/).map((x) => x.trim().split(/\s+/)); const wide = parseInt(sets.find(([u, w]) => /^\d+w$/.test(w || '') && new URL(u, d.baseURI).href === i.currentSrc)?.[1], 10) || i.naturalWidth; const tall = Math.round(wide / own);
    const up = s.objectFit === 'contain' ? Math.min(r.width / wide, r.height / tall) : Math.max(r.width / wide, r.height / tall); if (!vector && r.width > 160 && up > 1.35) add('picture-soft', i, { file, natural: `${wide}x${tall}`, shown: `${Math.round(r.width)}x${Math.round(r.height)}` });
  }

  // ---- things to press ----
  const press = [...d.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link]')].filter((e) => shown(e) && e.getBoundingClientRect().width > 0);
  const buttonLike = (e) => { const s = cs(e); return (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || px(s.borderTopWidth) >= 1 || s.backgroundImage !== 'none') && e.getBoundingClientRect().height > 26; };
  const labelOf = (e) => { const by = (e.getAttribute('aria-labelledby') || '').split(/\s+/).map((x) => d.getElementById(x)?.textContent || '').join(' ').trim(); return by || e.getAttribute('aria-label')?.trim() || e.title?.trim() || ''; };
  for (const e of press) {
    const r = e.getBoundingClientRect(); const s = cs(e); const field = /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && !/^(submit|button|reset|image)$/.test(e.type);
    if (field) { if (!(e.labels?.length && [...e.labels].some((l) => words(l))) && !labelOf(e)) add(e.placeholder ? 'field-placeholder' : 'field-no-label', e, { field: e.name || e.type }); if (phone && px(s.fontSize) < 16 && !/^(checkbox|radio|range|color|file)$/.test(e.type)) add('field-zoom', e, { size: Math.round(px(s.fontSize) * 10) / 10 }); }
    else if (!words(e) && !labelOf(e) && !e.value && ![...e.querySelectorAll('img[alt], svg title, [aria-label]')].some((x) => (x.alt || x.textContent || x.getAttribute('aria-label') || '').trim())) add('no-name', e);
    if (phone && !field && r.width > 1) { const inText = s.display === 'inline' && (e.parentElement?.innerText || '').trim().length > words(e).length + 12; const grown = ['::before', '::after'].some((x) => { const q = getComputedStyle(e, x); return q.content !== 'none' && q.position === 'absolute' && /^0px|^-/.test(q.top); }); if (!inText && !grown && !fixed(e) && (r.height < 27 || r.width < 24)) add('tap-small', e, { size: `${Math.round(r.width)}x${Math.round(r.height)}` }); }
    if (e.tagName === 'A') { const h = e.getAttribute('href').trim(); if (h === '#' || h === '' || /^javascript:/i.test(h)) { if (!e.getAttribute('role') && !e.hasAttribute('aria-expanded') && !e.onclick) add('link-dead', e, { href: h || '(empty)' }); } else if (/^#./.test(h) && h !== '#top') { let id = h.slice(1); try { id = decodeURIComponent(id); } catch { /* as it is */ } if (!d.getElementById(id) && !d.getElementsByName(id).length) add('link-nowhere', e, { href: h }); } else if (!o.sample && /\/\/(www\.)?(example\.(com|org|net)|yourdomain|yoursite|your-?website)\b/i.test(h)) add('link-placeholder', e, { href: h }); }
  }

  // ---- letters ----
  const small = new Set(); const sizes = new Map(); const families = new Map(); const colours = new Map();
  for (const t of texts) {
    const n = t.all.length; sizes.set(Math.round(t.size * 2) / 2, (sizes.get(Math.round(t.size * 2) / 2) || 0) + n); const f = t.s.fontFamily.split(',')[0].replace(/["']/g, '').trim(); families.set(f, (families.get(f) || 0) + n); colours.set(t.s.color, (colours.get(t.s.color) || 0) + n);
    if (t.size < 11.9 && n > 2) { const k = `${t.size}|${name(t.e)}`; if (!small.has(k)) { small.add(k); add('text-small', t.e, { size: Math.round(t.size * 10) / 10 }); } } else if (phone && n > 90 && t.size < 14.9 && !(t.size > 12.9 && t.e.closest('footer, small, pre, code, figcaption'))) { const k = `p|${name(t.e)}`; if (!small.has(k)) { small.add(k); add('text-small-phone', t.e, { size: Math.round(t.size * 10) / 10 }); } }
    if (!phone && W > 1000 && n > 220) { const rows = new Set(t.rects.map((q) => Math.round(q.t / 4))).size; if (rows > 2 && n / rows > 105) { const k = `l|${name(t.e)}`; if (!small.has(k)) { small.add(k); add('line-long', t.e, { letters: Math.round(n / rows) }); } } }
  }

  // ---- first screen ----
  const h1 = [...d.querySelectorAll('h1')].filter(shown); if (!h1.length) add('no-h1', d.body, { text: '' }); if (h1.length > 1) add('many-h1', h1[1], { count: h1.length });
  if (o.first) {
    const top = h1[0]?.getBoundingClientRect(); if (top && top.top + scrollY > H * 0.92) add('first-title', h1[0], { at: Math.round(top.top + scrollY) });
    const act = press.filter((e) => buttonLike(e) && e.getBoundingClientRect().bottom + scrollY > 0 && e.getBoundingClientRect().right > 0 && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && !(e.getAttribute('aria-expanded') !== null)); if (act.length && !act.some((e) => { const r = e.getBoundingClientRect(); return r.top + scrollY >= 0 && r.bottom + scrollY <= H + 4; })) add('first-action', act[0], { at: Math.round(act[0].getBoundingClientRect().top + scrollY) });
  }
  let last = 0; for (const e of d.querySelectorAll('h1, h2, h3, h4, h5, h6')) { if (!shown(e)) continue; const n = Number(e.tagName[1]); if (last && n > last + 1) { add('heading-skip', e, { from: last, to: n }); break; } last = n; }

  // ---- about the page ----
  const meta = (n) => d.querySelector(`meta[name="${n}"]`)?.content?.trim() || ''; const view = meta('viewport'); const desc = meta('description');
  if (!root.lang) add('no-lang', null); if (!d.title.trim()) add('no-title', null); else if (d.title.length > 70) add('title-long', null, { text: d.title, letters: d.title.length });
  if (!desc) add('no-description', null); else if (desc.length > 175) add('description-long', null, { text: desc.slice(0, 80), letters: desc.length });
  if (!view) add('no-viewport', null); else if (/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(view)) add('no-zoom', null, { text: view });
  if (!d.querySelector('link[rel~="icon"]')) add('no-icon', null);
  if (phone && !o.sample) for (const t of texts) { const m = t.all.match(/(?:\+|00)\d[\d ()./-]{7,}\d/); if (m && !t.e.closest('a, button, label, code, pre')) { add('phone-text', t.e, { number: m[0] }); break; } }

  // ---- worn-out patterns, only when they are really there ----
  const big = [...d.body.querySelectorAll('*')].filter((e) => shown(e)); let grad = 0; let gradText = 0; let leftBar = 0; let emoji = 0; let glass = 0; let labels = 0; let trio = 0; const radii = new Map(); const shadows = new Map();
  const hue = (c) => { const m = c.match(/rgba?\((\d+), (\d+), (\d+)/); if (!m) return null; const [r, g, b] = m.slice(1).map((x) => x / 255); const x = Math.max(r, g, b); const n = Math.min(r, g, b); const k = x - n; if (k < 0.18) return null; const t = x === r ? ((g - b) / k) % 6 : x === g ? (b - r) / k + 2 : (r - g) / k + 4; return (t * 60 + 360) % 360; };
  for (const e of big) {
    const s = cs(e); const r = e.getBoundingClientRect(); const area = r.width * r.height;
    if (/gradient/.test(s.backgroundImage) && !e.closest('svg')) { if (/text/.test(s.webkitBackgroundClip || s.backgroundClip) && words(e)) gradText++; else if (area > 9000 && (s.backgroundImage.match(/rgba?\([^)]+\)/g) || []).some((c) => { const x = hue(c); return x !== null && x > 238 && x < 300; })) grad++; }
    const rad = px(s.borderTopLeftRadius); if (rad && area > 3000 && !/%/.test(s.borderTopLeftRadius) && rad < 200) radii.set(Math.round(rad), (radii.get(Math.round(rad)) || 0) + 1); if (s.boxShadow !== 'none' && area > 3000) shadows.set(s.boxShadow, (shadows.get(s.boxShadow) || 0) + 1);
    const lw = px(s.borderLeftWidth); if (lw >= 3 && lw <= 8 && px(s.borderRightWidth) <= 1 && px(s.borderTopWidth) <= 1 && area > 12000 && words(e).length > 20 && e.tagName !== 'BLOCKQUOTE') leftBar++;
    if (/blur/.test(s.backdropFilter || '') && area > 20000 && !fixed(e)) glass++;
    if (/grid|flex/.test(s.display) && e.children.length === 3 && [...e.children].every((c) => c.querySelector('svg, img, i') && c.querySelector('h2, h3, h4') && c.querySelector('p') && c.getBoundingClientRect().height < 420)) trio++;
  }
  for (const t of texts) { if (/^\p{Extended_Pictographic}\uFE0F?$/u.test(t.all) && t.size >= 20) emoji++; if (t.s.textTransform === 'uppercase' && t.size < 15 && px(t.s.letterSpacing) > 0.8 && /^H[1-3]$/.test(t.e.nextElementSibling?.tagName || '')) labels++; }
  if (gradText) add('worn-gradient-text', null, { count: gradText }); if (grad) add('worn-purple', null, { count: grad }); if (leftBar > 1) add('worn-left-bar', null, { count: leftBar }); if (emoji > 2) add('worn-emoji', null, { count: emoji }); if (glass > 2) add('worn-glass', null, { count: glass }); if (labels > 3) add('worn-labels', null, { count: labels }); if (trio > 1) add('worn-trio', null, { count: trio });
  const para = texts.filter((t) => t.all.length > 90); const mid = para.filter((t) => t.s.textAlign === 'center'); if (!phone && para.length > 4 && mid.length / para.length > 0.6) add('worn-centred', null, { count: mid.length, of: para.length });
  if (sizes.size > 14) add('many-sizes', null, { count: sizes.size, list: [...sizes.keys()].sort((a, b) => a - b).join(', ') }); if (families.size > 4) add('many-fonts', null, { count: families.size, list: [...families.keys()].join(', ') }); if (radii.size > 5) add('many-corners', null, { count: radii.size, list: [...radii.keys()].sort((a, b) => a - b).join(', ') });

  // ---- lines to measure against the picture of the page ----
  const pinned = (e) => { for (let x = e; x && x !== d.body; x = x.parentElement) if (cs(x).position === 'fixed') return true; return false; };
  const probe = []; for (const t of texts) {
    if (probe.length > 900) break; if (t.e.closest(':disabled, [aria-disabled=true]')) continue; const fill = t.s.webkitTextFillColor || t.s.color; const m = fill.match(/rgba?\(([\d.]+),? ([\d.]+),? ([\d.]+)(?:,? ?\/? ?([\d.]+))?\)/); if (!m) continue; let a = m[4] === undefined ? 1 : Number(m[4]); if (a === 0) continue; for (let x = t.e; x; x = x.parentElement) a *= Number(cs(x).opacity);
    const long = [...t.rects].sort((p, q) => (q.r - q.l) - (p.r - p.l)); const pick = [...new Set([t.rects[0], long[0]])].filter((q) => q.r > 0 && q.l < W); const pin = pinned(t.e); for (const q of pick) probe.push({ pin, x: q.l + scrollX, y: q.t + scrollY, w: q.r - q.l, h: q.b - q.t, c: [Number(m[1]), Number(m[2]), Number(m[3])], a, large: t.size >= 24 || (t.size >= 18.6 && Number(t.s.fontWeight) >= 700), selector: trail(t.e), section: t.e.closest('section[id], [id]')?.id || '', text: t.all.slice(0, 80), size: Math.round(t.size) });
  }
  const top = (m, n = 8) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map((x) => x[0]);
  const links = [...new Set([...d.querySelectorAll('a[href]')].map((a) => { if (typeof a.href === 'string') return a.href; try { return new URL(a.getAttribute('href'), d.baseURI).href; } catch { return ''; } }).filter(Boolean))];      // links inside a drawing (SVG) have no plain address
  return { found: out, probe, height: root.scrollHeight, measures: { fonts: top(families), sizes: [...sizes.keys()].sort((a, b) => a - b), corners: [...radii.keys()].sort((a, b) => a - b), shadows: shadows.size, colours: top(colours, 10) }, links, title: d.title };
}

/** Before measuring: everything open and nothing moving. */
export function settle() { const s = document.createElement('style'); s.id = '__studio'; s.textContent = '*,*::before,*::after{transition:none!important;animation-duration:.001s!important;animation-delay:0s!important;caret-color:transparent!important}'; document.head.append(s); for (const x of document.querySelectorAll('details:not([open])')) x.open = true; scrollTo(0, 0); }
export function hideText(pinned) { if (!pinned) for (const e of document.querySelectorAll('body *')) if (getComputedStyle(e).position === 'fixed') e.dataset.studioPin = e.style.visibility || ' '; const s = document.createElement('style'); s.id = '__hide'; s.textContent = `${pinned ? '' : '[data-studio-pin]{visibility:hidden!important}'}*,*::before,*::after,::placeholder{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important}`; document.head.append(s); }
export function showText() { document.getElementById('__hide')?.remove(); }

/** Go through the page once, so that parts which appear while scrolling have appeared. Then look for any that never do. */
export async function wander() {
  const step = innerHeight * 0.8; for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 24000); y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 35)); } scrollTo(0, 0); await new Promise((r) => setTimeout(r, 120));
  const lost = []; for (const e of document.querySelectorAll('body *')) { const r = e.getBoundingClientRect(); if (r.height < 60 || r.width < 160 || Number(getComputedStyle(e).opacity) > 0.05 || (e.innerText || '').trim().length < 30 || e.closest('nav, header, dialog, [aria-hidden=true], [role=dialog], [role=menu], [inert]')) continue; let p = e.parentElement; let pin = false; for (; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.position === 'fixed' || Number(s.opacity) < 0.05) { pin = true; break; } } if (!pin && getComputedStyle(e).position !== 'fixed') lost.push({ selector: e.tagName.toLowerCase() + (e.id ? `#${e.id}` : e.classList.length ? `.${[...e.classList].slice(0, 2).join('.')}` : ''), text: e.innerText.trim().replace(/\s+/g, ' ').slice(0, 80), section: e.closest('section[id], [id]')?.id || '', rect: { x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) } }); }
  return lost.slice(0, 5);
}
/** How much the page jumps while it loads (0 is still; above 0.1 people press the wrong thing). */
export async function jumping() { let sum = 0; const from = []; const o = new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { sum += e.value; const n = e.sources?.[0]?.node; const x = n?.nodeType === 1 ? n : n?.parentElement; if (x) from.push(x.tagName.toLowerCase() + (x.id ? `#${x.id}` : x.classList.length ? `.${x.classList[0]}` : '')); } }); try { o.observe({ type: 'layout-shift', buffered: true }); } catch { return null; } await new Promise((r) => setTimeout(r, 60)); o.disconnect(); return { sum: Math.round(sum * 1000) / 1000, from: [...new Set(from)].slice(0, 3) }; }

/** Can someone who uses the keyboard see where they are? One of each kind of control is tried. */
export function focusTest() {
  const kinds = new Map(); for (const e of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary')) { if (!e.checkVisibility() || e.disabled || e.getBoundingClientRect().width < 2) continue; const k = `${e.tagName}.${e.className}`; if (!kinds.has(k)) kinds.set(k, e); if (kinds.size > 24) break; }
  const state = (e) => { const s = getComputedStyle(e); return [s.outlineStyle === 'none' || parseFloat(s.outlineWidth) === 0 ? '' : `${s.outlineStyle}${s.outlineWidth}${s.outlineColor}`, s.boxShadow, s.borderColor, s.borderWidth, s.backgroundColor, s.textDecorationLine, s.color, s.transform, s.stroke, s.strokeWidth, s.fill].join('|'); }; const look = (e) => [e, ...[...e.querySelectorAll('*')].slice(0, 16)].map(state).join('~'); const bad = [];      // the sign may be on a part inside
  for (const e of kinds.values()) { const a = look(e); e.focus({ focusVisible: true, preventScroll: true }); if (document.activeElement !== e) continue; const b = look(e); e.blur(); if (a === b) bad.push({ selector: `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : e.classList.length ? `.${[...e.classList].slice(0, 2).join('.')}` : ''}`, text: (e.innerText || e.value || e.name || '').trim().slice(0, 60), section: e.closest('section[id], [id]')?.id || '' }); }
  scrollTo(0, 0); return bad;
}

/** Press the menu button on a phone and see whether a menu appears. */
export async function menuTest() {
  const seen = () => [...document.querySelectorAll('nav a[href], header a[href], [role=menu] a, [role=dialog] a')].filter((e) => { const r = e.getBoundingClientRect(); return e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && r.width > 2 && r.height > 2 && r.left > -2 && r.left < innerWidth && r.top < innerHeight * 1.5; }).length;
  const b = [...document.querySelectorAll('header button, nav button, [role=banner] button, header [role=button]')].find((e) => e.checkVisibility() && (e.getAttribute('aria-expanded') === 'false' || /menu|nav|burger/i.test(`${e.className} ${e.getAttribute('aria-label') || ''} ${e.textContent}`))); if (!b) return null;
  const before = seen(); b.click(); await new Promise((r) => setTimeout(r, 450)); const after = seen(); const text = (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 40); if (after > before) { b.click(); await new Promise((r) => setTimeout(r, 300)); } return { opens: after > before, before, after, text };
}
