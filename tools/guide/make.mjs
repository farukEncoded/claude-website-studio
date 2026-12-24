// The guide page of both sites (Website Studio and Video Studio): the same steps, looks and helps, so there is one source for both.
//   node tools/guide/make.mjs website showcase                          the page of this repository
//   node tools/guide/make.mjs video ../claude-video-studio/site         the page of the sister skill
// The words are in text.mjs, the styles in guide.css. It writes custom/guide-top.html and custom/guide.html and renews the block between the
// two marks in custom.css. Add --check to compare only (exit code 1 when a file is out of date).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { words } from './text.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)); const same = (s) => s.replace(/\r\n/g, '\n'); const read = (f) => (fs.existsSync(f) ? same(fs.readFileSync(f, 'utf8')) : '');
export const MARKS = ['/* ==== the guide (guide.html):', '/* ==== end of the guide ==== */'];

export function guide(kind) {
  const g = words(kind); const { v } = g;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inl = (s) => esc(s).replace(/`([^`]+)`/g, (_, c) => `<code>${c.replace(/([/.@:])(?=\w)/g, '$1<wbr>')}</code>`).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => `<a href="${u}">${t}</a>`).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*]+)\*/g, '$1<i>$2</i>');
  const icon = { copy: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/></svg>', plus: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    app: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="12" rx="1.5"/><path d="M8.5 20h7M12 16.5V20"/></svg>', cli: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="1.5"/><path d="M7 9.5l3 2.5-3 2.5M12.5 15H17"/></svg>', web: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M10.8 18.5h2.4"/></svg>', chat: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v11H11l-4.5 3.5v-3.5H4z"/></svg>' };
  const codeBox = ([title, text]) => `<div class="cd"><header><span>${esc(title)}</span><button class="cp" type="button" data-done="Copied">${icon.copy}<span>Copy</span></button></header><pre tabindex="0"><code>${esc(text).replace(/https?:\/\/\S+/g, (u) => u.replace(/([^/:])\/(?=\w)/g, '$1/<wbr>'))}</code></pre></div>`;

  // ---- drawings: a plain window, no real program ----
  const WIN = {
    app: `<figure class="win" role="img" aria-label="Drawing: a window with a sidebar. Code is marked with a 2. Under the text box, Local and the folder ${g.folder} are marked with a 3."><div class="w-bar"><i></i><i></i><i></i></div><div class="w-in"><div class="w-side"><span class="on">Code<em>2</em></span><s style="width:72%"></s><s style="width:88%"></s><s style="width:54%"></s><s style="width:80%"></s></div><div class="w-main"><div class="w-box"><span>Write to Claude here</span></div><div class="w-row"><span class="on">Local<em>3</em></span><span class="on">${g.folder}</span><span class="r">Manual</span></div></div></div></figure>`,
    ask: `<figure class="win" role="img" aria-label="Drawing: Claude answers what the skill does and offers two buttons, Install it and Tell me more first."><div class="w-bar"><i></i><i></i><i></i></div><div class="w-in one"><div class="w-main"><p class="me">${esc(g.line.replace(/https:\S+/, 'https://github.com/…'))}</p><p><b>${g.Name}</b> ${v ? 'lets you make and edit videos by chatting with me. I will add one folder to your skills, then a few free video tools.' : 'lets you make websites by chatting with me. I will add one folder to your skills. Most computers need nothing else.'}</p><div class="w-ans"><span class="on">Install it</span><span>Tell me more first</span></div></div></div></figure>`,
  };
  const CHAT = v ? [
    ['me', 'Make a 15-second ad for my bakery: the bread is still warm at seven.'],
    ['ask', 'Where will people see it?', ['Instagram feed', 'Stories', 'YouTube']], ['ask', 'Should somebody speak?', ['A friendly voice', 'No voice']],
    ['say', 'Three ways to begin: 1. Still warm at seven. 2. The oven was on while you slept. 3. From one oven in Mill Lane.'], ['me', 'The first one.'],
    ['pic', 'Here is your ad in three looks. Which one?', 'g-looks.jpg', 'The bakery ad in three looks next to each other: clean and green, elegant in gold on black, loud in yellow'], ['me', 'Number 1.'],
    ['pic', 'Every scene on one sheet. Shall I make the film?', 'g-review.jpg', 'Five scenes of the ad on one sheet, from the first picture to the button Order on WhatsApp'], ['me', 'Yes.'],
    ['film', 'Done. 14 seconds, for the feed.'],
  ] : [
    ['me', 'Make a website for my bakery. The price list is a photo on my desktop.'],
    ['ask', 'What should visitors do first?', ['Order on WhatsApp', 'Come by', 'Call']], ['ask', 'Which languages?', ['English', 'Also Spanish']],
    ['pic', 'I have read your price list. Here is your own page in three looks. Which one?', 'g-looks.jpg', 'The bakery page in three looks next to each other: printed and warm, friendly and playful, precise and quiet'], ['me', 'Number 1.'],
    ['pic', 'This is how it looks on a computer; I have checked the phone, too. Are the prices and opening hours right?', 'g-review.jpg', 'The finished bakery page on a computer, with a headline, a photo of the shelf and the price list'], ['me', 'The baguette is 2.30 now. The rest is right.'],
    ['say', 'Changed. Your website is ready and opens with a double click. Shall I put it online?'],
  ];
  const chat = `<div class="talk" role="group" aria-label="An example, shortened">${CHAT.map((m) => m[0] === 'me' ? `<p class="me"><span class="vh">You: </span>${esc(m[1])}</p>` : m[0] === 'say' ? `<p>${esc(m[1])}</p>` : m[0] === 'ask' ? `<div class="q"><p>${esc(m[1])}</p><ul>${m[2].map((x, i) => `<li${i ? '' : ' class="on"'}>${esc(x)}</li>`).join('')}</ul></div>` : m[0] === 'pic' ? `<div><p>${esc(m[1])}</p><img src="photos/${m[2]}" sizes="(min-width: 960px) 640px, 90vw" alt="${esc(m[3])}" loading="lazy" decoding="async"></div>` : `<div><p>${esc(m[1])}</p><video controls preload="none" playsinline width="720" height="900" poster="files/bakery.jpg" src="files/bakery.mp4" aria-label="The finished ad of Bella Bakery, 14 seconds"></video></div>`).join('\n')}</div><p class="nt">An example, shortened. Claude finds its own words, so yours will read differently.</p>`;

  const table = (rows) => `<div class="scr" tabindex="0" role="region" aria-label="What is installed"><table class="tb"><thead><tr><th scope="col">Part</th><th scope="col">What it does</th><th scope="col">When</th></tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${esc(r[0])}</th><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table></div>`;
  const odd = ([id, on, q, a]) => `<details class="ox" id="${id}" data-for="${on}"><summary>${esc(q)}${icon.plus}</summary><p>${inl(a)}</p></details>`;
  const todo = (list, start = 1) => `<ol class="do"${start > 1 ? ` start="${start}" style="counter-reset:d ${start - 1}"` : ''}>${list.map((t) => `<li><span>${inl(t)}</span></li>`).join('')}</ol>`;
  const part = (p, all) => {
    const say = p.text ? `<p>${inl(p.text)}</p>` : ''; const text = [p.todo ? todo(p.todo) : '', p.codesFirst ? '' : say, p.codes ? `<div class="cds">${p.codes.map(codeBox).join('')}</div>` : '', p.codesFirst ? say : '', p.more ? todo(p.more, p.todo.length + 1) : '', p.codes2 ? `<div class="cds">${p.codes2.map(codeBox).join('')}</div>` : '', p.table ? table(p.table) : '', p.says ? `<ul class="sy">${p.says.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '', p.pairs ? `<dl class="pr">${p.pairs.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${inl(b)}</dd></div>`).join('')}</dl>` : '', p.after ? `<p class="af">${inl(p.after)}</p>` : ''].filter(Boolean).join('\n        ');
    const w = g.ways.find((x) => x[0] === p.on); return `      <div class="pt${p.win ? ' has-win' : ''}" data-for="${p.on}">${w && all > 1 ? `<h3 class="h3 wh">${esc(w[1])}</h3>` : ''}<div class="tx2">${text}</div>${p.win ? WIN[p.win] : ''}${p.chat ? chat : ''}</div>`;
  };
  const name = (s) => (s.chatTitle ? `<span data-for="app cli web">${esc(s.title)}</span><span data-for="chat">${esc(s.chatTitle)}</span>` : esc(s.title));
  const step = (s, i) => `    <section class="stp" id="${s.id}" data-for="${s.on}">
      <h2 class="h2"><span class="no">${i + 1}</span>${name(s)}</h2>
