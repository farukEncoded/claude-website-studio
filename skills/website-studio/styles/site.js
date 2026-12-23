// Small extras. Without this file everything still works: the menu is open, photos open as pictures, forms use plain links.
(function (d) {
  d.documentElement.classList.add('js');
  var on = function (t, f, c) { d.addEventListener(t, f, c); };
  var box, set, at;
  function show(i) {
    at = (i + set.length) % set.length;
    var a = set[at], img = box.querySelector('img');
    img.src = a.href; img.alt = (a.querySelector('img') || {}).alt || '';
    box.querySelector('p').textContent = a.getAttribute('data-text') || '';
  }
  function open(a) {
    var b = d.body.dataset;
    if (!box) {
      box = d.createElement('dialog'); box.className = 'box';
      box.innerHTML = '<img alt=""><p></p><button class="p"><svg class="i flip" viewBox="0 0 24 24"><path d="M20 12H5M11 6l-6 6 6 6"/></svg></button><button class="n"><svg class="i flip" viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button><button class="x"><svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
      [['.p', b.prev], ['.n', b.next], ['.x', b.close]].forEach(function (x) { box.querySelector(x[0]).setAttribute('aria-label', x[1] || ''); });
      d.body.appendChild(box);
      box.addEventListener('click', function (e) { if (e.target.closest('.p')) show(at - 1); else if (e.target.closest('.n')) show(at + 1); else if (e.target.tagName !== 'IMG') box.close(); });
      box.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); });
    }
    set = [].slice.call(a.closest('.gal').querySelectorAll('a'));
    box.querySelector('.p').hidden = box.querySelector('.n').hidden = set.length < 2;
    show(set.indexOf(a)); box.showModal();
  }
  on('click', function (e) {
    var t = e.target.closest ? e.target : null; if (!t) return;
    var b = t.closest('.nav-b'), link = t.closest('.nav-p a'), pic = t.closest('.gal a'), cp = t.closest('.cp');
    if (b) b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true'));
    if (link) { var m = d.querySelector('.nav-b'); if (m) m.setAttribute('aria-expanded', 'false'); }
    if (pic && window.HTMLDialogElement && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); open(pic); }
    if (cp) {
      var code = cp.closest('.cd').querySelector('code'), word = cp.querySelector('span'), old = word.textContent;
      var done = function () { word.textContent = cp.getAttribute('data-done'); setTimeout(function () { word.textContent = old; }, 1800); };
      var pick = function () { var r = d.createRange(); r.selectNodeContents(code); var s = getSelection(); s.removeAllRanges(); s.addRange(r); };
      if (navigator.clipboard) navigator.clipboard.writeText(code.textContent).then(done, pick); else pick();
    }
  });
  on('keydown', function (e) { if (e.key === 'Escape') { var m = d.querySelector('.nav-b[aria-expanded=true]'); if (m) { m.setAttribute('aria-expanded', 'false'); m.focus(); } } });
  on('submit', function (e) {
    var f = e.target, via = f.getAttribute('data-via'); if (via !== 'whatsapp' && via !== 'email') return;
    e.preventDefault();
    var lines = [].map.call(f.querySelectorAll('[name]'), function (x) { return x.value ? (x.name === 'message' ? '\n' + x.value : x.getAttribute('data-label') + ': ' + x.value) : ''; }).filter(Boolean).join('\n').trim();
    var subject = f.getAttribute('data-subject') || d.title;
    if (via === 'whatsapp') { var u = f.action + '?text=' + encodeURIComponent((f.getAttribute('data-subject') ? subject + '\n' : '') + lines); if (!window.open(u, '_blank', 'noopener')) location.href = u; }
    else location.href = f.getAttribute('action') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines);
  });
  function wide() { [].forEach.call(d.querySelectorAll('.scr'), function (x) { x.classList.toggle('over', x.scrollWidth > x.clientWidth + 1); }); }      // a table wider than the screen shows that it goes on
  on('DOMContentLoaded', wide); window.addEventListener('load', wide); window.addEventListener('resize', wide);
  on('DOMContentLoaded', function () { var n = d.querySelector('[data-until]'); if (n && new Date(n.getAttribute('data-until') + 'T23:59:59') < new Date()) n.remove(); });
})(document);
