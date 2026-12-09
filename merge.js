/* merge.js — "Excellarni jamlash" bo'limi (saytning o'z uslubida).
   index.html da </body> dan oldin, asosiy <script> dan KEYIN turishi kerak:
   <script src="merge.js"></script> */
(function () {
  'use strict';

  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ESC[c]; }); }

  /* ---------- Fayllarni o'qish va jamlash ---------- */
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

  // Har bir fayldan jadval(lar)ni HTML ko'rinishida olamiz (ranglar va uslublar saqlanadi)
  async function readTables(file) {
    var text = await file.text();
    if (/\.csv$/i.test(file.name)) {
      var rows = parseCsv(text.replace(/^\ufeff/, '')).filter(function (r) {
        return r.some(function (c) { return c !== ''; });
      });
      if (!rows.length) return [];
      return ['<table border="1" style="border-collapse:collapse">' + rows.map(function (r) {
        return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</table>'];
    }
    var doc = new DOMParser().parseFromString(text, 'text/html');
    return Array.prototype.filter.call(doc.querySelectorAll('table'), function (t) {
      return !t.parentElement.closest('table');
    }).map(function (t) { return t.outerHTML; });
  }

  async function mergeFiles(files) {
    var parts = [], failed = [];
    for (var i = 0; i < files.length; i++) {
      var tables = [];
      try { tables = await readTables(files[i]); } catch (e) {}
      if (!tables.length) { failed.push(files[i].name); continue; }
      tables.forEach(function (t) { parts.push(t); });
    }
    return { parts: parts, failed: failed };
  }

  function buildXls(parts) {
    return '\ufeff<html xmlns:o="urn:schemas-microsoft-com:office:office" ' +
      'xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">' +
      '<head><meta charset="UTF-8"></head><body>' +
      parts.join('<table><tr><td></td></tr></table>') + '</body></html>';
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

  /* ---------- Menyu tugmasi va bo'lim ---------- */
  function init() {
    var excelBtn = document.getElementById('nav-excel');
    var main = document.querySelector('main');
    var origSwitch = window.switchMainSection;
    if (!excelBtn || !main || typeof origSwitch !== 'function') return;

    var navBtn = document.createElement('button');
    navBtn.type = 'button';
    navBtn.id = 'nav-merge';
    navBtn.className = 'nav-btn hover-grow';
    navBtn.textContent = '🧩 Excellarni jamlash';
    excelBtn.insertAdjacentElement('afterend', navBtn);

    var section = document.createElement('section');
    section.id = 'section-merge';
    section.className = 'hidden';
    section.innerHTML =
      '<div class="card">' +
        '<h2 class="hover-text" style="font-size:22px; font-weight:800; margin-bottom:6px;">Excel fayllarni jamlash</h2>' +
        '<p style="font-size:13px; color:#6ee7b7; margin-bottom:18px;">' +
          'Bir nechta Excel faylni tanlang — ular bitta faylga ketma-ket jamlanadi.</p>' +
        '<label class="btn-dark hover-grow" style="display:inline-block; font-size:13px; color:#a7f3d0; margin-bottom:14px;">' +
          '📁 Fayl tanlash' +
          '<input type="file" id="mergeFileInput" multiple accept=".xls,.csv,.html,.htm" style="display:none">' +
        '</label>' +
        '<div id="mergeFileList" style="margin-bottom:12px;"></div>' +
        '<button type="button" id="mergeGoBtn" class="btn-primary hover-grow" style="width:100%; font-size:15px;" disabled>Jamlash</button>' +
        '<div id="mergeMsg" style="font-size:13px; margin-top:14px; min-height:18px;"></div>' +
      '</div>';
    main.appendChild(section);

    var input = section.querySelector('#mergeFileInput');
    var list = section.querySelector('#mergeFileList');
    var go = section.querySelector('#mergeGoBtn');
    var msg = section.querySelector('#mergeMsg');
    var files = [];

    function render() {
      list.innerHTML = '';
      if (!files.length) {
        list.innerHTML = '<div class="hover-text" style="font-size:13px; color:#6ee7b7; opacity:.8;">Hali fayl tanlanmagan.</div>';
      }
      files.forEach(function (f, i) {
        var row = document.createElement('div');
        row.className = 'student-row hover-grow';
        row.style.justifyContent = 'space-between';
        row.innerHTML = '<span style="font-size:13px;">📄 ' + esc(f.name) + '</span>';
        var x = document.createElement('button');
        x.type = 'button';
        x.className = 'btn-danger hover-grow';
        x.style.padding = '4px 12px';
        x.textContent = '✕';
        x.onclick = function () { files.splice(i, 1); render(); };
        row.appendChild(x);
        list.appendChild(row);
      });
      go.disabled = files.length < 2;
      go.style.opacity = go.disabled ? '0.5' : '1';
      go.style.cursor = go.disabled ? 'not-allowed' : 'pointer';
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
      go.disabled = true;
      msg.style.color = '#a7f3d0';
      msg.textContent = '⏳ Jamlanmoqda...';
      try {
        var r = await mergeFiles(files);
        if (!r.parts.length) {
          msg.style.color = '#fca5a5';
          msg.textContent = 'Fayllardan jadval o‘qib bo‘lmadi.';
          return;
        }
        download(buildXls(r.parts), 'Jamlangan_Excel.xls');
        msg.style.color = '#4ade80';
        msg.textContent = '✅ Tayyor: Jamlangan_Excel.xls yuklab olindi.' +
          (r.failed.length ? ' O‘qilmadi: ' + r.failed.join(', ') : '');
      } finally {
        render();
      }
    });

    function openMerge() {
      Array.prototype.forEach.call(main.querySelectorAll(':scope > section'), function (s) { s.classList.add('hidden'); });
      Array.prototype.forEach.call(document.querySelectorAll('.nav-btn'), function (b) { b.classList.remove('active'); });
      section.classList.remove('hidden');
      navBtn.classList.add('active');
    }
    navBtn.addEventListener('click', openMerge);

    // Boshqa bo'limga o'tilganda bizniki yopilsin
    window.switchMainSection = function () {
      section.classList.add('hidden');
      navBtn.classList.remove('active');
      return origSwitch.apply(this, arguments);
    };

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