${s.parts.map((p) => part(p, s.parts.length)).join('\n')}
      <div class="odd" data-for="${[...new Set(s.odd.flatMap((o) => o[1].split(' ')))].join(' ')}"><h3 class="h3">Looks different?</h3>${s.odd.map(odd).join('\n        ')}</div>
    </section>`;

  const top = `<div class="in gt">
  <div class="hd"><h1 class="h1">${esc(g.h1)}</h1><p class="ld">${esc(g.lead)}</p></div>
  <dl class="fx">${g.facts.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${inl(b)}</dd></div>`).join('')}</dl>
</div>
`;
  const page = `<div class="in gd">
  <fieldset class="ways"><legend class="h2">Where do you use Claude?</legend>
    <div>${g.ways.map(([id, t, s], i) => `<label><input type="radio" name="way" value="${id}"${i ? '' : ' checked'}><span>${icon[id]}<b>${esc(t)}</b><small>${esc(s)}</small></span></label>`).join('\n    ')}</div>
  </fieldset>
  <div class="gc">
  <nav class="gn" aria-label="Steps of the guide"><ol>${g.steps.map((s, i) => `<li data-for="${s.on}"><a href="#${s.id}"><i>${i + 1}</i>${s.chatTitle ? `<b>${name(s)}</b>` : `<b>${esc(s.title)}</b>`}</a></li>`).join('')}<li data-for="chat"><a href="#plan"><i>2</i><b>${esc(g.chatOnly.title)}</b></a></li><li data-for="app cli web chat"><a href="#help"><i>?</i><b>${esc(g.help.title)}</b></a></li></ol></nav>
  <div class="gs">
${g.steps.map(step).join('\n')}
    <section class="stp" id="plan" data-for="chat">
      <h2 class="h2"><span class="no">2</span>${esc(g.chatOnly.title)}</h2>
      <div class="pt" data-for="chat"><div class="tx2"><p>${inl(g.chatOnly.text)}</p><div class="cds">${codeBox(['For example', g.chatOnly.code])}</div><p class="af">${inl(g.chatOnly.after)}</p></div></div>
    </section>
    <section class="stp" id="help" data-for="app cli web chat">
      <h2 class="h2"><span class="no">?</span>${esc(g.help.title)}</h2>
      <p>${esc(g.help.text)}</p>
      <ol class="f3">${g.help.first.map(([a, b, c], i) => `<li${i ? ' data-for="app cli web"' : ''}><b>${esc(a)}</b>${codeBox(['Copy this', b])}<p class="nt">${esc(c)}</p></li>`).join('')}</ol>
      <div class="find" hidden><label for="find">Find your message</label><input id="find" type="search" autocomplete="off" placeholder="for example: git, 403, certificate"><p class="nt" role="status"></p><ul></ul></div>
      ${g.help.groups.map(([t, list]) => `<div class="odd"><h3 class="h3">${esc(t)}</h3>${list.map(([id, q, a]) => odd([id, 'app cli web chat', q, a])).join('\n        ')}</div>`).join('\n      ')}
      <p class="lst">${inl(g.help.last)}</p>
    </section>
  </div>
  </div>
</div>
<script>
// Small helpers: the search over every answer on this page, links that open an answer, and the step you are at.
(function (d) {
  var box = d.querySelector('.gd'), all = [].slice.call(box.querySelectorAll('.ox')), find = box.querySelector('.find'), field = find.querySelector('input'), list = find.querySelector('ul'), note = find.querySelector('[role=status]');
  function open(x) {
    var way = box.querySelector('[name=way]:checked'), on = x.dataset.for.split(' '); if (way && on.indexOf(way.value) < 0) box.querySelector('[value=' + on[0] + ']').checked = true;
    x.open = true; x.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); x.querySelector('summary').focus({ preventScroll: true });
  }
  function hash() { var x = location.hash.length > 1 && d.getElementById(location.hash.slice(1)); if (x && x.classList.contains('ox')) open(x); }
  function plain(s) { return s.toLowerCase().replace(/[“”"'’]/g, ''); }
  find.hidden = false;
  field.addEventListener('input', function () {
    var w = plain(field.value).split(/\\s+/).filter(function (x) { return x.length > 1; }); list.textContent = '';
    var hit = w.length ? all.map(function (x) { var q = plain(x.querySelector('summary').textContent), a = plain(x.textContent); return { x: x, n: x.id !== 'x-company' && w.every(function (y) { return a.indexOf(y) >= 0; }) ? 1 + w.filter(function (y) { return q.indexOf(y) >= 0; }).length : 0 }; }).filter(function (h) { return h.n; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 8) : [];
    hit.forEach(function (h) { var li = d.createElement('li'), a = d.createElement('a'); a.href = '#' + h.x.id; a.textContent = h.x.querySelector('summary').textContent; a.addEventListener('click', function (e) { e.preventDefault(); history.replaceState(null, '', a.href); open(h.x); }); li.appendChild(a); list.appendChild(li); });
    note.textContent = !w.length ? '' : hit.length ? hit.length === 1 ? '1 answer' : hit.length + ' answers' : 'Nothing yet. Copy the first sentence above and let Claude find out.';
  });
  addEventListener('hashchange', hash); hash();
  var links = [].slice.call(box.querySelectorAll('.gn a')); if (window.IntersectionObserver) { var seen = {}; var o = new IntersectionObserver(function (es) { es.forEach(function (e) { seen[e.target.id] = e.isIntersecting; }); var now = links.filter(function (a) { return seen[a.hash.slice(1)]; }).pop(); if (now) links.forEach(function (a) { if (a === now) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); }); }, { rootMargin: '-20% 0px -70% 0px' }); box.querySelectorAll('.stp').forEach(function (s) { o.observe(s); }); }
})(document);
</script>
`;
  return { top, page };
}

