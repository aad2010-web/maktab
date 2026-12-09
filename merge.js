/* merge.js — bir nechta Excel (.xls/.csv) faylni bitta faylga jamlaydi.
   index.html ichida </body> dan oldin: <script src="merge.js"></script> */
(function () {
  'use strict';

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ESC[c]);

  function parseCsv(text) {
    const rows = [];
    let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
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
    const text = await file.text();
    if (/\.csv$/i.test(file.name)) return parseCsv(text.replace(/^\ufeff/, ''));
    const doc = new DOMParser().parseFromString(text, 'text/html');
    const rows = [];
    doc.querySelectorAll('tr').forEach((tr) => {
      rows.push(Array.from(tr.children).map((td) => td.textContent.trim()));
    });
    return rows;
  }

  async function mergeFiles(files) {
    let header = null;
    const body = [];
    const failed = [];
    for (const f of files) {
      let rows = [];
      try { rows = await readRows(f); } catch (e) { /* o'tkazib yuboramiz */ }
      rows = rows.filter((r) => r.some((c) => c !== ''));
      if (!rows.length) { failed.push(f.name); continue; }
      if (!header) header = rows[0];
      const same = rows[0].join('|') === header.join('|');
      (same ? rows.slice(1) : rows).forEach((r) => body.push(r.concat([f.name])));
    }
    return { header, body, failed };
  }

  function buildXls(header, body) {
    const head = header.concat(['Manba fayl']);
    const tr = (cells, tag) =>
      '<tr>' + cells.map((c) => '<' + tag + '>' + esc(c) + '</' + tag + '>').join('') + '</tr>';
    return (
      '\ufeff<html xmlns:o="urn:schemas-microsoft-com:office:office" ' +
      'xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">' +
      '<head><meta charset="utf-8"></head><body><table border="1">' +
      tr(head, 'th') + body.map((r) => tr(r, 'td')).join('') +
      '</table></body></html>'
    );
  }

  function download(content, name) {
    const blob = new Blob([content], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function init() {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = '.xls,.csv,.html,.htm';
    input.style.display = 'none';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '📊 Excellarni jamlash';
    btn.style.cssText =
      'position:fixed;right:16px;bottom:16px;z-index:9999;padding:10px 16px;' +
      'border:0;border-radius:10px;background:#217346;color:#fff;font-size:15px;' +
      'cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.3)';
    btn.addEventListener('click', () => input.click());

    input.addEventListener('change', async () => {
      const files = Array.from(input.files);
      input.value = '';
      if (files.length < 2) { alert('Kamida 2 ta fayl tanlang.'); return; }
      btn.disabled = true;
      btn.textContent = '⏳ Jamlanmoqda...';
      try {
        const { header, body, failed } = await mergeFiles(files);
        if (!header) { alert('Fayllardan jadval o‘qib bo‘lmadi.'); return; }
        download(buildXls(header, body), 'jamlangan.xls');
        if (failed.length) alert('O‘qilmadi: ' + failed.join(', '));
      } finally {
        btn.disabled = false;
        btn.textContent = '📊 Excellarni jamlash';
      }
    });

    document.body.appendChild(input);
    document.body.appendChild(btn);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
