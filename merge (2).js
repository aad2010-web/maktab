/* merge.js — "Excellarni jamlash" bo'limi: menyuda "Hujjat va Excel tayyorlash" yonida
   alohida tugma, ichida fayl tanlash va pastda "Jamlash". index.html da: <script src="merge.js"></script> */
(function () {
  'use strict';

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ESC[c]; }); }

  /* ---------- Excel jamlash mantig'i ---------- */
  function parseCsv(text) {
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',' || c === ';') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  async function readRows(file) {
    var text = await file.text();
    if (/\.csv$/i.test(file.name)) return parseCsv(text.replace(/^\ufeff/, ''));
    var doc = new DOMParser().parseFromString(text, 'text/html');
    var rows = [];
    doc.querySelectorAll('tr').forEach(function (tr) {
      rows.push(Array.prototype.map.call(tr.children, function (td) { return td.textContent.trim(); }));
    });
    return rows;
  }

  async function mergeFiles(files) {
    var header = null, body = [], failed = [];
    for (var k = 0; k < files.length; k++) {
      var f = files[k], rows = [];
      try { rows = await readRows(f); } catch (e) {}
      rows = rows.filter(function (r) { return r.some(function (c) { return c !== ''; }); });
      if (!rows.length) { failed.push(f.name); continue; }
      if (!header) header = rows[0];
      var same = rows[0].join('|') === header.join('|');
      (same ? rows.slice(1) : rows).forEach(function (r) { body.push(r.concat([f.name])); });
    }
    return { header: header, body: body, failed: failed };
  }

  function buildXls(header, body) {
    var tr = function (cells, tag) {
      return '<tr>' + cells.map(function (c) { return '<' + tag + '>' + esc(c) + '</' + tag + '>'; }).join('') + '</tr>';
    };
    return '\ufeff<html xmlns:o="urn:schemas-microsoft-com:office:office" ' +
      'xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">' +
      '<head><meta charset="utf-8"></head><body><table border="1">' +
      tr(header.concat(['Manba fayl']), 'th') + body.map(function (r) { return tr(r, 'td'); }).join('') +
      '</table></body></html>';
  }

  function download(content, name) {
    var blob = new Blob([content], { type: 'application/vnd.ms-excel;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ---------- Menyudagi tugmani topish ---------- */
  function findTab() {
    var all = Array.prototype.slice.call(document.querySelectorAll('body *'));
    var hits = all.filter(function (el) {
      return /Hujjat va Excel/i.test(el.textContent || '') && el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE';
    });
    var deepest = hits.filter(function (el) {
      return !Array.prototype.some.call(el.children, function (ch) { return hits.indexOf(ch) !== -1; });
    })[0];
    if (!deepest) return null;
    var btn = deepest.closest('button, a, [role="tab"], [onclick], li') || deepest;
    return btn.parentElement ? btn : null;
  }

  /* ---------- Uslublar ---------- */
  function addStyles() {
    var st = document.createElement('style');
    st.textContent =
      '#mjPanel{position:fixed;left:0;right:0;bottom:0;z-index:50;overflow-y:auto;padding:24px 16px 40px;display:none;box-sizing:border-box}' +
      '#mjPanel.mj-open{display:block}' +
      '#mjPanel .mj-wrap{max-width:900px;margin:0 auto;color:#fff}' +
      '#mjPanel .mj-card{border:1px solid rgba(34,197,94,.35);background:rgba(255,255,255,.04);border-radius:20px;padding:22px}' +
      '#mjPanel h2{margin:0 0 6px;font-size:26px}' +
      '#mjPanel p.mj-sub{margin:0 0 18px;color:#22c55e;font-size:14px}' +
      '#mjPanel .mj-hv{transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease;transform-origin:left center;cursor:default}' +
      '#mjPanel .mj-hv:hover{transform:scale(1.05)}' +
      '#mjPanel .mj-pick{display:inline-block;padding:12px 20px;border-radius:14px;border:1px dashed #22c55e;color:#22c55e;font-weight:700;cursor:pointer}' +
      '#mjPanel .mj-pick:hover{box-shadow:0 0 0 3px rgba(34,197,94,.2)}' +
      '#mjPanel .mj-list{margin:16px 0;display:flex;flex-direction:column;gap:8px}' +
      '#mjPanel .mj-file{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04)}' +
      '#mjPanel .mj-file button{border:0;background:transparent;color:#fca5a5;cursor:pointer;font-size:16px}' +
      '#mjPanel .mj-empty{color:rgba(255,255,255,.55);margin:16px 0}' +
      '#mjPanel .mj-go{display:inline-block;margin-top:8px;padding:13px 34px;border-radius:14px;border:0;background:#22c55e;color:#04210f;font-weight:800;font-size:16px;cursor:pointer}' +
      '#mjPanel .mj-go[disabled]{opacity:.45;cursor:not-allowed}' +
      '#mjPanel .mj-go:not([disabled]):hover{box-shadow:0 6px 20px rgba(34,197,94,.45)}' +
      '#mjPanel .mj-msg{margin-top:14px;font-size:14px;min-height:20px}' +
      '#mjPanel .mj-close{float:right;border:0;background:transparent;color:#fff;font-size:22px;cursor:pointer}' +
      '#mjFloat{position:fixed;right:16px;bottom:16px;z-index:60;padding:10px 16px;border:0;border-radius:12px;background:#22c55e;color:#04210f;font-weight:700;cursor:pointer}';
    document.head.appendChild(st);
  }

  /* ---------- Bo'lim (panel) ---------- */
  function buildPanel() {
    var panel = document.createElement('div');
    panel.id = 'mjPanel';
    panel.innerHTML =
      '<div class="mj-wrap"><div class="mj-card">' +
      '<button type="button" class="mj-close" title="Yopish">✕</button>' +
      '<h2 class="mj-hv">Excellarni jamlash</h2>' +
      '<p class="mj-sub mj-hv">Bir nechta Excel faylni tanlang — ular bitta faylga jamlanadi.</p>' +
      '<label class="mj-pick mj-hv">📁 Fayl tanlash<input type="file" multiple accept=".xls,.csv,.html,.htm" style="display:none"></label>' +
      '<div class="mj-list"></div>' +
      '<button type="button" class="mj-go mj-hv" disabled>Jamlash</button>' +
      '<div class="mj-msg"></div>' +
      '</div></div>';
    document.body.appendChild(panel);

    var input = panel.querySelector('input[type=file]');
    var list = panel.querySelector('.mj-list');
    var go = panel.querySelector('.mj-go');
    var msg = panel.querySelector('.mj-msg');
    var files = [];

    function render() {
      list.innerHTML = '';
      if (!files.length) {
        list.innerHTML = '<div class="mj-empty mj-hv">Hali fayl tanlanmagan.</div>';
      }
      files.forEach(function (f, i) {
        var row = document.createElement('div');
        row.className = 'mj-file mj-hv';
        row.innerHTML = '<span>📄 ' + esc(f.name) + '</span>';
        var x = document.createElement('button');
        x.type = 'button'; x.textContent = '✕'; x.title = 'Olib tashlash';
        x.onclick = function () { files.splice(i, 1); render(); };
        row.appendChild(x);
        list.appendChild(row);
      });
      go.disabled = files.length < 2;
    }

    input.addEventListener('change', function () {
      Array.prototype.forEach.call(input.files, function (f) {
        if (!files.some(function (g) { return g.name === f.name && g.size === f.size; })) files.push(f);
      });
      input.value = '';
      msg.textContent = '';
      render();
    });

    go.addEventListener('click', async function () {
      if (files.length < 2) return;
      go.disabled = true; msg.style.color = '#fff'; msg.textContent = '⏳ Jamlanmoqda...';
      try {
        var r = await mergeFiles(files);
        if (!r.header) { msg.style.color = '#fca5a5'; msg.textContent = 'Fayllardan jadval o‘qib bo‘lmadi.'; return; }
        download(buildXls(r.header, r.body), 'jamlangan.xls');
        msg.style.color = '#22c55e';
        msg.textContent = '✅ Tayyor: jamlangan.xls yuklab olindi.' +
          (r.failed.length ? ' O‘qilmadi: ' + r.failed.join(', ') : '');
      } finally { go.disabled = files.length < 2; }
    });

    render();
    return panel;
  }

  /* ---------- Ulash ---------- */
  function setup(tab) {
    var panel = buildPanel();
    var nav = tab.parentElement;
    var ACT = ['active', 'is-active', 'selected', 'current'];
    var prevActive = null, actCls = null;

    var mine = tab.cloneNode(true);
    mine.removeAttribute('id');
    mine.removeAttribute('onclick');
    Array.prototype.slice.call(mine.attributes).forEach(function (a) {
      if (/^data-/.test(a.name) || a.name === 'href') mine.removeAttribute(a.name);
    });
    ACT.forEach(function (c) { mine.classList.remove(c); });
    var w = document.createTreeWalker(mine, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      if (/Hujjat va Excel/i.test(n.nodeValue)) {
        n.nodeValue = n.nodeValue.replace(/Hujjat va Excel\s*tayyorlash/i, 'Excellarni jamlash');
      }
    }
    mine.setAttribute('type', 'button');
    tab.insertAdjacentElement('afterend', mine);

    function place() {
      var bg = getComputedStyle(document.body).backgroundColor;
      panel.style.background = (!bg || bg === 'rgba(0, 0, 0, 0)') ? '#0f1512' : bg;
      panel.style.top = Math.max(0, nav.getBoundingClientRect().bottom + 8) + 'px';
    }
    function open() {
      place();
      Array.prototype.forEach.call(nav.children, function (s) {
        ACT.forEach(function (c) { if (s !== mine && s.classList.contains(c)) { prevActive = s; actCls = c; s.classList.remove(c); } });
      });
      if (actCls) mine.classList.add(actCls);
      panel.classList.add('mj-open');
    }
    function close() {
      if (!panel.classList.contains('mj-open')) return;
      panel.classList.remove('mj-open');
      if (actCls) {
        mine.classList.remove(actCls);
        var other = Array.prototype.some.call(nav.children, function (s) { return s.classList.contains(actCls); });
        if (!other && prevActive) prevActive.classList.add(actCls);
      }
    }

    mine.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open(); });
    panel.querySelector('.mj-close').addEventListener('click', close);
    document.addEventListener('click', function (e) {
      if (nav.contains(e.target) && !mine.contains(e.target)) close();
    });
    window.addEventListener('resize', function () { if (panel.classList.contains('mj-open')) place(); });
  }

  function fallback() {
    var panel = buildPanel();
    var b = document.createElement('button');
    b.id = 'mjFloat'; b.type = 'button'; b.textContent = '📊 Excellarni jamlash';
    b.onclick = function () { panel.style.top = '0px'; panel.style.background = '#0f1512'; panel.classList.add('mj-open'); };
    panel.querySelector('.mj-close').addEventListener('click', function () { panel.classList.remove('mj-open'); });
    document.body.appendChild(b);
  }

  function init() {
    addStyles();
    var tries = 0;
    var t = setInterval(function () {
      var tab = findTab();
      if (tab) { clearInterval(t); setup(tab); }
      else if (++tries > 40) { clearInterval(t); fallback(); }
    }, 300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