/** What the files of a site should hold: { path: text }. */
export function files(kind, site) {
  const { top, page } = guide(kind); const css = path.join(site, 'custom.css'); const now = read(css); const a = now.indexOf(MARKS[0]); const b = now.indexOf(MARKS[1]);
  if (a < 0 || b < a) throw new Error(`custom.css in ${site} has no place for the guide: it needs the two marks "${MARKS[0]} …" and "${MARKS[1]}".`);
  return { [path.join(site, 'custom', 'guide-top.html')]: top, [path.join(site, 'custom', 'guide.html')]: page, [css]: `${now.slice(0, a)}${read(path.join(HERE, 'guide.css')).trim()}${now.slice(b + MARKS[1].length)}` };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [kind, site] = process.argv.slice(2).filter((x) => !x.startsWith('--')); if (!['video', 'website'].includes(kind) || !site || !fs.existsSync(site)) { console.error('Usage: node tools/guide/make.mjs video|website <folder with site.json> [--check]'); process.exit(1); }
  let old = 0; for (const [f, text] of Object.entries(files(kind, site))) { const fresh = read(f) === text; if (!fresh) old++; if (!fresh && !process.argv.includes('--check')) fs.writeFileSync(f, text); console.log(`${fresh ? 'same   ' : process.argv.includes('--check') ? 'old    ' : 'written'} ${path.relative(process.cwd(), path.resolve(f))}`); }
  if (old && process.argv.includes('--check')) process.exit(1);
}
