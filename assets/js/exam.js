// DIMENSE Academy · sample exams. Runs in the browser, nothing is sent to a server.
(function () {
  var D = window.EXAM, U = D.ui, $ = function (id) { return document.getElementById(id); };
  var tabs = $('exTabs'), form = $('exForm'), res = $('exResult'), cert = $('exCert'), intro = $('exIntro'), go = $('exGo'), startBox = $('exStart'), timer = $('exTimer');
  var cur = null, order = [], tick = null, left = 0, KEY = 'dimense-sample-exams';
  function passed() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function savePass(id) { try { var p = passed(); p[id] = 1; localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }
  function drawTabs() {
    tabs.textContent = ''; var p = passed();
    D.exams.forEach(function (x) {
      var b = el('button', 'chip' + (cur && cur.id === x.id ? ' on' : ''), x.name + (p[x.id] ? ' ✓' : ''));
      b.type = 'button'; if (p[x.id]) b.title = U.done;
      b.setAttribute('aria-pressed', cur && cur.id === x.id ? 'true' : 'false');
      b.onclick = function () { select(x.id); }; tabs.appendChild(b);
    });
  }
  function stop() { if (tick) clearInterval(tick); tick = null; timer.textContent = ''; }
  function select(id) {
    stop(); cur = D.exams.filter(function (x) { return x.id === id; })[0] || D.exams[0];
    form.hidden = true; res.hidden = true; cert.hidden = true; startBox.hidden = false; userRow();
    intro.textContent = cur.cert + ' · ' + U.intro; go.textContent = U.start + ' · ' + cur.name;
    drawTabs();
  }
  function start() {
    startBox.hidden = true; res.hidden = true; cert.hidden = true; form.hidden = false; form.textContent = '';
    order = shuffle(cur.q.map(function (_, i) { return i; }));
    order.forEach(function (qi, n) {
      var q = cur.q[qi], fs = el('fieldset', 'qz'); fs.dataset.q = qi;
      fs.appendChild(el('legend', '', ''));
      fs.firstChild.appendChild(el('span', 'qn', fmt(U.question, { n: n + 1, t: order.length })));
      fs.firstChild.appendChild(el('span', 'qt', q.q));
      shuffle(q.o.map(function (_, i) { return i; })).forEach(function (oi) {
        var l = el('label', 'qo'), r = el('input'); r.type = 'radio'; r.name = 'q' + qi; r.value = oi;
        l.appendChild(r); l.appendChild(el('span', '', q.o[oi])); fs.appendChild(l);
      });
      form.appendChild(fs);
    });
    var msg = el('p', 'hint', ''); msg.id = 'exMsg'; msg.style.color = '#ffd27a'; form.appendChild(msg);
    var s = el('button', 'btn', U.submit); s.type = 'submit'; s.style.cursor = 'pointer'; s.style.fontFamily = 'inherit'; form.appendChild(s);
    left = 600; stop(); showTime();
    tick = setInterval(function () { left--; showTime(); if (left <= 0) grade(true); }, 1000);
    form.scrollIntoView({ block: 'start' });
  }
  function showTime() { timer.textContent = fmt(U.mins, { m: Math.max(0, Math.ceil(left / 60)) }); }
  function grade(force) {
    var sets = [].slice.call(form.querySelectorAll('fieldset')), miss = 0, ok = 0;
    sets.forEach(function (fs) { if (!fs.querySelector('input:checked')) miss++; });
    if (miss && !force) { $('exMsg').textContent = fmt(U.missing, { n: miss }); return; }
    stop();
    sets.forEach(function (fs) {
      var c = fs.querySelector('input:checked'), good = c && c.value === '0'; if (good) ok++;
      fs.classList.add(good ? 'ok' : 'ko');
      [].slice.call(fs.querySelectorAll('label')).forEach(function (l) {
        var i = l.querySelector('input'); i.disabled = true;
        if (i.value === '0') { l.classList.add('right'); l.appendChild(el('em', '', U.right)); }
        else if (i.checked) { l.classList.add('wrong'); l.appendChild(el('em', '', U.yours)); }
      });
    });
    form.querySelector('button').remove(); $('exMsg').textContent = force ? U.timeup : '';
    var pct = Math.round(ok * 100 / sets.length), pass = pct >= 80;
    res.hidden = false; res.textContent = ''; res.className = 'exres ' + (pass ? 'ok' : 'ko');
    res.appendChild(el('h3', '', (pass ? U.passT : U.failT) + ' · ' + cur.name));
    res.appendChild(el('p', 'big', fmt(U.score, { c: ok, t: sets.length, p: pct })));
    res.appendChild(el('p', '', pass ? U.passP : U.failP));
    var row = el('div', 'dlb');
    if (pass) { savePass(cur.id); drawTabs(); var cb = el('button', 'btn', U.certBtn); cb.type = 'button'; cb.onclick = function () { showCert(false); }; row.appendChild(cb); }
    var rb = el('button', 'btn ghost', U.retry); rb.type = 'button'; rb.onclick = start; row.appendChild(rb);
    res.appendChild(row); userRow(); res.scrollIntoView({ block: 'start' });
  }
  function dateStr(d) { try { return d.toLocaleDateString(D.lang, { year: 'numeric', month: 'long', day: 'numeric' }); } catch (e) { return d.toISOString().slice(0, 10); } }
  function allThree() { var p = passed(); return p.D && p.O && p.P; }
  function userRow() {
    var old = $('exUser'); if (old) old.remove();
    var box = el('div', 'exres' + (allThree() ? ' ok' : '')); box.id = 'exUser'; box.style.marginTop = '20px';
    box.appendChild(el('h3', '', U.userCert)); box.appendChild(el('p', '', allThree() ? U.userP : U.userNote));
    if (allThree()) { var r = el('div', 'dlb'), ub = el('button', 'btn', U.userBtn); ub.type = 'button'; ub.onclick = function () { showCert(true); }; r.appendChild(ub); box.appendChild(r); }
    startBox.parentNode.insertBefore(box, cert);
  }
  function showCert(user) {
    user = user === true;
    cert.hidden = false; cert.textContent = '';
    var bar = el('div', 'certbar'), lab = el('label', '', U.name), inp = el('input'); inp.type = 'text'; inp.id = 'cName'; inp.placeholder = U.namePh; inp.maxLength = 60; lab.htmlFor = 'cName';
    var pb = el('button', 'btn', U.printBtn); pb.type = 'button'; pb.onclick = function () { window.print(); };
    bar.appendChild(lab); bar.appendChild(inp); bar.appendChild(pb); cert.appendChild(bar);
    var now = new Date(), end = new Date(now); end.setFullYear(end.getFullYear() + 2);
    var c = el('div', 'cert'); c.id = 'certSheet';
    ['tl', 'tr', 'bl', 'br'].forEach(function (k) { c.appendChild(el('div', 'cm ' + k)); });
    c.appendChild(el('div', 'wm', U.sample));
    c.appendChild(el('p', 'ck', 'Roland DG · DIMENSE Academy · ' + U.certK));
    c.appendChild(el('h3', '', user ? U.userCert : cur.cert));
    c.appendChild(el('p', 'cl', U.certL));
    var nm = el('p', 'cn', U.namePh); nm.id = 'cShow'; c.appendChild(nm);
    c.appendChild(el('p', 'cl', user ? U.userM : U.certM + ' · ' + cur.name));
    var f = el('div', 'cf');
    [[U.certD, dateStr(now)], [U.certV, dateStr(end)], [U.certN, 'SAMPLE-' + (user ? 'DCU' : cur.id) + '-0000']].forEach(function (x) { var d = el('div'); d.appendChild(el('span', '', x[0])); d.appendChild(el('b', '', x[1])); f.appendChild(d); });
    c.appendChild(f); cert.appendChild(c);
    inp.oninput = function () { nm.textContent = inp.value.trim() || U.namePh; };
    cert.scrollIntoView({ block: 'start' }); inp.focus({ preventScroll: true });
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); grade(false); });
  go.onclick = start;
  var h = (location.hash || '').replace('#', '').toUpperCase();
  select(D.exams.some(function (x) { return x.id === h; }) ? h : 'F');
})();
